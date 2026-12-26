// Run through node --input-type=module - [origin] from a packaged site root.
// The supplied origin is only a Host/Origin fixture. Every connection goes to loopback.
import assert from 'node:assert/strict';
import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { once } from 'node:events';
import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const load = file => import(pathToFileURL(resolve(file)));
const { settings } = await load('scripts/tracker/admission.mjs');
const { serve } = await load('scripts/tracker/server.mjs');
const { probe } = await load('ops/acorn/probe.mjs');
const { guidedResult, original, proposals } = await load('src/lib/issues.ts');

const origin = process.argv[2] ?? 'https://trial.example';
const url = new URL(origin);
assert.equal(url.origin, origin);
assert.equal(url.protocol, 'https:');
const wrong = 'https://other.invalid';
assert.notEqual(url.hostname, new URL(wrong).hostname);
const access = settings({
  ACORN_PUBLIC_ORIGIN: origin, ACORN_TURNSTILE_SITE_KEY: 'fixture', ACORN_TURNSTILE_SECRET: 'fixture',
}, async (_, init) => Response.json({
  success: true, action: 'acorn_open',
  hostname: init.body.get('response') === 'approved' ? url.hostname : new URL(wrong).hostname,
}));
const route = '/act/issues:priority';
const change = proposals[0].source;
const engines = [];
// Observe only children of this test. Never look up a process by name or external PID.
function spawned({ process: child }) {
  child.once('spawn', () => {
    if (child.spawnfile === process.env.RESTACTD_BIN) engines.push(child);
  });
}

let server;
async function call(path, headers = {}, body, expected = 200) {
  const script = typeof body === 'string';
  const req = request(server.origin + path, {
    method: script ? 'PUT' : body ? 'POST' : 'GET',
    headers: { Host: url.host, Origin: origin, 'Content-Type': script ? 'text/javascript' : 'application/json', ...headers },
    signal: AbortSignal.timeout(90000),
  });
  const response = once(req, 'response');
  req.end(script ? body : JSON.stringify(body));
  const [res] = await response;
  let text = '';
  res.setEncoding('utf8');
  for await (const chunk of res) text += chunk;
  assert.equal(res.statusCode, expected, req.method + ' ' + path + ' returned ' + res.statusCode);
  return { data: JSON.parse(text), headers: res.headers };
}
const manage = (action, headers, status, proof = 'approved') =>
  call('/_issuetracker', headers, { action, name: 'priority', proof }, status);
async function visit(label) {
  const start = performance.now();
  const { data, headers } = await manage('open');
  const editor = { Cookie: headers['set-cookie'][0].split(';')[0] };
  assert.deepEqual((await call(route, editor)).data, guidedResult(original));
  console.log(label, Math.round(performance.now() - start), 'ms to original result');
  return { editor, tag: data.views.find(v => v.name === 'priority').tag };
}
async function edit({ editor, tag }) {
  await call(route + '/code', { ...editor, 'If-Match': tag }, change);
  const reader = { Authorization: 'Bearer ' + (await manage('share', editor)).data.views[0].link };
  for (const who of [editor, reader]) assert.deepEqual((await call(route, who)).data, guidedResult(change));
  return reader;
}

subscribe('child_process', spawned);
try {
  const paused = settings({ ACORN_PUBLIC_ORIGIN: origin, ACORN_GUIDED_ONLY: '1' });
  server = await serve('restactd', undefined, undefined, undefined, { access: paused });
  await probe(origin, 'guided', new URL(server.origin).port);
  await server.close();
  server = undefined;
  server = await serve('restactd', undefined, undefined, undefined, { access });
  await probe(origin, 'live', new URL(server.origin).port);
  await call(route, { Host: new URL(wrong).host }, undefined, 403);
  await manage('open', { Origin: wrong }, 403);
  await manage('open', {}, 403, 'wrong-host');
  assert.equal(engines.length, 0);
  const first = await visit('Cold');
  await manage('end', first.editor);
  assert.equal(server.status().sessions, 0);
  assert.equal(server.status().copies, 0);
  const next = await visit('Warm');
  const reader = await edit(next);
  assert.equal(engines.length, 1);
  const stopped = once(engines[0], 'exit');
  assert(engines[0].kill('SIGKILL'));
  assert.equal((await stopped)[1], 'SIGKILL');
  await sleep(0);
  assert.equal(server.status().sessions, 0);
  assert.equal(server.status().copies, 0);
  for (const who of [next.editor, reader]) await call(route, who, undefined, 410);
  assert.equal(engines.length, 1);
  for (let i = 0; i < 100 && server.status().host === 'backoff'; i++) await sleep(50);
  const fresh = await visit('Replacement');
  await edit(fresh);
  assert.equal(engines.length, 2);
  for (const who of [next.editor, reader]) await call(route, who, undefined, 410);
  await manage('end', fresh.editor);
} finally {
  unsubscribe('child_process', spawned);
  await server?.close();
}
assert(engines.every(child => child.exitCode !== null || child.signalCode !== null));
console.log('Origin checks, engine crash, stale session rejection and fresh save passed.');
