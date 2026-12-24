// Local preview only. Use a shared restactd host or dedicated runtimes for comparison.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runtime } from '../club/runtime.mjs';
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
    const data = JSON.parse(await payload(req, 'application/json', 1024));
    if (!data || !validName(data.name)) fail(400, 'Check the view name.');
    if (data.preview !== undefined || !['open', 'resume', 'status', 'keep', 'share', 'revoke', 'end'].includes(data.action)) {
      fail(403, 'Unsupported project operation.');
    }
    return { action: data.action, name: data.name };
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

export async function serve(adapter, lifetime = 20 * 60_000, maxProjects, idle = 5 * 60_000) {
  const shared = adapter === 'restactd';
  const mode = adapter === 'restactd-dedicated' ? 'restactd' : adapter;
  if (!['restactd', 'restact-js'].includes(mode)) throw Error('Choose restactd, restactd-dedicated or restact-js.');
  maxProjects ??= shared ? 64 : 3;
  const maxSessions = shared ? maxProjects + 256 : maxProjects;
  let pool;
  let pendingPool;
  let deletion = Promise.resolve();
  let copies = 0;
  const concurrent = 4;
  let running = 0;
  const queue = [];
  async function bounded(work) {
    if (running < concurrent) running++;
    else {
      if (queue.length >= 24) fail(503, 'The server is busy. Try again shortly.');
      await new Promise(resolve => queue.push(resolve));
    }
    try { return await work(); }
    finally {
      if (queue.length) queue.shift()();
      else running--;
    }
  }
  async function launchShared() {
    const host = await runtime(mode, { cacheDir, concurrent });
    try { return await sharedHost(host); }
    catch (error) { await host.close(); throw error; }
  }
  async function change(session, data) {
    if (session.engine) return session.app.change(data);
    if (copies >= maxProjects) await reclaim();
    if (copies >= maxProjects) fail(503, 'All projects are in use. Your draft is still here. Try saving again shortly.');
    copies++;
    try {
      session.engine = await pool.fork(data);
      session.app = session.engine.app;
    } catch (error) {
      copies--;
      throw error;
    }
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
  const cookie = 'acorn_' + token() + '=';
  let starting = 0;
  let stopping = false;

  // Looking up a project never creates one.
  function editorSession(req) {
    const pair = req.headers.cookie?.split('; ').find(value => value.startsWith(cookie));
    const session = projects.get(pair?.slice(cookie.length));
    return session && Date.now() < session.expires ? session : undefined;
  }

  function renew(session) {
    session.expires = Math.min(session.limit, Date.now() + idle);
  }

  function deadlines(session) {
    return { expires: session.expires, limit: session.limit };
  }

  async function dispose(session) {
    projects.delete(session.id);
    if (!session.engine) return;
    // A single sweep can expire many objects. Avoid a burst of simultaneous deletes.
    const done = shared ? deletion.then(() => session.engine.close()) : session.engine.close();
    if (shared) deletion = done.catch(() => {});
    closing.add(done);
    try {
      await done;
      if (shared) copies--;
    } finally {
      closing.delete(done);
    }
  }
  async function reclaim() {
    const expired = [...projects.values()].filter(s => !s.busy && Date.now() >= s.expires);
    await Promise.all([...closing, ...expired.map(dispose)]);
  }

  async function open(res) {
    // An arrival between sweeps should be able to take a recently expired slot.
    if (projects.size + starting + closing.size >= maxSessions) await reclaim();
    if (stopping || projects.size + starting + closing.size >= maxSessions) fail(503, 'All projects are in use. Try the guided demo.');
    starting++;
    let engine;
    try {
      if (shared) {
        pendingPool ??= launchShared().catch(error => { pendingPool = undefined; throw error; });
        pool = await pendingPool;
      } else engine = await startEngine();
      const app = shared ? pool.sample() : await project(engine.request);
      if (stopping) fail(503, 'Server stopping.');
      const id = token();
      const session = { id, generation: token(), engine, app, links: new Map(), limit: Date.now() + lifetime, runs: 0, revision: token() };
      renew(session);
      projects.set(id, session);
      res.setHeader('Set-Cookie', cookie + id + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + Math.ceil(lifetime / 1000));
      return session;
    } catch (error) {
      await engine?.close();
      console.error(error);
      fail(503, 'Could not start the server. Check the launcher or try the guided demo.');
    } finally { starting--; }
  }

  async function api(req, res, data) {
    const { action, name } = data;
    const reader = req.headers.authorization !== undefined;
    let session;
    if (reader) {
      const preview = req.headers.authorization.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
      if (!preview || action !== 'run') fail(403, 'Read-only link.');
      session = [...projects.values()].find(s => s.links.get(name) === preview);
    } else {
      session = editorSession(req);
      if (!session && action === 'open') session = await open(res);
    }
    if (!session || Date.now() >= session.expires) fail(410, reader ? 'This link expired or was revoked.' : 'This project has expired.');
    // An older tab can share a cookie with a replacement project.
    const expected = req.headers['x-acorn-project'];
    if (expected && expected !== session.generation) fail(410, 'This project has expired.');
    if (action === 'status') return deadlines(session);
    if (action === 'keep') {
      renew(session);
      return deadlines(session);
    }
    if (session.busy) fail(409, 'Another request is in progress. Try again.');
    session.busy = true;
    try {
      const { app, links } = session;
      if (action === 'run') {
        if (!reader && app.has(name)) renew(session);
        res.setHeader('X-Acorn-Expires', session.expires);
        if (!reader) res.setHeader('X-Acorn-Revision', session.revision);
        const ids = await app.run(name, reader);
        res.setHeader('X-Acorn-Runs', ++session.runs);
        return ids;
      }
      if (action === 'end') {
        await dispose(session);
        res.setHeader('Set-Cookie', cookie + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return { ok: true };
      }
      if (action === 'share' || action === 'revoke') {
        if (!app.has(name)) fail(404, 'Unknown view.');
        if (action === 'share') links.set(name, links.get(name) || token());
        else links.delete(name);
      } else if (action === 'create' || action === 'save') {
        await change(session, data);
      }
      if (action !== 'open' && action !== 'resume') session.revision = token();
      renew(session);
      const views = (await session.app.describe()).map(v => ({ ...v, link: links.get(v.name) }));
      return { views, generation: session.generation, revision: session.revision, ...deadlines(session), runs: session.runs };
    } finally { session.busy = false; }
  }

  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    try {
      const url = new URL(req.url, origin);
      const path = url.pathname;
      if (req.headers.host !== origin.slice(7)) fail(403, 'Invalid host.');
      const data = await operation(req, url, origin);
      if (data) {
        const handle = () => api(req, res, data);
        const result = shared && !['status', 'keep', 'end'].includes(data.action)
          ? await bounded(handle) : await handle();
        res.setHeader('X-Acorn-Now', Date.now());
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      }
      if (req.method !== 'GET') fail(405, 'Method unavailable.');
      const file = join('dist', path.endsWith('/') ? path + 'index.html' : path);
      const type = types[extname(file)];
      if (!type || !file.startsWith('dist/')) fail(404, 'Not found.');
      let body = await readFile(file).catch(() => fail(404, 'Not found.'));
      if (type === 'text/html') {
        const resume = path === '/issues/' && editorSession(req) ? ' data-resume' : '';
        body = body.toString().replace('<head>', '<head><meta name="tracker-runtime" content="' + mode + '"' + resume + '>');
      }
      res.writeHead(200, { 'Content-Type': type });
      res.end(body);
    } catch (error) {
      const malformed = error instanceof SyntaxError;
      res.writeHead(error.status || (malformed ? 400 : 500), { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.status ? error.message : malformed ? 'Invalid JSON.' : 'Tracker unavailable.' }));
    }
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
  } catch (error) {
    if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
    throw error;
  }
  const origin = 'http://127.0.0.1:' + server.address().port;
  const sweep = setInterval(() => reclaim().catch(console.error), Math.min(idle, lifetime, 15000));
  return {
    origin,
    async close() {
      stopping = true;
      clearInterval(sweep);
      await new Promise(resolve => server.close(resolve));
      try {
        await Promise.all([...closing, ...Array.from(projects.values(), dispose)]);
      } finally {
        await deletion;
        await pool?.close();
        if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
      }
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tracker = await serve(process.argv[2] || 'restactd');
  console.log('Local issue tracker · ' + tracker.origin);
  const stop = () => tracker.close().then(() => process.exit());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
