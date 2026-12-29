import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configuration } from '../../ops/acorn/launcher.mjs';
import { listen, run } from '../../ops/acorn/operator.mjs';
import { probe } from '../../ops/acorn/probe.mjs';
import { startUsage } from '../../ops/acorn/usage.mjs';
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
function send(server, path, body, headers = {}, method = body ? 'POST' : 'GET') {
  return new Promise((resolve, reject) => {
    const req = request(server.origin + path, { method,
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
  const status = await send(server, '/_issuetracker/ready', null, { Origin: 'https://restact.org' });
  assert.equal(status.status, 204);
  assert.equal(status.text, '');
  assert.equal(status.headers['access-control-allow-origin'], 'https://restact.org');
  assert.equal(status.headers['access-control-allow-credentials'], undefined);
  assert.equal(status.headers['set-cookie'], undefined);
  assert.equal(status.headers['cache-control'], 'no-store');
  assert.equal(page.headers['access-control-allow-origin'], undefined);
  assert.equal(server.status().sessions, 0);
  assert.equal(checks, 0);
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
  const link = JSON.parse((await manage('share')).text).views[0].link;
  assert.equal(checks, 1);
  const attempts = await Promise.all(Array.from({ length: 40 }, () => manage('status')));
  const limited = attempts.find(r => r.status === 429);
  assert(limited?.headers['retry-after']);
  assert.equal((await send(server, '/act/issues:priority', null, { Authorization: 'Bearer ' + link })).status, 200);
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
  assert.equal((await send(server, '/_issuetracker/ready')).status, 503);
  assert.equal((await send(server, '/_issuetracker', open)).status, 503);
  assert.equal((await send(server, '/act/issues:priority')).status, 503);
});

test('runtime capacity failures permit retry, but a CPU overrun needs an edit', async () => {
  const { project } = await import('./project.mjs');
  let code = 'quota';
  const app = await project(async path => {
    if (path === '/.well-known/restact') return Response.json({ service: { features: [] } });
    if (path === '/act/issues:priority') return Response.json({ restact_code: code }, { status: 429 });
    return new Response(null, { status: 204 });
  });
  await assert.rejects(app.run('priority', false), { status: 503 });
  code = 'cpu-budget';
  await assert.rejects(app.run('priority', false), { status: 422, message: /CPU budget/ });
  await assert.rejects(app.run('priority', true), { status: 422, message: 'This view is unavailable.' });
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
        return Response.json({ service: { features: [] }, verbs: Array.from(sources.keys(), route => ({ route })) });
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
  assert.equal((await send(server, '/_issuetracker/ready')).status, 503);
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
  assert.equal((await send(server, '/_issuetracker/ready')).status, 204);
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
  const share = await send(server, '/_issuetracker', { ...open, action: 'share' }, first);
  const link = JSON.parse(share.text).views.find(view => view.name === 'priority').link;
  const route = '/act/issues:priority';
  const reader = { Authorization: 'Bearer ' + link };
  const result = await send(server, route, null, reader);
  assert.equal(result.status, 200);
  const report = result.headers['x-acorn-report'];
  assert.match(report, /^[a-f0-9]{20}$/);
  assert.equal(report, share.headers['x-acorn-report']);
  // A reader signed in to Access might also be editing an unrelated project.
  const mixed = { ...reader, Cookie: second.Cookie + '; CF_Authorization=fixture' };
  const readWithCookies = await send(server, route, null, mixed);
  assert.equal(readWithCookies.status, 200);
  assert.equal(readWithCookies.headers['x-acorn-report'], report);
  assert.equal(readWithCookies.headers['x-acorn-revision'], undefined);
  assert.equal((await send(server, '/_issuetracker', { ...open, action: 'end' }, mixed)).status, 403);
  assert.notEqual(report, (await send(server, route, null, second)).headers['x-acorn-report']);
  assert.equal((await send(server, route, null, { Authorization: 'Bearer ' + report })).status, 403);
  assert.equal((await send(server, '/_issuetracker', { ...open, action: 'revoke-project', report }, first)).status, 403);
  await assert.rejects(run('revoke ' + link, socket));
  const status = await run('status', socket);
  assert.equal(JSON.parse(status).sessions, 2);
  for (const privateValue of [report, link, first.Cookie]) assert(!status.includes(privateValue));
  assert.equal(JSON.parse(status).copies, 1);
  pause = true;
  const busy = send(server, route, null, reader);
  await Promise.race([entered.promise, sleep(5000, null, { ref: false }).then(() => assert.fail('read never started'))]);
  assert.equal(await run('revoke ' + report, socket), 'retiring');
  assert.equal((await send(server, route, null, first)).status, 410);
  pause = false;
  gate.resolve();
  assert.equal((await busy).status, 410);
  assert.equal(JSON.parse(await run('status', socket)).copies, 0);
  assert.equal(await run('revoke ' + report, socket), 'absent');
  for (const headers of [first, reader, mixed]) assert.equal((await send(server, route, null, headers)).status, 410);
  assert.equal((await send(server, route, null, second)).status, 200);
  assert.equal(JSON.parse(await run('status', socket)).sessions, 1);
  const other = (await send(server, route, null, second)).headers['x-acorn-report'];
  assert.equal(await run('revoke ' + other, socket), 'revoked');
});

test('daily totals exclude probes, duplicate shares, refreshes, failed edits and project data', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'acorn-usage-'));
  const usage = await startUsage(dir, () => Date.parse('2026-12-28T12:00Z'));
  const access = settings(config, async () => Response.json({ success: true, hostname: 'acorn.example', action: 'acorn_open' }));
  const server = await serve('restactd', undefined, 2, undefined, { access, usage });
  t.after(async () => {
    await server.close();
    await usage.close();
    await rm(dir, { recursive: true, force: true });
  });
  await probe(origin, 'live', new URL(server.origin).port);
  assert.equal((await send(server, '/_issuetracker', open)).status, 403);
  const action = (action, headers) => send(server, '/_issuetracker', { ...open, action, proof: 'test' }, headers);
  const session = await action('open');
  assert.equal(session.status, 200);
  const editor = { Cookie: session.headers['set-cookie'][0].split(';')[0] };
  const route = '/act/issues:priority';
  const firstTag = JSON.parse(session.text).views[0].tag;
  const save = (tag, source) => send(server, route + '/code', source,
    { ...editor, 'Content-Type': 'text/javascript', 'If-Match': tag }, 'PUT');
  assert.equal((await action('open', editor)).status, 200);
  assert.equal((await send(server, route, null, editor)).status, 200);
  assert.equal((await save('"stale"', proposals[0].source)).status, 412);
  assert.equal((await save(firstTag, proposals[0].source)).status, 200);
  const share = async () => {
    const res = await action('share', editor);
    assert.equal(res.status, 200);
    return JSON.parse(res.text).views[0].link;
  };
  const link = await share();
  assert.equal(await share(), link);
  const read = token => send(server, route, null, { Authorization: 'Bearer ' + token });
  assert.equal((await read(link)).status, 200);
  assert.equal((await read(link)).status, 200);
  assert.equal((await action('revoke', editor)).status, 200);
  assert.equal((await read(link)).status, 410);
  const fresh = await share();
  assert.notEqual(fresh, link);
  assert.equal((await read(fresh)).status, 200);
  const name = 'myPrivateName';
  assert.equal((await send(server, modulePath(name), 'function invoke(){return [999]}',
    { ...editor, 'Content-Type': 'text/javascript', 'If-None-Match': '*' })).status, 200);
  assert.equal((await send(server, '/act/issues:' + name, null, editor)).status, 422);
  assert.equal((await send(server, '/act/issues:unknown', null, editor)).status, 404);
  assert.equal((await action('end', editor)).status, 200);
  assert.equal((await read(fresh)).status, 410);
  assert.equal((await send(server, '/usage.json')).status, 404);
  await usage.close();
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'usage.json'), 'utf8')), {
    '2026-12-28': {
      sessions: 1, originalRuns: 1, firstSaves: 1, repeatSavers: 1, additionalSaves: 1,
      viewsCreated: 1, linksCreated: 2, linksUsed: 2, failedRuns: 1,
    },
  });
});
