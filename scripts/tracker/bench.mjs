// One process per point. Include the HTTP clients, launcher, stores and all workers in one cgroup.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkTurnover } from './turnover.mjs';
import { serve } from './server.mjs';
import { guidedResult, modulePath, original, proposals } from '../../src/lib/issues.ts';

const [, , mode, size, phase = 'warm', activity = size] = process.argv;
const active = Number(activity);
const shared = mode === 'restactd';
const turnover = phase === 'turnover';
assert(['cold', 'warm'].includes(phase) || (shared && turnover));
const count = Number(size);
assert(Number.isInteger(count) && count > 0 && count <= (shared ? 128 : 32), 'Invalid project count');
assert(Number.isInteger(active) && active > 0 && active <= Math.min(count, 24));
const group = readFileSync('/proc/self/cgroup', 'utf8').match(/^0::(.+)$/m)?.[1];
assert(group, 'Use Linux with cgroup v2');
const read = file => readFileSync(join('/sys/fs/cgroup', group, file), 'utf8').trim();
const limits = { cpu: read('cpu.max'), bytes: read('memory.max'), swap: read('memory.swap.max') };
assert(!limits.cpu.startsWith('max') && limits.bytes !== 'max', 'Use a dedicated CPU- and memory-limited cgroup');
const mib = n => Math.round(Number(n) / 1024 ** 2 * 10) / 10;
const memory = {};
function sample(label) {
  memory[label] = { nodeRss: mib(process.memoryUsage.rss()), current: mib(read('memory.current')), peak: mib(read('memory.peak')),
    anon: mib(read('memory.stat').match(/^anon (\d+)/m)[1]), tasks: Number(read('pids.current')) };
  if (turnover && label.startsWith('reclaimed')) {
    // All requests have settled. Only the benchmark process and restactd should remain.
    const pids = read('cgroup.procs').split(/\s+/).filter(pid => Number(pid) !== process.pid);
    assert.equal(pids.length, 1);
    const status = readFileSync('/proc/' + pids[0] + '/status', 'utf8');
    memory[label].hostRss = mib(Number(status.match(/^VmRSS:\s+(\d+)/m)[1]) * 1024);
  }
}
const cpu = () => Number(read('cpu.stat').match(/^usage_usec (\d+)/m)[1]);
const times = {};
async function timed(label, call) {
  const start = performance.now();
  const result = await call();
  (times[label] ??= []).push(performance.now() - start);
  return result;
}
function summary(samples) {
  const sorted = samples.toSorted((a, b) => a - b);
  const p = fraction => +sorted[Math.ceil(sorted.length * fraction) - 1].toFixed(1);
  return { n: sorted.length, p50: p(.5), p95: p(.95), max: p(1) };
}

const cpuPressure = () => Number(readFileSync('/proc/pressure/cpu', 'utf8').match(/some avg10=([\d.]+)/)[1]);
const pressure = [cpuPressure()];
const scratch = await mkdtemp(join(tmpdir(), 'acorn-bench-'));
process.env.TMPDIR = scratch;
const idle = turnover ? 10_000 : undefined;
const server = await serve(mode, undefined, count, idle, { benchmark: true });
const priority = '/act/issues:priority';
const js = { 'content-type': 'text/javascript' };
function visitor() {
  let cookie, tag, reader;
  async function request(path, method = 'GET', body, headers, status = 200) {
    const res = await fetch(server.origin + path, {
      method, body, redirect: 'error', signal: AbortSignal.timeout(90000),
      headers: { origin: server.origin, ...(cookie && !headers?.authorization && { cookie }), ...headers },
    });
    const data = await res.json();
    assert.equal(res.status, status, method + ' ' + path + ' ' + (data.error || res.status));
    if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
    const view = data.views?.find(v => v.name === 'priority');
    if (view) tag = view.tag;
    return data;
  }
  const manage = (action, status) => request('/_issuetracker', 'POST',
    JSON.stringify({ action, name: 'priority' }), { 'content-type': 'application/json' }, status);
  const save = (source, status) => request(priority + '/code', 'PUT', source, { ...js, 'if-match': tag }, status);
  const check = async (source, shared = false) => {
    const headers = shared ? { authorization: 'Bearer ' + reader } : {};
    assert.deepEqual(await request(priority, 'GET', undefined, headers), guidedResult(source));
  };
  return {
    async start() {
      await manage('open');
      await check(original);
    },
    async share() {
      reader = (await manage('share')).views[0].link;
      assert(reader);
    },
    async add() {
      await request(modulePath('unanswered'), 'POST', proposals[2].source, { ...js, 'if-none-match': '*' });
      assert.deepEqual(await request('/act/issues:unanswered'), guidedResult(proposals[2].source));
    },
    async edit(source) {
      await save(source);
      await check(source);
    },
    setLoop: () => save('function invoke() { while (true) {} }'),
    async overrun() {
      await request(priority, 'GET', undefined, {}, 422);
    },
    async expired() {
      await manage('status', 410);
      await request(priority, 'GET', undefined, { authorization: 'Bearer ' + reader }, 410);
    },
    save, check, manage,
  };
}

