// One launcher owns this file. Never pass a request, session, link or source to a counter.
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const labels = {
  sessions: 'Live sessions started',
  originalRuns: 'Original runs before first save',
  firstSaves: 'Sessions with a save',
  repeatSavers: 'Sessions with multiple saves',
  additionalSaves: 'Saves after the first',
  viewsCreated: 'New views created',
  linksCreated: 'Reader links created',
  linksUsed: 'Reader links used',
  failedRuns: 'Failed executions (422)',
};
const keys = Object.keys(labels);
const empty = () => Object.fromEntries(keys.map(key => [key, 0]));
const day = ms => new Date(ms).toISOString().slice(0, 10);
const firstDay = (ms, days) => day(ms - (days - 1) * 86400000);
const retention = 30;

async function readTotals(file) {
  const rows = JSON.parse(await readFile(file, 'utf8'));
  // Reject unexpected fields rather than propagating them into a report or future snapshot.
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) throw Error('Invalid usage file');
  for (const [date, row] of Object.entries(rows)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || day(Date.parse(date)) !== date ||
        !row || Object.keys(row).length !== keys.length ||
        !keys.every(key => Number.isSafeInteger(row[key]) && row[key] >= 0)) throw Error('Invalid usage file');
  }
  return rows;
}

export async function startUsage(directory, now = Date.now) {
  const file = join(directory, 'usage.json');
  const pending = file + '.next';
  let rows;
  try {
    await rm(pending, { force: true });
    rows = await readTotals(file);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Acorn usage disabled. Check the private counter file.');
      return;
    }
    rows = {};
  }

  // Snapshots never block an HTTP request. Retry failed writes without accumulating a queue.
  let previous, writing, warned = false;
  async function snapshot() {
    const since = firstDay(now(), retention);
    for (const date of Object.keys(rows)) if (date < since) delete rows[date];
    const text = JSON.stringify(rows) + '\n';
    if (text === previous) return;
    try {
      await writeFile(pending, text, { flag: 'wx', mode: 0o600 });
      await rename(pending, file);
      previous = text;
      warned = false;
    } catch {
      await rm(pending, { force: true }).catch(() => {});
      if (!warned) console.warn('Acorn usage snapshot failed. Retrying.');
      warned = true;
    }
  }
  function flush() {
    return writing ??= snapshot().finally(() => { writing = undefined; });
  }
  const timer = setInterval(flush, 60000);
  timer.unref();
  flush();
  return {
    // Attribute the whole project to its start day, even across midnight.
    start() {
      const row = rows[day(now())] ??= empty();
      row.sessions++;
      let saves = 0;
      return {
        saved(created) {
          if (++saves === 1) row.firstSaves++;
          else {
            if (saves === 2) row.repeatSavers++;
            row.additionalSaves++;
          }
          if (created) row.viewsCreated++;
        },
        ran() { if (!saves) row.originalRuns++; },
        failed() { row.failedRuns++; },
        shared() { row.linksCreated++; },
        opened() { row.linksUsed++; },
      };
    },
    async close() {
      clearInterval(timer);
      await writing;
      await flush();
    },
  };
}

export async function report(directory, days = 7, now = Date.now()) {
  if (!Number.isInteger(days) || days < 1 || days > retention) throw Error('Choose 1 to 30 days');
  const rows = await readTotals(join(directory, 'usage.json'));
  const totals = empty();
  const since = firstDay(now, days);
  for (const [date, row] of Object.entries(rows)) {
    if (date < since || date > day(now)) continue;
    for (const key of keys) totals[key] += row[key];
  }
  const rate = totals.sessions ? (100 * totals.firstSaves / totals.sessions).toFixed(1) + '%' : 'n/a';
  return [
    'Acorn · sessions started ' + since + ' through ' + day(now) + ' UTC (today partial)',
    ...keys.map(key => labels[key].padEnd(36) + totals[key]),
    'First-save conversion'.padEnd(36) + rate,
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const days = process.argv.length === 3 ? Number(process.argv[2]) : 7;
    if (process.argv.length > 3 || !Number.isInteger(days) || days < 1 || days > retention) {
      throw Error('Usage: node ops/acorn/usage.mjs [1-30]');
    }
    console.log(await report('/var/lib/restact-acorn-usage', days));
  } catch (error) {
    console.error(error.message.startsWith('Usage:') ? error.message : 'Cannot read Acorn counts. Check the file and permissions.');
    process.exitCode = 1;
  }
}
