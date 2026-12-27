// Run after PUBLIC_ACORN_LIVE=1 pnpm build. All traffic stays in this browser fixture.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { proposals } from '../../src/lib/issues.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const site = 'https://restact.org';
const live = 'https://demo.restact.org';
const html = await readFile('dist/issues/index.html', 'utf8');
assert.match(html, /id="try-live"/, 'Build with PUBLIC_ACORN_LIVE=1 first.');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM, args: ['--host-resolver-rules=MAP * ~NOTFOUND'],
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
  context.setDefaultTimeout(6000);
  await context.addCookies([{ name: 'sentinel', value: 'private', url: live }]);
  const checks = [], visits = [], operations = [];
  let reply;
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (![site, live].includes(url.origin)) return route.abort();
    if (url.pathname.startsWith('/_astro/')) return route.fulfill({ path: 'dist' + url.pathname });
    if (url.href === live + '/_issuetracker/ready') {
      checks.push(await request.allHeaders());
      if (reply === 'offline') return route.abort();
      if (reply === 'slow') await sleep(3000);
      const headers = { 'Access-Control-Allow-Origin': site };
      if (reply === 'login') return route.fulfill({ status: 302, headers: { ...headers, Location: site + '/login' } });
      return route.fulfill({ status: reply === 'slow' ? 204 : reply, headers });
    }
    if (url.pathname === '/issues/') {
      if (url.origin === site) return route.fulfill({ contentType: 'text/html', body: html });
      visits.push(url.href);
      // Simulate the bookmark redirect. The one-time handoff must not loop.
      if (/^\?implement=(114|119|122)$/.test(url.search)) {
        // Playwright only intercepts the first request of an HTTP redirect chain.
        return route.fulfill({ contentType: 'text/html',
          body: '<script>location.replace(' + JSON.stringify(site + '/issues/' + url.search) + ')</script>' });
      }
      const body = html.replace('<head>', '<head><meta name="tracker-runtime" content="restactd">');
      return route.fulfill({ contentType: 'text/html', body });
    }
    if (url.pathname.startsWith('/act/') || url.pathname === '/_issuetracker') operations.push(request.method());
    return route.abort();
  });
  const page = await context.newPage();
  for (const [failure, id] of [['offline', 122], [503, 114], [502, 119], [200, 122], ['login', 122], ['slow', 122]]) {
    reply = failure;
    const count = checks.length;
    await page.goto(site + '/issues/?implement=' + id);
    await page.waitForSelector('#try-live:visible');
    await page.waitForSelector('#save:visible');
    assert.equal(checks.length, count + 1);
    assert.equal(new URL(page.url()).origin, site);
    assert.match(await page.innerText('#mode'), /unavailable/);
    assert.equal(await page.getAttribute('#try-live', 'href'), '/issues/?implement=' + id);
    assert.equal(await page.inputValue('#source'), proposals.find(p => p.id === id).source);
    assert.equal(await page.innerText('#save'), 'Apply in this tab');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (failure === 'slow') await sleep(750);
  }
  assert.deepEqual(visits, []);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/fallback.png' });
  await page.click('#save');
  await page.waitForSelector('#list > #row-123:first-child');
  assert.deepEqual(operations, []);
  reply = 204;
  const [retry] = await Promise.all([context.waitForEvent('page'), page.click('#try-live')]);
  await retry.waitForSelector('#demo-mode.live');
  assert.equal(retry.url(), live + '/issues/?implement=122');
  assert.deepEqual(visits.splice(0), [retry.url() + '&live=1']);
  await retry.close();
  const count = checks.length;
  await page.reload();
  await page.waitForSelector('#list > #row-123:first-child');
  await page.goto(site + '/issues/?implement=119&guided=1');
  await page.waitForSelector('#save');
  await page.goto(site + '/issues/?implement=122#preview=private');
  await page.waitForSelector('#closed-link');
  assert.equal(checks.length, count);

  await page.goto(live + '/issues/?implement=114');
  await page.waitForSelector('#demo-mode.live');
  assert.equal(page.url(), live + '/issues/?implement=114');
  assert.deepEqual(visits, [page.url(), page.url() + '&live=1']);
  assert.equal(checks.length, count + 1);
  assert.deepEqual(operations, []);
  for (const headers of checks) {
    assert.equal(headers.origin, site);
    assert.equal(headers.cookie, undefined);
    assert.equal(headers.referer, undefined);
  }
  console.log('Live handoff, guided fallback, preset result, timeout, privacy and retry links passed.');
} finally {
  await browser.close();
}
