import assert from 'node:assert/strict';
import { serve } from './server.mjs';
import { issues, proposals, guidedResult, modulePath, original } from '../../src/lib/issues.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const ranked = guidedResult(proposals[0].source);
const votes = issues.map(i => i.id);
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/tracker-' + name + '.png' });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
};
async function order(page, ids) {
  await page.waitForFunction(expected => document.querySelector('#ids')?.textContent === expected
    && !document.querySelector('#edit').disabled, '[' + ids.join(', ') + ']');
  assert.deepEqual(await page.locator('#list li:visible button').evaluateAll(rows => rows.map(r => Number(r.dataset.issue))), ids);
}
async function check(mode) {
  const server = await serve(mode);
  const editor = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const other = await browser.newContext();
  const page = await editor.newPage();
  const reader = await other.newPage();
  const errors = [];
  for (const p of [page, reader]) {
    p.setDefaultTimeout(16000);
    p.on('pageerror', e => { errors.push(e.message); console.log(e.message); });
  }
  // Check the same requests a visitor sees in the Network panel.
  const history = [];
  const reads = [];
  for (const [tab, requests] of [[page, history], [reader, reads]]) {
    tab.on('response', response => {
      if (response.request().resourceType() === 'fetch') requests.push(response);
    });
  }
  function expectTraffic(requests, ...expected) {
    assert.deepEqual(requests.splice(0).map(r => r.request().method() + ' ' + r.url().slice(server.origin.length)), expected);
  }
  const api = server.origin + '/act/issues:priority';
  try {
    await page.goto(server.origin);
    await shot(page, 'home');
    await page.click('a[href*="implement=122"]');
    await page.waitForSelector('#diff', { timeout: 60000 });
    await order(page, votes);
    assert.deepEqual(await history.at(-1).json(), votes);
    assert.equal(history.at(-1).headers()['x-acorn-runs'], '1');
    expectTraffic(history, 'POST /_issuetracker', 'GET /act/issues:priority');
    await shot(page, 'edit');
    await page.click('#enable');
    const href = await page.locator('#reader:visible').getAttribute('href');
    expectTraffic(history, 'POST /_issuetracker');
    await reader.goto(server.origin + href);
    await order(reader, votes);
    expectTraffic(reads, 'GET /act/issues:priority');
    assert.equal(await reader.isVisible('#edit'), false);
    assert.equal((await other.request.get(api)).status(), 410);
    assert.equal((await editor.request.get(api + '/code')).status(), 404);
    assert.equal((await editor.request.post(server.origin + '/_issuetracker', { data: { action: 'end', name: 'priority' } })).status(), 403);
    const stale = await editor.newPage();
    await stale.goto(server.origin + '/issues/?implement=122');
    await stale.waitForSelector('#diff');
    const output = await editor.newPage();
    await output.goto(api);
    const json = async () => JSON.parse(await output.locator('body').innerText());
    assert.deepEqual(await json(), votes);
    await page.focus('#save');
    await page.keyboard.press('Enter');
    await order(page, ranked);
    assert.equal(history[0].request().postData(), proposals[0].source);
    assert.equal(history[0].request().headers()['content-type'], 'text/javascript');
    assert.deepEqual(await history[1].json(), ranked);
    expectTraffic(history, 'PUT /act/issues:priority/code', 'GET /act/issues:priority');
    assert.equal(await page.getAttribute('#example-link', 'href'), '/examples/#support');
    await shot(page, 'saved');
    await output.reload();
    assert.deepEqual(await json(), ranked);
    await reader.reload();
    await order(reader, ranked);
    expectTraffic(reads, 'GET /act/issues:priority');
    await shot(reader, 'reader');
    await stale.click('#save');
    await stale.waitForSelector('#conflict');
    await stale.close();
    await page.click('#restore');
    await order(page, votes);
    assert.equal(history[0].request().postData(), original);
    expectTraffic(history, 'PUT /act/issues:priority/code', 'GET /act/issues:priority');
    await page.click('[data-request="114"]');
    await page.click('#implement');
    await page.click('#save');
    await order(page, [114,116,110]);
    assert.equal(history[0].request().postData(), proposals[2].source);
    assert.deepEqual(await history[1].json(), [114,116,110]);
    expectTraffic(history, 'POST ' + modulePath('unanswered'), 'GET /act/issues:unanswered');
    await page.selectOption('#views', 'priority');
    await order(page, votes);
    await page.selectOption('#views', 'unanswered');
    await order(page, [114,116,110]);
    expectTraffic(history, 'GET /act/issues:priority', 'GET /act/issues:unanswered');
    await page.click('[data-request="119"]');
    await page.click('#implement');
    await page.click('#save');
    await order(page, [116,110]);
    assert.equal(await page.inputValue('#views'), 'firstIssues');
    assert.equal(await page.getAttribute('#example-link', 'href'), '/examples/#marketplace');
    await page.selectOption('#views', 'priority');
    await order(page, votes);
    await page.click('#edit');
    await page.fill('#source', 'function invoke(');
    await page.click('#save');
    await page.waitForSelector('#failure:not(:empty)');
    assert.equal(await page.inputValue('#source'), 'function invoke(');
    await page.fill('#source', 'function invoke(){return [119,114]}');
    await page.click('#save');
    await order(page, [119,114]);
    await reader.reload();
    await order(reader, [119,114]);
    await page.click('#edit');
    await page.fill('#source', 'function invoke(){return [999]}');
    await page.click('#save');
    await page.waitForSelector('#empty');
    await reader.reload();
    await reader.waitForSelector('#problem:not(:empty)');
    assert(!await reader.isVisible('#workspace'));
    await page.click('#restore');
    await order(page, [119,114]);
    await page.click('#revoke');
    await page.waitForSelector('#enable');
    await reader.reload();
    await reader.waitForSelector('#problem:not(:empty)');
    assert.match(await reader.textContent('#problem'), /revoked/);
    await reader.goto(server.origin + '/issues/');
    await reader.waitForSelector('#workspace', { timeout: 60000 });
    await order(reader, votes);
    const run = (action, name, extra = {}) => editor.request.post(server.origin + '/_issuetracker', {
      data: { action, name, ...extra }, headers: { Origin: server.origin },
    });
    const snapshot = await (await run('share', 'priority')).json();
    const { link } = snapshot.views.find(v => v.name === 'priority');
    assert(link);
    const auth = { Authorization: 'Bearer ' + link, Origin: server.origin };
    assert.equal((await run('save', 'priority')).status(), 403);
    assert.equal((await editor.request.put(api + '/code', { headers: auth, data: original })).status(), 403);
    assert.equal((await editor.request.get(server.origin + '/act/issues:firstIssues', { headers: auth })).status(), 410);
    assert.equal((await editor.request.post(server.origin + modulePath('extra') + '&exec=public', {
      headers: { Origin: server.origin, 'If-None-Match': '*', 'Content-Type': 'text/javascript' }, data: original,
    })).status(), 400);
    assert.equal((await run('end', 'priority')).status(), 200);
    assert.equal((await editor.request.get(api, { headers: auth })).status(), 410);
    assert.equal((await editor.request.get(api)).status(), 410);
    await order(reader, votes);
    console.log(mode, 'live tracker passed');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(server.origin);
    await shot(page, 'phone-home');
    history.length = 0;
    await page.goto(server.origin + '/issues/?guided=1&implement=122');
    await page.waitForSelector('#diff');
    assert(await page.locator('#source').evaluate(el => el.readOnly));
    await shot(page, 'phone');
    await page.click('#save');
    await order(page, ranked);
    await page.reload();
    await order(page, ranked);
    await page.evaluate(() => localStorage.setItem('restact-theme', 'dark'));
    await page.setViewportSize({ width: 320, height: 740 });
    await page.reload();
    await order(page, ranked);
    await shot(page, 'narrow');
    await page.click('[data-request="114"]');
    await page.click('#implement');
    await page.click('#save');
    await order(page, [114,116,110]);
    expectTraffic(history);
    await page.click('#details');
    await page.click('#example-link');
    await page.waitForURL(server.origin + '/examples/#community');
    await page.locator('#community summary').first().press('Enter');
    await page.waitForSelector('#community pre');
    await shot(page, 'example');
    await page.goto(server.origin + '/issues/build/');
    await shot(page, 'tutorial');
    assert.deepEqual(errors, []);
    console.log('Guided tracker passed');
  } catch (error) {
    console.log((await page.locator('main').innerText()).slice(0,1600), errors);
    throw error;
  } finally {
    await editor.close();
    await other.close();
    await server.close();
  }
}
try {
  for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['restactd', 'restact-js']) await check(mode);
} finally { await browser.close(); }
