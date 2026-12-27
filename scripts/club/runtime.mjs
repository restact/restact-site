// Disposable local runtimes. Neither receives the website's cookies or serves its assets.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const js = resolve(process.env.RESTACT_JS || '../restact-js');
const runner = join(js, 'packages/runner');
const vendor = join(runner, 'vendor');
const wasm = join(vendor, 'js_runner.wasm');

async function hono(key, hash) {
  const load = file => import(pathToFileURL(join(js, 'packages', file)));
  const { Hono } = createRequire(join(js, 'examples/hono-node/package.json'))('hono');
  const { createCore, memoryStore } = await load('core/src/index.ts');
  const { bearerProvider } = await load('core/src/bearer.ts');
  const { createPool } = await load('runner/src/node/index.ts');
  const { restact } = await load('hono/src/index.ts');
  if ((await load('runner/gen/integrity.js')).component !== hash) {
    throw Error('Rebuild the pinned restact-js runner before starting the demo.');
  }
  const pool = createPool({ size: 2, maxWorkers: 4, maxQueue: 8, maxQueuedBytes: 32 * 1024 ** 2 });
  const core = createCore({
    basePath: '/restact', runner: pool, ...memoryStore(), etagKey: randomBytes(32),
    principal: bearerProvider({ key, issuer: 'local', audience: 'club', algorithms: ['HS256'] }),
    grants: { compose: 'deny' },
  });
  const app = new Hono();
  app.all('/restact/*', restact(core));
  return {
    send: (path, init) => app.request('/restact' + path, init),
    close: () => pool.close(),
  };
}

async function rust(secret, cacheDir, concurrent) {
  // The host and its JS component must agree on their WIT interfaces.
  // restact-js pins its own release which can be incompatible with a newer Rust host.
  const component = resolve(process.env.RESTACT_JS_RUNNER_WASM ||
    '../restactd/examples/js-runner/target/wasm32-wasip2/release/js_runner.wasm');
  const hash = createHash('sha256').update(await readFile(component)).digest('hex');
  if (process.env.RESTACT_JS_RUNNER_SHA && process.env.RESTACT_JS_RUNNER_SHA !== hash) throw Error('Rust runner mismatch');
  const dir = await mkdtemp(join(tmpdir(), 'restact-club-'));
  const child = spawn(resolve(process.env.RESTACTD_BIN || '../restactd/target/release/restactd'), [], {
    cwd: dir, stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      PATH: process.env.PATH, HOME: dir, RESTACT_BIND: '127.0.0.1:0',
      RESTACT_OBJECT_BINDING: 'strict', RESTACT_JWT_SECRET: secret,
      RESTACT_JS_RUNNER_WASM: component, RESTACT_JS_RUNNER_SHA: hash,
      RESTACT_COMPILE_CACHE_DIR: cacheDir ?? join(dir, 'cache'), RESTACT_DATA_DIR: join(dir, 'data'),
      RESTACT_ISOLATION: 'process', RESTACT_WORKER_CONFINEMENT: 'required',
      RESTACT_MAX_WASM_INFLIGHT: String(concurrent), RESTACT_MAX_INFLIGHT: String(Math.max(8, concurrent * 2)),
    },
  });
  async function close() {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
    await rm(dir, { recursive: true, force: true });
  }
  try {
    const url = await new Promise((accept, reject) => {
      let log = '';
      const timeout = setTimeout(() => reject(Error('restactd startup timed out')), 90000);
      child.on('error', error => { clearTimeout(timeout); reject(error); });
      child.on('exit', () => { clearTimeout(timeout); reject(Error(log)); });
      for (const pipe of [child.stdout, child.stderr]) {
        pipe.on('data', chunk => {
          log = (log + chunk).slice(-4096);
          const match = log.match(/REST:ACT host on (http:\/\/127\.0\.0\.1:\d+)\r?\n/);
          if (match) { clearTimeout(timeout); accept(match[1]); }
        });
      }
    });
    const exited = new Promise(resolve => child.once('exit', resolve));
    return {
      exited,
      send(path, init) {
        if (child.exitCode !== null || child.signalCode !== null) throw Error('Host stopped.');
        return fetch(url + path, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) });
      },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function runtime(mode, { cacheDir, concurrent = 2 } = {}) {
  if (!['restactd', 'restact-js'].includes(mode)) throw Error('Use restactd or restact-js');
  const { sha256 } = mode === 'restact-js' ? JSON.parse(await readFile(join(vendor, 'js_runner.json'))) : {};
  if (mode === 'restact-js' && createHash('sha256').update(await readFile(wasm)).digest('hex') !== sha256) throw Error('Runner mismatch');
  const { SignJWT } = createRequire(join(js, 'packages/core/package.json'))('jose');
  const secret = randomBytes(32).toString('hex');
  const key = Buffer.from(secret);
  const engine = mode === 'restactd' ? await rust(secret, cacheDir, concurrent) : await hono(key, sha256);
  async function request(path, init = {}, who = 'editor') {
    const jwt = new SignJWT({ sub: who }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('2m');
    if (mode === 'restact-js') jwt.setIssuer('local').setAudience('club');
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + await jwt.sign(key));
    return engine.send(path, { ...init, headers });
  }
  return { request, close: engine.close, exited: engine.exited };
}
