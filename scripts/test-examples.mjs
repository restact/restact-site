// Optional integration checks. Reuse the same isolated server setup as the live demos.
import assert from 'node:assert/strict';
import { runtime } from './club/runtime.mjs';
import { examples, casesFor, callPath, uploadPath } from '../src/lib/examples.ts';

async function check(mode) {
  const server = await runtime(mode);
  const request = async (path, init) => {
    const response = await server.request(path, init);
    if (!response.ok) assert.fail(mode + ' ' + path + ' ' + response.status + ' ' + await response.text());
    return response;
  };
  try {
    for (const item of examples.flatMap(casesFor)) {
      const object = '/act/' + item.object;
      await request(object, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item.data),
      });
      await request(uploadPath(item), {
        method: 'POST', headers: { 'Content-Type': 'text/javascript' }, body: item.source,
      });
      const run = async () => (await request(callPath(item), { method: item.method })).json();
      assert.deepEqual(await run(), item.result);
      if (item.method === 'POST') {
        assert.equal((await (await request(object)).json()).stage, item.result.stage);
        assert.deepEqual(await run(), item.result);
      }
      console.log(mode, item.label, item.method, callPath(item), JSON.stringify(item.result));
    }
  } finally { await server.close(); }
}

for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['restactd', 'restact-js']) await check(mode);
