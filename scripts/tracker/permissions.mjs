// Exercise host policies directly, independently of the website's path checks.
import assert from 'node:assert/strict';
import { runtime } from '../club/runtime.mjs';
import { sharedHost } from './shared.mjs';
import { guidedResult, original, proposals } from '../../src/lib/issues.ts';

export async function checkPermissions() {
  const engine = await runtime('restactd', { concurrent: 4 });
  const nouns = [];
  const callers = new Set();
  const host = {
    request(path, init, who) {
      if (init?.method === 'PUT' && /^\/act\/issues[a-f0-9]+$/.test(path)) nouns.push({ path, who });
      if (path === '/act/issues:priority' && !init?.method) callers.add(who);
      return engine.request(path, init, who);
    },
  };
  const change = { method: 'PUT', headers: { 'Content-Type': 'text/javascript' }, body: original };
  const denied = async response => {
    const result = await response;
    assert([403, 404].includes(result.status), 'Expected denial, got ' + result.status);
  };
  try {
    const shared = await sharedHost(host);
    const first = shared.sample();
    const second = shared.sample();
    await Promise.all([first.run('priority', false), second.run('priority', false), first.run('priority', true)]);
    assert.equal(callers.size, 3);
    assert(!callers.has('editor'));
    assert.equal(nouns.length, 0);
    for (const path of ['/act/issues', '/act/issues:priority/code', '/act/issues:priority']) {
      assert.equal((await engine.request(path, {}, 'visitor')).status, 200, path);
    }
    await denied(engine.request('/act/issues:priority/code', change, 'visitor'));
    const [{ tag }] = await first.describe();
    const save = source => shared.fork({ action: 'save', name: 'priority', source, tag });
    const a = await save(proposals[0].source);
    const b = await save(proposals[1].source);
    assert.equal(nouns.length, 2);
    assert.notEqual(nouns[0].who, nouns[1].who);
    const [{ path, who }, other] = nouns;
    const verb = path + ':priority';
    for (const route of [path, verb, verb + '/code']) {
      await denied(engine.request(route, {}, other.who));
      await denied(engine.request(route, {}, other.who.replace('editor', 'reader')));
    }
    // Strict binding can hide the object before checking the verb policy.
    const write = await engine.request(verb + '/code', change, other.who);
    if (write.status === 409) assert.equal((await write.json()).restact_code, 'object-binding');
    else await denied(write);
    await denied(engine.request(verb + '/code', change, who.replace('editor', 'reader')));
    assert.deepEqual(await a.app.run('priority', true), guidedResult(proposals[0].source));
    await a.close();
    assert.equal((await engine.request(verb, {}, who)).status, 404);
    assert.deepEqual(await b.app.run('priority', true), guidedResult(proposals[1].source));
    assert.deepEqual(await first.run('priority', false), guidedResult(original));
    await b.close();
    console.log('Public sample, independent callers, private objects and deletion passed');
  } finally { await engine.close(); }
}
