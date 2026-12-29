import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { report, startUsage } from './usage.mjs';

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'acorn-counts-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, 'usage.json');
  return { directory, file, rows: async () => JSON.parse(await readFile(file, 'utf8')) };
}

test('session start day owns the first save, including across midnight and a restart', async t => {
  const { directory, file, rows } = await fixture(t);
  let now = Date.parse('2026-12-31T23:59:59Z');
  const counts = await startUsage(directory, () => now);
  const project = counts.start();
  project.ran();
  now += 2000;
  project.saved(true);
  project.ran();
  project.saved(false);
  project.saved(false);
  project.shared();
  project.opened();
  project.failed();
  counts.start();
  await counts.close();
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.deepEqual(await readdir(directory), ['usage.json']);
  const days = await rows();
  assert.deepEqual(days['2026-12-31'], {
    sessions: 1, originalRuns: 1, firstSaves: 1, repeatSavers: 1, additionalSaves: 2,
    viewsCreated: 1, linksCreated: 1, linksUsed: 1, failedRuns: 1,
  });
  assert.equal(days['2027-01-01'].firstSaves, 0);
  assert.match(await report(directory, 1, now), /conversion +0.0%/);
  assert.match(await report(directory, 7, now), /conversion +50.0%/);
  const restarted = await startUsage(directory, () => now);
  restarted.start().saved(false);
  await restarted.close();
  assert.equal((await rows())['2027-01-01'].sessions, 2);
  assert.match(await report(directory, 7, now), /conversion +66.7%/);
});

test('reports exclude days outside the requested range and expire old rows even while idle', async t => {
  const { directory, rows } = await fixture(t);
  let now = Date.parse('2026-11-01T12:00Z');
  const counts = await startUsage(directory, () => now);
  counts.start();
  now += 29 * 86400000;
  counts.start().saved(false);
  await counts.close();
  assert.match(await report(directory, 30, now), /conversion +50.0%/);
  assert.match(await report(directory, 7, now), /conversion +100.0%/);
  for (const n of [0, 31, 1.5, NaN]) await assert.rejects(report(directory, n), /1 to 30/);
  now += 86400000;
  await (await startUsage(directory, () => now)).close();
  assert.deepEqual(Object.keys(await rows()), ['2026-11-30']);
  assert.match(await report(directory, 1, now), /conversion +n\/a/);
});

test('a malformed file disables collection without overwriting it or logging its contents', async t => {
  const { directory, file } = await fixture(t);
  const warn = t.mock.method(console, 'warn', () => {});
  for (const bad of ['not-json', '{"2026-10-20":{"sessions":1,"code":"sensitive-marker"}}', '[]']) {
    await writeFile(file, bad);
    assert.equal(await startUsage(directory), undefined);
    assert.equal(await readFile(file, 'utf8'), bad);
    await assert.rejects(report(directory));
  }
  assert.equal(warn.mock.callCount(), 3);
  assert(!JSON.stringify(warn.mock.calls.map(c => c.arguments)).includes('sensitive-marker'));
});

test('a failed snapshot retries on the next tick without losing counts or logging repeatedly', async t => {
  const { directory } = await fixture(t);
  const warn = t.mock.method(console, 'warn', () => {});
  const missing = join(directory, 'missing');
  const interval = t.mock.method(globalThis, 'setInterval');
  const counts = await startUsage(missing);
  const [tick, ms] = interval.mock.calls[0].arguments;
  assert.equal(ms, 60000);
  counts.start().saved(true);
  await tick();
  await tick();
  assert.equal(warn.mock.callCount(), 1);
  await mkdir(missing);
  await tick();
  assert.match(await report(missing), /conversion +100.0%/);
  counts.start();
  await counts.close();
  assert.match(await report(missing), /conversion +50.0%/);
});
