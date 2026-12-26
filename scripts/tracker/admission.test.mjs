import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configuration } from '../../ops/acorn/launcher.mjs';
import { listen, run } from '../../ops/acorn/operator.mjs';
import { probe } from '../../ops/acorn/probe.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { bucket, listenerPort, settings, workQueue } from './admission.mjs';
import { modulePath, proposals, viewComponent, viewPath } from '../../src/lib/issues.ts';
import { runtime } from '../club/runtime.mjs';
import { serve } from './server.mjs';

const origin = 'https://acorn.example';
const config = { ACORN_PUBLIC_ORIGIN: origin, ACORN_TURNSTILE_SITE_KEY: 'public_key', ACORN_TURNSTILE_SECRET: 'server-only' };

test('tracker links use a single validated view name without changing the verb syntax', () => {
  assert.equal(viewPath('firstIssues2'), '/act/issues:firstIssues2');
  assert.equal(viewComponent('unanswered'), 'unanswered');
  assert.equal(viewPath('a'.repeat(24)), '/act/issues:' + 'a'.repeat(24));
  assert.equal(modulePath('firstIssues'), '/act/modules?verb=issues:firstIssues&kind=function&lang=text/javascript&produces=application/json&exec=owner&compose=deny');
  for (const name of ['', '1first', 'Priority', 'a'.repeat(25), 'a/b', 'a?b', 'a&b', 'a#b', 'a%20', 'a<b']) {
    for (const build of [viewComponent, viewPath, modulePath]) assert.throws(() => build(name), /lowercase/);
  }
});

test('the tunnel can target a fixed loopback port', () => {
  assert.equal(listenerPort(), 0);
  assert.equal(listenerPort('9090'), 9090);
  for (const invalid of ['0', '', '65536', '-12', 'localhost:9000']) assert.throws(() => listenerPort(invalid));
});

test('hosted mode requires a single exact HTTPS origin and both keys', () => {
  for (const url of ['http://acorn.example', 'https://acorn.example/x', 'https://user@acorn.example', '']) {
    assert.throws(() => settings({ ...config, ACORN_PUBLIC_ORIGIN: url }));
  }
  for (const key of Object.keys(config)) assert.throws(() => settings({ ...config, [key]: undefined }));
  assert.throws(() => settings({ ...config, ACORN_TURNSTILE_SITE_KEY: 'invalid"key' }));
  assert.deepEqual(settings({}), { guidedOnly: false });
});

test('check token, hostname and action and reject provider failures', async () => {
  const valid = { success: true, hostname: 'acorn.example', action: 'acorn_open' };
  let reply = valid;
  const access = settings(config, async (url, init) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(init.body.get('secret'), config.ACORN_TURNSTILE_SECRET);
    assert.equal(init.body.get('response'), 'proof');
    return Response.json(reply);
  });
  await access.verify('proof');
  for (const token of [null, '', [], 'x'.repeat(2049)]) await assert.rejects(access.verify(token), { status: 403 });
  for (const field of [{ success: false }, { hostname: 'other.example' }, { action: 'other' }]) {
    reply = { ...valid, ...field };
    await assert.rejects(access.verify('proof'), { status: 403 });
  }
  await assert.rejects(settings(config, async () => { throw Error('offline'); }).verify('proof'), { status: 503 });
});

test('bursts, refill, queue overflow, deadline and cancellation', async () => {
  let now = 0;
  const take = bucket(2, 1, () => now);
  take(); take();
  now = 999;
  assert.throws(take, { status: 429, retry: 1 });
  now++;
  take();
  const queue = workQueue(1, 1, 50);
  const signal = new AbortController().signal;
  const gate = Promise.withResolvers();
  const running = queue(() => gate.promise, signal);
  let called = false;
  const work = () => { called = true; };
  const controller = new AbortController();
  const queued = queue(work, controller.signal);
  await assert.rejects(queue(work, signal), { status: 503 });
  controller.abort();
  await assert.rejects(queued, { name: 'AbortError' });
  await assert.rejects(queue(work, signal), { status: 503 });
  gate.resolve();
  await running;
  assert(!called);
  await queue(work, signal);
  assert(called);
});

