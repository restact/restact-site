// Optional fresh installs. Run against a trusted, already built restact-js checkout.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { setup } from '../src/tutorial/setup.ts';

const run = promisify(execFile);
const RESTACT_JS = resolve(process.env.RESTACT_JS || '../restact-js');
const base = 'http://127.0.0.1:8787';
const root = await mkdtemp(join(tmpdir(), 'restact-start-'));

async function check(framework) {
  console.log('Installing', framework);
  await run('sh', ['-ec', setup(framework)], { cwd: root, env: { ...process.env, RESTACT_JS } });
  const cwd = join(root, 'acorn-' + framework);
  for (const name of ['restact', framework, 'client', 'bot']) {
    await copyFile('src/tutorial/' + name + '.mjs', join(cwd, (name === framework ? 'server' : name) + '.mjs'));
  }
  const server = spawn(process.execPath, ['server.mjs'], { cwd, stdio: ['ignore', 'pipe', 'inherit'], timeout: 45000 });
  const stopped = once(server, 'exit');
  try {
    const lines = createInterface({ input: server.stdout });
    const { value } = await lines[Symbol.asyncIterator]().next();
    const TOKEN = value?.match(/^export TOKEN=(.+)$/)?.[1];
    assert(TOKEN, 'Expected an editor token from the server');
    const rows = async () => (await fetch(base + '/issues')).json();
    const original = await rows();
    const read = async path => {
      const response = await fetch(base + '/restact/act/issues' + path, {
        headers: { Authorization: 'Bearer ' + TOKEN }, redirect: 'error',
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    assert.deepEqual(await read(''), { items: original.map(({ id, votes, daysOpen }) => ({ id, votes, daysOpen })) });
    const client = async (...args) => (await run(process.execPath, ['client.mjs', '--app', ...args], {
      cwd, env: { ...process.env, TOKEN }, timeout: 15000,
    })).stdout.trim();
    const first = '/act/issues:priority [124,123]';
    const second = '/act/issues:priority [123,124]';
    const bot = async () => (await run(process.execPath, ['bot.mjs'], {
      cwd, env: { ...process.env, TOKEN }, timeout: 15000,
    })).stdout.trim();
    assert.equal(await client(), first);
    assert.equal(await bot(), '#124 · Add a dark theme');
    assert.equal(await client('--edit'), first + '\n' + second);
    assert.deepEqual(await read(':priority'), [123, 124]);
    assert.equal(await bot(), '#123 · Export fails on large projects');
    await assert.rejects(client('--edit'), /Source changed/);
    assert.deepEqual(await rows(), original);
    console.log(framework, 'passed');
  } finally {
    server.kill();
    await stopped;
  }
}

try {
  await check('express');
  await check('hono');
} finally {
  await rm(root, { recursive: true, force: true });
}
