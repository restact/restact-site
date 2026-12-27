// Alternate idle and active editors on one host. Use only synthetic projects.
import assert from 'node:assert/strict';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { original, proposals } from '../../src/lib/issues.ts';

async function storeSize(dir) {
  const files = await readdir(dir, { recursive: true });
  const sizes = await Promise.all(files.map(file => stat(join(dir, file))));
  return Math.round(sizes.reduce((sum, item) => sum + item.blocks * 512, 0) / 1024);
}

export async function checkTurnover({ visitor, count, active, idle, scratch, sample, timed }) {
  assert(active < count && count <= 64, 'Use 2–64 projects with at least one idle editor');
  const waves = 12;
  const editors = Array.from({ length: active }, visitor);
  const changed = proposals[0].source;
  const storageKiB = [];
  const group = task => Promise.all(editors.map(task));
  async function batches(list, task) {
    for (let i = 0; i < list.length; i += active) await Promise.all(list.slice(i, i + active).map(task));
  }
  async function create(v) {
    await v.start();
    await timed('firstSave', () => v.edit(changed));
    await v.share();
  }

  await group(create);
  const host = (await readdir(scratch)).find(name => name.startsWith('restact-club-'));
  const store = join(scratch, host, 'data', 'store');
  const states = async () => (await readdir(join(store, 'state'))).length;
  // Independent check against the pinned filesystem store, including the public object.
  assert.equal(await states(), active + 1);
  for (let wave = 1; wave <= waves; wave++) {
    const leaving = Array.from({ length: count - active }, visitor);
    await batches(leaving, create);
    await group(v => v.manage('keep'));
    // Synchronize idle deadlines so that a whole group expires during ongoing edits.
    await batches(leaving, v => v.manage('keep'));
    assert.equal(await states(), count + 1);
    const waiting = visitor();
    await waiting.start();
    await waiting.save(changed, 503);
    sample('full' + wave);
    const start = Date.now();
    let round = 0;
    do {
      const rule = ++round % 2 ? original : changed;
      await group(async v => {
        await timed('saveToResult', () => v.edit(rule));
        await timed('reader', () => v.check(rule, true));
      });
      await sleep(1000);
    } while (Date.now() - start <= idle);
    await batches(leaving, v => v.expired());
    // Trigger admission between sweeps and prove that a new visitor gets a fresh copy.
    const replacement = visitor();
    await create(replacement);
    await replacement.manage('end');
    await group(v => v.manage('keep'));
    for (let n = 0; n < 50 && await states() > active + 1; n++) await sleep(100);
    assert.equal(await states(), active + 1);
    storageKiB.push(await storeSize(store));
    sample('reclaimed' + wave);
    console.error('Completed turnover wave', wave, 'of', waves);
  }
  await group(v => v.manage('end'));
  assert.equal(await states(), 1);
  await sleep(2000);
  sample('ended');
  return { waves, idle, storageKiB };
}