// The test client acts as the local tunnel. Test keys and proofs never leave loopback.
function send(server, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request(server.origin + path, { method: body ? 'POST' : 'GET',
      headers: { Host: 'acorn.example', Origin: origin, 'Content-Type': 'application/json', ...headers } }, res => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => resolve({ text, status: res.statusCode, headers: res.headers }));
    });
    req.on('error', reject);
    req.end(typeof body === 'string' ? body : body && JSON.stringify(body));
  });
}
const open = { action: 'open', name: 'priority' };
test('a stalled verification cannot fill the runtime queue, bad proofs never boot a host', async t => {
  const gate = Promise.withResolvers();
  const ready = Promise.withResolvers();
  let checks = 0, boots = 0;
  const access = settings(config, async () => {
    if (++checks === 6) ready.resolve();
    await gate.promise;
    return Response.json({ success: false });
  });
  const server = await serve('restactd', undefined, 1, undefined, { access, startHost: () => { boots++; throw Error(); } });
  t.after(() => { gate.resolve(); return server.close(); });
  await probe(origin, 'live', new URL(server.origin).port);
  const page = await send(server, '/issues/');
  assert.match(page.text, /data-site-key="public_key"/);
  assert(!page.text.includes(config.ACORN_TURNSTILE_SECRET));
  assert.equal((await send(server, '/issues/', null, { Host: 'untrusted.example' })).status, 403);
  assert.equal((await send(server, '/_issuetracker', open, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await send(server, '/_issuetracker', open)).status, 403);
  const attempt = () => send(server, '/_issuetracker', { ...open, proof: 'fake' });
  const pending = Array.from({ length: 6 }, attempt);
  await Promise.race([ready.promise, sleep(5000, null, { ref: false }).then(() => assert.fail('checks never started'))]);
  const full = await attempt();
  assert.equal(full.status, 503);
  assert(full.headers['retry-after']);
  assert.equal((await send(server, '/issues/?guided=1')).status, 200);
  gate.resolve();
  for (const response of await Promise.all(pending)) assert.equal(response.status, 403);
  assert.equal(boots, 0);
});

test('a verified session uses a secure cookie, rate limits independently, and can always end', async t => {
  let checks = 0;
  const access = settings(config, async () => {
    checks++;
    return Response.json({ success: true, action: 'acorn_open', hostname: 'acorn.example' });
  });
  const server = await serve('restactd', undefined, 1, undefined, { access });
  t.after(() => server.close());
  const session = await send(server, '/_issuetracker', { ...open, proof: 'test' });
  assert.equal(session.status, 200);
  const cookie = session.headers['set-cookie'][0];
  assert.match(cookie, /^__Host-acorn=.*; HttpOnly; SameSite=Strict; Path=\/; Secure;/);
  const headers = { Cookie: cookie.split(';')[0] };
  const manage = action => send(server, '/_issuetracker', { ...open, action }, headers);
  assert.equal((await manage('resume')).status, 200);
  assert.equal((await manage('share')).status, 403);
  assert.equal((await manage('revoke')).status, 403);
  assert.equal((await send(server, '/act/issues:priority', null, { ...headers, Authorization: 'Bearer retired' })).status, 403);
  assert.equal(checks, 1);
  const attempts = await Promise.all(Array.from({ length: 40 }, () => manage('status')));
  const limited = attempts.find(r => r.status === 429);
  assert(limited?.headers['retry-after']);
  assert.equal((await send(server, '/act/issues:priority')).status, 410);
  await sleep(250);
  assert.equal((await manage('status')).status, 200);
  assert.equal((await manage('end')).status, 200);
});

test('guided-only switch leaves the static exercise available and rejects all live operations', async t => {
  const access = settings({ ACORN_PUBLIC_ORIGIN: origin, ACORN_GUIDED_ONLY: '1' });
  const server = await serve('restactd', undefined, 1, undefined, { access });
  t.after(() => server.close());
  await probe(origin, 'guided', new URL(server.origin).port);
  const page = await send(server, '/issues/');
  assert.equal(page.status, 200);
  assert.doesNotMatch(page.text, /name="tracker-runtime"/);
  assert.equal((await send(server, '/_issuetracker', open)).status, 503);
  assert.equal((await send(server, '/act/issues:priority')).status, 503);
});

test('runtime capacity failures permit retry, but a CPU overrun needs an edit', async () => {
  const { project } = await import('./project.mjs');
  let code = 'quota';
  const app = await project(async path => {
    if (path === '/.well-known/restact') return Response.json({ service: { features: ['verb-private-default'] } });
    if (path === '/act/issues:priority') return Response.json({ restact_code: code }, { status: 429 });
    return new Response(null, { status: 204 });
  });
  await assert.rejects(app.run('priority'), { status: 503 });
  code = 'cpu-budget';
  await assert.rejects(app.run('priority'), { status: 422, message: /CPU budget/ });
});

test('hosts must keep new uploads private from creation', async () => {
  const { project } = await import('./project.mjs');
  await assert.rejects(project(async path => {
    assert.equal(path, '/.well-known/restact');
    return Response.json({ service: { features: [] } });
  }), { status: 503, message: /private uploads/ });
});

test('service requires an explicit hosting configuration and fails closed without credentials', async () => {
  const env = { ACORN_PORT: '8788', ACORN_PUBLIC_ORIGIN: origin, ACORN_GUIDED_ONLY: '1' };
  assert.deepEqual(await configuration(env), { port: 8788, access: { origin, guidedOnly: true } });
  for (const key of Object.keys(env)) await assert.rejects(configuration({ ...env, [key]: undefined }));
  await assert.rejects(configuration({ ...env, ACORN_GUIDED_ONLY: '0' }), /credential/);
});

// Exercise the shared launcher without requiring restactd or waiting for real backoff.
async function cleanupServer(t, remove) {
  const sources = new Map();
  const host = {
    exited: new Promise(() => {}), close: async () => {},
    async request(path, init = {}) {
      if (path === '/.well-known/restact') {
        return Response.json({ service: { features: ['verb-private-default'] }, verbs: Array.from(sources.keys(), route => ({ route })) });
      }
      if (path.startsWith('/act/modules?')) {
        const route = new URL(path, origin).searchParams.get('verb');
        sources.set(route, init.body);
      }
      const [, , route, property] = path.split('/');
      if (property === 'meta') return Response.json({ route, verb: { kind: 'function' } });
      if (property === 'code') return new Response(sources.get(route));
      if (init.method === 'DELETE') return remove(path);
      return new Response(null, { status: 204 });
    },
  };
  const access = settings(config, async () => Response.json({ success: true, action: 'acorn_open', hostname: 'acorn.example' }));
  const server = await serve('restactd', undefined, 1, undefined, { access, startHost: async () => host });
  t.after(() => server.close());
  const start = async () => {
    const res = await send(server, '/_issuetracker', { ...open, proof: 'test' });
    assert.equal(res.status, 200);
    return { Cookie: res.headers['set-cookie'][0].split(';')[0] };
  };
  const create = (headers, source = proposals[0].source) => send(server, modulePath('newView'), source,
    { ...headers, 'Content-Type': 'text/javascript', 'If-None-Match': '*' });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const advance = async ms => {
    t.mock.timers.tick(ms);
    await sleep(0); // Let the queued DELETE finish.
  };
  return { server, start, create, advance };
}

test('only the public homepage can be cached across Acorn sessions', async t => {
  const { server, start, create } = await cleanupServer(t, () => new Response(null, { status: 204 }));
  const home = await send(server, '/');
  assert.equal(home.status, 200);
  assert.match(home.headers['cache-control'], /^public, .*s-maxage=300/);
  assert.doesNotMatch(home.text, /data-resume|data-site-key=/);
  assert.equal(server.status().sessions, 0);
  const first = await start();
  const saved = await create(first);
  assert.equal(saved.status, 200);
  assert.match(saved.headers['cache-control'], /no-store/);
  for (const headers of [first, await start(), {}]) {
    const response = await send(server, '/', null, headers);
    assert.equal(response.text, home.text);
    assert.equal(response.headers['cache-control'], home.headers['cache-control']);
    assert(!response.headers['set-cookie'] && !response.headers['x-acorn-report']);
    const tracker = await send(server, '/issues/?implement=122', null, headers);
    assert.equal(tracker.text.includes('data-resume'), !!headers.Cookie);
    assert.match(tracker.headers['cache-control'], /no-store/);
    const resume = await send(server, '/_issuetracker', { ...open, action: 'resume' }, headers);
    assert.match(resume.headers['cache-control'], /no-store/);
    assert.equal(resume.text.includes('newView'), headers === first);
  }
  for (const path of ['/act/issues:priority', '/missing', '/start/app/?view=newView']) {
    assert.match((await send(server, path)).headers['cache-control'], /no-store/);
  }
});

test('failed cleanup holds one slot until a retry confirms deletion', async t => {
  const deletes = [];
  const { server, start, create, advance } = await cleanupServer(t, path => {
    deletes.push(path);
    if (deletes.length === 1) throw Error('Connection lost');
    if (deletes.length === 2) return new Response(null, { status: 503 });
    if (deletes.length === 3) return new Response(null, { status: 404 });
    return new Response(null, { status: 204 });
  });
  const first = await start();
  assert.equal((await create(first)).status, 200);
  const ended = await send(server, '/_issuetracker', { ...open, action: 'end' }, first);
  assert.equal(ended.status, 200);
  assert.equal((await send(server, '/act/issues:priority', null, first)).status, 410);
  assert.equal(server.status().sessions, 0);
  assert.equal(server.status().copies, 1);
  const next = await start();
  assert.equal((await create(next)).status, 503);
  await advance(1000);
  assert.equal(deletes.length, 2);
  await advance(1999);
  assert.equal(deletes.length, 2);
  assert.equal(server.status().copies, 1);
  await advance(1);
  assert.deepEqual(deletes, [deletes[0], deletes[0], deletes[0]]);
  assert.equal(server.status().copies, 0);
  assert.equal((await create(next)).status, 200);
  assert.equal(server.status().copies, 1);
});

test('failed first saves and operator revocations retry cleanup without replaying edits', async t => {
  let attempts = 0;
  const { server, start, create, advance } = await cleanupServer(t, () =>
    new Response(null, { status: ++attempts % 2 ? 503 : 204 }));
  const editor = await start();
  assert.equal((await create(editor, ' ')).status, 400);
  assert.equal(server.status().copies, 1);
  await advance(1000);
  assert.equal(server.status().copies, 0);
  const saved = await create(editor);
  assert.equal(saved.status, 200);
  assert.equal(await server.revoke(saved.headers['x-acorn-report']), 'retiring');
  assert.equal(server.status().sessions, 0);
  assert.equal(server.status().copies, 1);
  await advance(1000);
  assert.equal(server.status().copies, 0);
  assert.equal(attempts, 4);
});

test('a report identifies just one session, and only the local socket can retire it', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'acorn-operator-'));
  const socket = join(dir, 'operator.sock');
  const access = settings(config, async () => Response.json({ success: true, action: 'acorn_open', hostname: 'acorn.example' }));
  const entered = Promise.withResolvers(), gate = Promise.withResolvers();
  let pause = false;
  async function startHost(...args) {
    const host = await runtime(...args);
    return { ...host, async request(...requestArgs) {
      if (pause && requestArgs[0].endsWith(':priority')) {
        entered.resolve();
        await gate.promise;
      }
      return host.request(...requestArgs);
    } };
  }
  const server = await serve('restactd', undefined, 2, undefined, { access, startHost });
  const operator = await listen(server, socket);
  t.after(async () => {
    gate.resolve();
    operator.close();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  });
  const start = async () => {
    const res = await send(server, '/_issuetracker', { ...open, proof: 'test' });
    assert.equal(res.status, 200);
    return { Cookie: res.headers['set-cookie'][0].split(';')[0] };
  };
  const first = await start(), second = await start();
  const create = await send(server, modulePath('newView'), proposals[0].source,
    { ...first, 'Content-Type': 'text/javascript', 'If-None-Match': '*' });
  assert.equal(create.status, 200);
  assert(JSON.parse(create.text).views.every(view => !('link' in view)));
  const route = '/act/issues:priority';
  const result = await send(server, route, null, first);
  assert.equal(result.status, 200);
  const report = result.headers['x-acorn-report'];
  assert.match(report, /^[a-f0-9]{20}$/);
  assert.equal(report, create.headers['x-acorn-report']);
  assert.equal((await send(server, '/act/issues:newView', null, second)).status, 404);
  const otherViews = await send(server, '/_issuetracker', { ...open, action: 'resume' }, second);
  assert.deepEqual(JSON.parse(otherViews.text).views.map(view => view.name), ['priority']);
  assert.notEqual(report, (await send(server, route, null, second)).headers['x-acorn-report']);
  assert.equal((await send(server, route, null, { Authorization: 'Bearer ' + report })).status, 403);
  assert.equal((await send(server, '/_issuetracker', { ...open, action: 'revoke-project', report }, first)).status, 403);
  await assert.rejects(run('revoke invalid', socket));
  const status = await run('status', socket);
  assert.equal(JSON.parse(status).sessions, 2);
  for (const privateValue of [report, first.Cookie, second.Cookie]) assert(!status.includes(privateValue));
  assert.equal(JSON.parse(status).copies, 1);
  pause = true;
  const busy = send(server, route, null, first);
  await Promise.race([entered.promise, sleep(5000, null, { ref: false }).then(() => assert.fail('read never started'))]);
  assert.equal(await run('revoke ' + report, socket), 'retiring');
  assert.equal((await send(server, route, null, first)).status, 410);
  pause = false;
  gate.resolve();
  assert.equal((await busy).status, 410);
  assert.equal(JSON.parse(await run('status', socket)).copies, 0);
  assert.equal(await run('revoke ' + report, socket), 'absent');
  assert.equal((await send(server, route, null, first)).status, 410);
  assert.equal((await send(server, route, null, second)).status, 200);
  assert.equal(JSON.parse(await run('status', socket)).sessions, 1);
  const other = (await send(server, route, null, second)).headers['x-acorn-report'];
  assert.equal(await run('revoke ' + other, socket), 'revoked');
});
