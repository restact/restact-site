// Optional acceptance test. Supply Playwright Core and Chromium from the local test environment.
import assert from 'node:assert/strict';
import { serve } from './server.mjs';
import { skip, starter } from '../../src/lib/club.ts';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png' });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
};
const titles = async (page, text) => {
  await page.waitForFunction(expected => [...document.querySelectorAll('#games li:not([hidden]) strong')]
    .map(item => item.textContent).join(', ') === expected && !document.querySelector('#plus').disabled, text);
};

async function guided(origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const calls = [];
  page.on('request', req => { if (req.url().endsWith('/_club')) calls.push(req.url()); });
  try {
    await page.goto(origin + '/club/');
    assert.equal(await page.innerText('#club-mode'), 'Guided REST:ACT demo');
    await shot(page, 'phone');
    await page.click('#edit-rule');
    await page.waitForSelector('#suggest');
    assert(await page.locator('#source').evaluate(el => el.readOnly));
    await page.click('#suggest');
    assert.equal(await page.innerText('#save'), 'Apply in this tab');
    assert(!await page.isVisible('#source'));
    await page.click('#program summary');
    assert.equal(await page.inputValue('#source'), skip);
    await shot(page, 'phone-edit');
    await page.click('#save');
    await titles(page, 'Red Moon');
    await page.reload();
    await titles(page, 'Red Moon');
    await page.click('#add');
    await page.click('#save');
    await page.waitForSelector('#rules');
    await titles(page, 'Kites');
    await page.click('#fits');
    await titles(page, 'Red Moon');
    await page.click('#restore');
    await titles(page, 'Kites, Red Moon');
    await page.evaluate(() => localStorage.setItem('restact-theme', 'dark'));
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(origin + '/club/');
    await shot(page, 'narrow');
    await page.goto(origin + '/club/build/');
    await shot(page, 'tutorial');
    assert.deepEqual(calls, []);
    console.log('Guided demo passed');
  } finally { await page.close(); }
}

async function check(mode) {
  const server = await serve(mode);
  const editor = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const other = await browser.newContext();
  const page = await editor.newPage();
  const visitor = await other.newPage();
  page.setDefaultTimeout(15000);
  visitor.setDefaultTimeout(15000);
  const errors = [];
  for (const p of [page, visitor]) p.on('pageerror', e => errors.push(e.message));
  try {
    if (mode === 'restact-js') await guided(server.origin);
    await page.goto(server.url);
    await titles(page, 'Kites, Red Moon');
    assert.equal(await page.innerText('#club-mode'), 'Live REST:ACT demo');
    await shot(page, 'home');
    await page.click('#plus');
    await titles(page, 'Kites, Night Ferry');
    await page.click('#minus');
    await titles(page, 'Kites, Red Moon');
    assert.equal(await page.locator('#share, #reader').count(), 0);
    await shot(page, 'club');
    await visitor.goto(page.url());
    await titles(visitor, 'Kites, Red Moon');
    assert.equal(await visitor.innerText('#club-mode'), 'Guided REST:ACT demo');
    for (const action of ['share', 'revoke']) {
      const res = await editor.request.post(server.origin + '/_club', {
        headers: { Origin: server.origin }, data: { action, rule: 'fits', players: 4 },
      });
      assert.equal(res.status(), 403);
    }
    const denied = await visitor.evaluate(async () => (await fetch('/_club', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule: 'fits', action: 'save', source: 'function invoke(){}' }),
    })).status);
    assert.equal(denied, 403);
    for (const facet of ['code', 'policy']) {
      const read = await server.request('/act/shelf:fits/' + facet, {}, 'visitor');
      assert([403, 404].includes(read.status), 'visitor could access ' + facet);
    }
    const overwrite = await server.request('/act/shelf:fits/code', {
      method: 'PUT', headers: { 'Content-Type': 'text/javascript' }, body: starter,
    }, 'visitor');
    if (overwrite.status === 409) assert.equal((await overwrite.json()).restact_code, 'object-binding');
    else assert([403, 404].includes(overwrite.status), 'Expected denial, got ' + overwrite.status);
    assert.equal((await other.request.get(server.origin + '/act/shelf:fits/code')).status(), 404);
    const policy = async () => Promise.all(['meta', 'policy'].map(async facet =>
      (await server.request('/act/shelf:fits/' + facet)).json()));
    const before = await policy();
    const stale = await editor.newPage();
    await stale.goto(server.origin + '/club/#edit');
    await stale.waitForSelector('#suggest');
    await page.focus('#edit-rule');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#source');
    await page.fill('#source', 'function invoke(');
    await page.click('#save');
    await page.waitForSelector('#failure:not(:empty)');
    assert.equal(await page.inputValue('#source'), 'function invoke(');
    await page.click('#suggest');
    assert.equal(await page.innerText('#save'), 'Save change to server');
    await shot(page, 'edit');
    assert.equal(await page.inputValue('#source'), skip);
    await page.click('#save');
    await titles(page, 'Red Moon');
    assert.match(await page.innerText('#effect'), /suggests Red Moon/);
    await shot(page, 'saved');
    await stale.click('#save');
    await stale.waitForSelector('#compare');
    assert.equal(await stale.inputValue('#source'), starter);
    assert.equal(await stale.textContent('#current'), skip);
    await visitor.reload();
    await titles(visitor, 'Kites, Red Moon');
    const after = await policy();
    for (const prop of ['route', 'owner', 'grants', 'verb']) assert.deepEqual(before[0][prop], after[0][prop]);
    assert.deepEqual(before[1], after[1]);
    await page.click('#add');
    await page.click('#suggest');
    await page.click('#save');
    await page.waitForSelector('#rules');
    await titles(page, 'Kites');
    await page.click('#fits');
    await titles(page, 'Red Moon');
    await page.click('#record summary');
    await page.selectOption('#game', 'Red Moon');
    await page.click('#record-game');
    await titles(page, 'Kites');
    await page.click('#restore');
    await titles(page, 'Kites, Red Moon');
    assert.equal(await page.textContent('#last'), 'Red Moon');
    for (const id of ['invented', 'members-only']) {
      await page.click('#edit-rule');
      await page.fill('#source', 'function invoke(){return ["kites","' + id + '"]}');
      await page.click('#save');
      await page.waitForSelector('#after');
      await page.waitForSelector('#empty');
      assert.equal(await page.locator('#games li:visible').count(), 0);
    }
    await visitor.reload();
    await titles(visitor, 'Kites, Red Moon');
    await visitor.goto(server.origin + '/club/#preview=retired');
    await visitor.waitForSelector('#recover');
    assert.equal(visitor.url(), server.origin + '/club/');
    assert.deepEqual(errors, []);
    console.log(mode, 'passed', { conditional: server.app.conditional, privateUpload: server.app.privateUpload });
  } catch (error) {
    console.log(await page.locator('body').innerText(), errors);
    throw error;
  } finally {
    await editor.close();
    await other.close();
    await server.close();
  }
}
try {
  for (const mode of (process.argv.length > 2 ? process.argv.slice(2) : ['restactd', 'restact-js'])) await check(mode);
} finally { await browser.close(); }