const visitors = Array.from({ length: count }, visitor);
const all = task => Promise.all(visitors.slice(0, active).map(task));
async function batches(task) {
  for (let i = 0; i < count; i += active) await Promise.all(visitors.slice(i, i + active).map(task));
}
const balanced = proposals[0].source;
async function benchmark() {
  sample('baseline');
  if (phase === 'warm') {
    const first = visitor();
    await timed('cold', () => first.start());
    await first.manage('end');
    sample('primed');
  }
  const startCpu = cpu();
  await batches(v => timed('firstResult', () => v.start()));
  const openCpuMs = Math.round((cpu() - startCpu) / 1000);
  sample('open');
  if (shared) {
    await batches(v => timed('firstSave', () => v.edit(balanced)));
    await sleep(500);
    sample('idle');
    const extra = visitor();
    await extra.start();
    await extra.save(balanced, 503);
    await extra.manage('end');
  } else await visitor().manage('open', 503);
  const guided = await fetch(server.origin + '/issues/?guided=1');
  assert.equal(guided.status, 200);
  assert.match(await guided.text(), /id="implement"/);
  await all(v => v.share());
  const editCpu = cpu();
  await all(async (v, i) => {
    for (let j = 0; j < 6; j++) {
      const source = (i + j) % 2 ? original : balanced;
      await timed('saveToResult', () => v.edit(source));
      await timed('reader', () => v.check(source, true));
    }
  });
  const workCpuMs = Math.round((cpu() - editCpu) / 1000);
  await all(v => timed('addToResult', () => v.add()));
  sample('active');
  const before = performance.now();
  await all(async (v, i) => {
    for (let j = 0; j < 20; j++) await timed('get', () => v.check(i % 2 ? balanced : original));
  });
  const readsPerSecond = Math.round(active * 20000 / (performance.now() - before));
  sample('reads');
  await visitors[0].setLoop();
  await Promise.all([
    timed('overrun', () => visitors[0].overrun()),
    ...visitors.slice(1, active).map((v, i) => timed('neighbour', () => v.check(i % 2 ? original : balanced, true))),
  ]);
  await visitors[0].edit(original);
  sample('recovered');
  await batches(v => timed('end', () => v.manage('end')));
  await sleep(500);
  sample('ended');
  const left = await readdir(scratch);
  assert.equal(left.filter(name => name.startsWith('acorn-cache-')).length, mode === 'restact-js' ? 0 : 1);
  assert.equal(left.length, shared ? 2 : mode === 'restact-js' ? 0 : 1);
  const replacement = visitor();
  await timed('replacement', () => replacement.start());
  if (shared) await replacement.edit(balanced);
  await replacement.manage('end');
  return { openCpuMs, workCpuMs, readsPerSecond };
}

try {
  const result = turnover
    ? await checkTurnover({ visitor, count, active, idle, scratch, sample, timed })
    : await benchmark();
  await server.close();
  assert.deepEqual(await readdir(scratch), []);
  assert.equal(read('cgroup.procs'), String(process.pid), 'A runtime process survived shutdown');
  sample('closed');
  pressure.push(cpuPressure());
  assert.equal(Number(read('memory.events').match(/^oom (\d+)/m)[1]), 0);
  const ms = Object.fromEntries(Object.entries(times).map(([key, values]) => [key, summary(values)]));
  console.log(JSON.stringify({ mode, count, active, phase, limits, pressure, ms, ...result, memory }));
} catch (error) {
  await server.close();
  throw error;
} finally {
  await rm(scratch, { recursive: true, force: true });
}
