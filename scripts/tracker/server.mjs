// Loopback only. A configured tunnel must preserve the public Host and Origin.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runtime } from '../club/runtime.mjs';
import { bucket, listenerPort, settings, unavailable, workQueue } from './admission.mjs';
import { sharedHost } from './shared.mjs';
import { project, fail } from './project.mjs';
import { modulePath, validName } from '../../src/lib/issues.ts';

const token = () => randomBytes(24).toString('hex');
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.xml': 'application/xml',
};

async function payload(req, type, limit) {
  if (req.headers['content-type'] !== type) fail(415, 'Expected ' + type + '.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    if ((size += chunk.length) > limit) fail(413, 'Edit too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// Map only the tracker’s exact routes. Never pass arbitrary paths, options or credentials through.
async function operation(req, url, origin) {
  const { pathname, search, searchParams } = url;
  const route = pathname.match(/^\/act\/issues:([a-z][a-zA-Z0-9]{0,23})(\/code)?$/);
  if (req.method === 'GET') {
    if (!route || route[2]) return;
    if (search) fail(400, 'This view takes no input.');
    return { action: 'run', name: route[1] };
  }
  if (req.headers.origin !== origin || req.headers.authorization !== undefined) fail(403, 'Editor access required.');
  if (pathname === '/_issuetracker' && req.method === 'POST') {
    const data = JSON.parse(await payload(req, 'application/json', 3072));
    if (!data || !validName(data.name)) fail(400, 'Check the view name.');
    if (data.preview !== undefined || !['open', 'resume', 'status', 'keep', 'share', 'revoke', 'end'].includes(data.action)) {
      fail(403, 'Unsupported project operation.');
    }
    return { action: data.action, name: data.name, proof: data.proof };
  }
  if (req.method === 'PUT' && route?.[2] && !search) {
    return { action: 'save', name: route[1], tag: req.headers['if-match'],
      source: await payload(req, 'text/javascript', 4096) };
  }
  if (req.method === 'POST' && pathname === '/act/modules') {
    const name = searchParams.get('verb')?.slice(7);
    if (!validName(name) || pathname + search !== modulePath(name) || req.headers['if-none-match'] !== '*') {
      fail(400, 'Use a new issue view with the supported function options.');
    }
    return { action: 'create', name, source: await payload(req, 'text/javascript', 4096) };
  }
  fail(405, 'Method unavailable.');
}

export async function serve(adapter, lifetime = 20 * 60_000, maxProjects, idle = 5 * 60_000, options = {}) {
  const shared = adapter === 'restactd';
  const mode = adapter === 'restactd-dedicated' ? 'restactd' : adapter;
  if (!['restactd', 'restact-js'].includes(mode)) throw Error('Choose restactd, restactd-dedicated or restact-js.');
  maxProjects ??= shared ? 64 : 3;
  const maxSessions = shared ? maxProjects + 256 : maxProjects;
  const { origin: publicOrigin, siteKey, verify, guidedOnly } = options.access || {};
  if (publicOrigin && !guidedOnly && (!shared || !siteKey || !verify || options.benchmark)) {
    throw Error('Hosted live sessions require shared restactd and verification.');
  }
  const limit = options.benchmark ? () => () => {} : bucket;
  const starts = limit(24, 2);
  const traffic = limit(180, 60);
  const concurrent = 4;
  const bounded = workQueue(concurrent);
  const checkVisitor = workQueue(6, 0);
  let pool;
  let pendingPool;
  let retryAt = 0;
  let failures = 0;
  function backoff() {
    failures = Math.min(failures + 1, 6);
    retryAt = Date.now() + Math.min(30, 2 ** (failures - 1)) * 1000;
  }
  async function launchShared() {
    const host = await (options.startHost ?? runtime)(mode, { cacheDir, concurrent });
    try {
      const current = await sharedHost(host);
      pool = current;
      const started = Date.now();
      host.exited.then(() => {
        if (stopping || pool !== current) return;
        // Never replay writes or map an old reader link onto a fresh store.
        pool = pendingPool = undefined;
        projects.clear();
        if (Date.now() - started > 60_000) failures = 0;
        backoff();
        console.warn('Acorn host exited. Temporary sessions retired.');
        const done = current.close();
        closing.add(done);
        done.catch(() => console.error('Failed to remove stopped host files.')).finally(() => closing.delete(done));
      });
      return current;
    } catch (error) { await host.close(); throw error; }
  }
  async function change(session, data) {
    if (session.engine) return session.app.change(data);
    const owner = session.pool;
    if (owner.copies >= maxProjects) await reclaim();
    if (owner.copies >= maxProjects) unavailable('All projects are in use. Your draft is still here. Try saving again shortly.', 10);
    session.engine = await owner.fork(data);
    session.app = session.engine.app;
  }
  // All hosts use the same pinned runner. Share only its compiled image within this launcher.
  const cacheDir = mode === 'restactd' ? await mkdtemp(join(tmpdir(), 'acorn-cache-')) : undefined;
  // Let a single host compile the runner on a cold start. Store no session or engine on the barrier.
  let firstBoot;
  async function startEngine() {
    if (!cacheDir) return runtime(mode);
    if (firstBoot) {
      await firstBoot;
      return runtime(mode, { cacheDir });
    }
    const first = runtime(mode, { cacheDir });
    firstBoot = first.then(() => {}, () => { firstBoot = undefined; });
    return first;
  }

  const projects = new Map();
  const closing = new Set();
  const cookie = (publicOrigin ? '__Host-acorn' : 'acorn_' + token()) + '=';
  const attributes = '; HttpOnly; SameSite=Strict; Path=/;' + (publicOrigin ? ' Secure;' : '') + ' Max-Age=';
  let starting = 0;
  let stopping = false;

  // Looking up a project never creates one.
  function editorSession(req) {
    const pair = req.headers.cookie?.split('; ').find(value => value.startsWith(cookie));
    const session = projects.get(pair?.slice(cookie.length));
    return session && Date.now() < session.expires ? session : undefined;
  }

  // Called only from the operator socket. Retire access immediately, then let an in-flight
  // write finish before deleting its object. Queued work rechecks membership before running.
  async function revoke(report) {
    const session = [...projects.values()].find(s => s.report === report);
    if (!session) return 'absent';
    projects.delete(session.id);
    session.revoked = true;
    if (session.busy) return 'retiring';
    const removed = await dispose(session);
    return removed ? 'revoked' : 'retiring';
  }

  function renew(session) {
    session.expires = Math.min(session.limit, Date.now() + idle);
  }

  function deadlines(session) {
    return { expires: session.expires, limit: session.limit };
  }

  async function dispose(session) {
    projects.delete(session.id);
    if (!session.engine) return true;
    const done = session.engine.close();
    closing.add(done);
    try {
      const removed = await done;
      return !shared || removed;
    } finally {
      closing.delete(done);
    }
  }
  async function reclaim() {
    const expired = [...projects.values()].filter(s => !s.busy && Date.now() >= s.expires);
    await Promise.all([...closing, ...expired.map(dispose)]);
  }

  async function open(res) {
    if (retryAt > Date.now()) unavailable('The server is restarting.', (retryAt - Date.now()) / 1000);
    // An arrival between sweeps should be able to take a recently expired slot.
    if (projects.size + starting + closing.size >= maxSessions) await reclaim();
    if (stopping || projects.size + starting + closing.size >= maxSessions) fail(503, 'All projects are in use. Try the guided demo.');
    starting++;
    let engine;
    try {
      if (shared) {
        pendingPool ??= launchShared().catch(error => { pendingPool = undefined; backoff(); throw error; });
        const ready = await pendingPool;
        if (ready !== pool) throw Error('Server stopped during startup.');
      } else engine = await startEngine();
      const app = shared ? pool.sample() : await project(engine.request);
      if (stopping || res.destroyed) fail(503, 'Server stopping or visitor disconnected.');
      const id = token();
      // A report reference grants no authority. Never expose the cookie or a reader token to operators.
      const session = { id, report: randomBytes(10).toString('hex'), generation: token(), engine, app, pool,
        editor: limit(30, 5), reader: limit(15, 3), writes: limit(16, 1),
        links: new Map(), limit: Date.now() + lifetime, runs: 0, revision: token() };
      renew(session);
      projects.set(id, session);
      res.setHeader('Set-Cookie', cookie + id + attributes + Math.ceil(lifetime / 1000));
      session.usage = options.usage?.start();
      return session;
    } catch (error) {
      await engine?.close();
      if (!publicOrigin) console.error(error);
      unavailable('Could not start the live server. Try again or use the guided demo.', Math.max(3, (retryAt - Date.now()) / 1000));
    } finally { starting--; }
  }

  async function api(req, res, data, signal) {
    const { action, name } = data;
    const reader = req.headers.authorization !== undefined;
    let session;
    if (reader) {
      const preview = req.headers.authorization.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
      if (!preview || action !== 'run') fail(403, 'Read-only link.');
      session = [...projects.values()].find(s => s.links.get(name)?.token === preview);
    } else {
      session = editorSession(req);
      if (!session && action === 'open') {
        starts();
        if (retryAt > Date.now()) unavailable('The server is restarting.', (retryAt - Date.now()) / 1000);
        if (verify) await checkVisitor(() => verify(data.proof), signal);
        return bounded(async () => {
          const fresh = await open(res);
          return perform(fresh, res, data, false);
        }, signal);
      }
    }
    if (!session || Date.now() >= session.expires) fail(410, reader ? 'This link expired or was revoked.' : 'This project has expired.');
    // An older tab can share a cookie with a replacement project.
    const expected = req.headers['x-acorn-project'];
    if (expected && expected !== session.generation) fail(410, 'This project has expired.');
    if (action !== 'end') (reader ? session.reader : session.editor)();
    if (action === 'save' || action === 'create') session.writes();
    if (action === 'status') return deadlines(session);
    if (action === 'keep') {
      renew(session);
      return deadlines(session);
    }
    if (action === 'end') return perform(session, res, data, reader);
    return bounded(() => {
      if (!projects.has(session.id) || Date.now() >= session.expires ||
          (reader && 'Bearer ' + session.links.get(name)?.token !== req.headers.authorization)) {
        fail(410, reader ? 'This link expired or was revoked.' : 'This project has expired.');
      }
      return perform(session, res, data, reader);
    }, signal);
  }

  async function perform(session, res, data, reader) {
    const { action, name } = data;
    if (session.busy) fail(409, 'Another request is in progress. Try again.');
    session.busy = true;
    if (publicOrigin) res.setHeader('X-Acorn-Report', session.report);
    try {
      const { app, links, usage } = session;
      if (action === 'run') {
        if (!reader && app.has(name)) renew(session);
        res.setHeader('X-Acorn-Expires', session.expires);
        if (!reader) res.setHeader('X-Acorn-Revision', session.revision);
        let ids;
        try { ids = await app.run(name, reader); }
        catch (error) {
          if (error.status === 422) usage?.failed();
          throw error;
        }
        if (usage) {
          usage.ran();
          const link = reader && links.get(name);
          if (link && !link.used) {
            link.used = true;
            usage.opened();
          }
        }
        res.setHeader('X-Acorn-Runs', ++session.runs);
        return ids;
      }
      if (action === 'end') {
        await dispose(session);
        res.setHeader('Set-Cookie', cookie + attributes + '0');
        return { ok: true };
      }
      if (action === 'share' || action === 'revoke') {
        if (!app.has(name)) fail(404, 'Unknown view.');
        if (action === 'revoke') links.delete(name);
        else if (!links.has(name)) {
          links.set(name, { token: token(), used: false });
          usage?.shared();
        }
      } else if (action === 'create' || action === 'save') {
        await change(session, data);
        usage?.saved(action === 'create');
      }
      if (action !== 'open' && action !== 'resume') session.revision = token();
      renew(session);
      const views = (await session.app.describe()).map(v => ({ ...v, link: links.get(v.name)?.token }));
      return { views, generation: session.generation, revision: session.revision, ...deadlines(session), runs: session.runs };
    } finally {
      session.busy = false;
      if (session.revoked) {
        await dispose(session);
        fail(410, 'This temporary project has ended.');
      }
      if (shared && session.pool !== pool) fail(410, 'The server restarted. This temporary project has ended.');
    }
  }

  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (publicOrigin) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    try {
      const url = new URL(req.url, origin);
      const path = url.pathname;
      if (req.headers.host !== host || url.origin !== origin) fail(403, 'Invalid host.');
      // A credential-free check from the public site. Never boot a host, claim a
      // slot, read an editor cookie or expose session information to this origin.
      if (req.method === 'GET' && path === '/_issuetracker/ready' && !url.search) {
        res.setHeader('Access-Control-Allow-Origin', 'https://restact.org');
        const ready = !guidedOnly && !stopping && retryAt <= Date.now()
          && projects.size + starting + closing.size < maxSessions && (pool?.copies ?? 0) < maxProjects;
        res.writeHead(ready ? 204 : 503);
        return res.end();
      }
      const data = await operation(req, url, origin);
      if (data) {
        if (guidedOnly) unavailable('Live projects are paused. Try the guided demo.', 60);
        if (data.action !== 'end') traffic();
        const controller = new AbortController();
        res.once('close', () => controller.abort());
        const result = await api(req, res, data, controller.signal);
        res.setHeader('X-Acorn-Now', Date.now());
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      }
      if (req.method !== 'GET') fail(405, 'Method unavailable.');
      const file = join('dist', path.endsWith('/') ? path + 'index.html' : path);
      const type = types[extname(file)];
      if (!type || !file.startsWith('dist/')) fail(404, 'Not found.');
      let body = await readFile(file).catch(() => fail(404, 'Not found.'));
      if (type === 'text/html' && !guidedOnly) {
        const resume = path === '/issues/' && editorSession(req) ? ' data-resume' : '';
        const challenge = siteKey && path === '/issues/' ? ' data-site-key="' + siteKey + '"' : '';
        body = body.toString().replace('<head>', '<head><meta name="tracker-runtime" content="' + mode + '"' + resume + challenge + '>');
      }
      res.writeHead(200, { 'Content-Type': type });
      res.end(body);
    } catch (error) {
      if (res.destroyed) return;
      if (error.status === 429 || error.status === 503) res.setHeader('Retry-After', error.retry || 3);
      const malformed = error instanceof SyntaxError;
      res.writeHead(error.status || (malformed ? 400 : 500), { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.status ? error.message : malformed ? 'Invalid JSON.' : 'Tracker unavailable.' }));
    }
  });
  server.listen(options.port ?? 0, '127.0.0.1');
  try {
    await once(server, 'listening');
  } catch (error) {
    if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
    throw error;
  }
  const local = 'http://127.0.0.1:' + server.address().port;
  const origin = publicOrigin || local;
  const host = new URL(origin).host;
  const sweep = setInterval(() => reclaim().catch(console.error), Math.min(idle, lifetime, 15000));
  return {
    origin: local,
    revoke,
    status: () => ({
      mode: guidedOnly ? 'guided' : adapter,
      sessions: projects.size, maxSessions, copies: pool?.copies ?? 0, maxProjects,
      host: pool ? 'running' : retryAt > Date.now() ? 'backoff' : pendingPool ? 'starting' : 'idle',
    }),
    async close() {
      stopping = true;
      clearInterval(sweep);
      await new Promise(resolve => server.close(resolve));
      try {
        await Promise.all([...closing, ...Array.from(projects.values(), dispose)]);
      } finally {
        await pool?.close();
        if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
      }
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tracker = await serve(process.argv[2] || 'restactd', undefined, undefined, undefined, {
    access: settings(process.env), port: listenerPort(process.env.ACORN_PORT),
  });
  console.log('Acorn loopback listener · ' + tracker.origin);
  if (process.env.ACORN_PUBLIC_ORIGIN) console.log('Expected origin · ' + process.env.ACORN_PUBLIC_ORIGIN);
  const stop = () => tracker.close().then(() => process.exit());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
