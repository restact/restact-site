import { recovery } from './recovery.mjs';
import { checkPermissions } from './permissions.mjs';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { serve } from './server.mjs';
import { examples, casesFor, callPath, commands } from '../../src/lib/examples.ts';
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
async function inView(page, selector) {
  assert(await page.locator(selector).evaluate(element => {
    const box = element.getBoundingClientRect();
    return box.height > 0 && box.top >= 0 && box.bottom <= innerHeight;
  }), selector + ' should be visible without scrolling');
}
async function checkTheme(origin) {
  const page = await browser.newPage({ colorScheme: 'dark' });
  const saved = () => page.evaluate(() => localStorage.getItem('restact-theme'));
  const toggle = page.locator('[data-theme-toggle]:visible').first();
  async function expectTheme(theme) {
    await page.waitForSelector(`html[data-theme="${theme}"]`, { timeout: 4000 });
    const next = theme === 'dark' ? 'light' : 'dark';
    assert.equal(await toggle.getAttribute('aria-label'), `Switch to the ${next} theme`);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme);
  }
  try {
    await page.goto(origin);
    await expectTheme('dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectTheme('light');
    assert.equal(await saved(), null);
    await toggle.click();
    assert.equal(await saved(), 'dark');
    await page.goto(origin + '/docs/');
    await expectTheme('dark');
    await toggle.click();
    await expectTheme('light');
    assert.equal(await saved(), null);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectTheme('dark');
    await toggle.click();
    await page.goto(origin);
    await expectTheme('light');
    assert.equal(await saved(), 'light');
  } finally {
    await page.close();
  }
}

async function checkDemoHelp(page, mode) {
  const help = page.locator('#about-demo');
  const toggle = page.locator('#about-toggle');
  const live = mode === 'live';
  assert.equal(await page.innerText('#demo-mode'), live ? 'Live REST:ACT demo' : 'Guided REST:ACT demo');
  assert(await help.isHidden());
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await toggle.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  const answers = help.locator('dd:visible');
  assert.equal(await answers.count(), 4);
  assert.equal(await help.locator('dt').count(), 4);
  assert.match(await help.innerText(), live ? /20 minutes total/ : /Start over/);
  assert.doesNotMatch(await help.innerText(), live ? /preset results/ : /Download views/);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.keyboard.press('Escape');
  assert(await help.isHidden());
  assert(await toggle.evaluate(el => el === document.activeElement));
}
async function order(page, ids) {
  await page.waitForFunction(expected => document.querySelector('#ids')?.textContent === expected
    && !document.querySelector('#edit').disabled, '[' + ids.join(', ') + ']');
  assert.deepEqual(await page.locator('#list li:visible button').evaluateAll(rows => rows.map(r => Number(r.dataset.issue))), ids);
}
async function localView(page, name, source, ids) {
  const section = page.locator('#local-view');
  const toggle = section.locator('summary');
  assert(!await section.evaluate(details => details.open));
  await toggle.press('Enter');
  assert.deepEqual(JSON.parse(await page.innerText('#local-ids')), ids);
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#local-source')]);
  assert.equal(file.suggestedFilename(), name + '.js');
  assert.equal(await readFile(await file.path(), 'utf8'), source);
  const [setup, update] = await section.locator('pre').allTextContents();
  assert(setup.includes(modulePath(name)) && setup.includes('@' + name + '.js'));
  assert(!update.includes('/act/modules') && !update.includes('@' + name + '.js'));
  for (const commands of [setup, update]) {
    assert(commands.includes('@issues.json') && commands.includes('/act/issues:' + name + '"'));
    assert(!commands.includes(source));
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await toggle.press('Enter');
}
// Follow the same public link twice in one browser. Only the first visit should write.
async function revisit(origin, guided) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const edits = [];
  page.on('request', r => {
    if (r.url().startsWith(origin + '/act/') && r.method() !== 'GET') edits.push(r.method());
  });
  const visit = id => page.goto(origin + '/issues/?implement=' + id + (guided ? '&guided=1' : ''));
  try {
    await visit(122);
    await page.click('#save');
    await order(page, ranked);
    await localView(page, 'priority', proposals[0].source, ranked);
    assert.deepEqual(edits.splice(0), guided ? [] : ['PUT']);
    await visit(122);
    await page.waitForSelector('#result');
    assert.match(await page.innerText('#title'), /#122 is already/);
    assert(!await page.isVisible('#operation'));
    assert(!await page.isVisible('#prior'));
    if (!guided) {
      await page.click('#edit');
      assert(await page.isDisabled('#save'));
      await page.click('#cancel');
    }
    assert.deepEqual(edits, []);
    await page.click('#restore');
    await order(page, votes);

    await visit(119);
    await page.click('#save');
    await order(page, [116,110]);
    assert.deepEqual(edits.splice(0), guided ? [] : ['PUT', 'POST']);
    await visit(119);
    await page.waitForSelector('#result');
    assert.match(await page.innerText('#result-summary'), /Fix the keyboard shortcut list/);
    assert.equal(await page.inputValue('#views'), 'firstIssues');
    assert.match(await page.innerText('#title'), /#119 is already/);
    assert.deepEqual(edits, []);

    if (!guided) {
      await page.click('#edit');
      await page.fill('#source', 'function invoke(){return [110]}');
      await page.click('#save');
      await order(page, [110]);
      await visit(119);
      await page.waitForSelector('#naming');
      assert.equal(await page.inputValue('#name'), 'firstIssues2');
      await page.click('#save');
      await order(page, [116,110]);
      await visit(119);
      await page.waitForSelector('#result');
      assert.equal(await page.inputValue('#views'), 'firstIssues2');
      await localView(page, 'firstIssues2', proposals[1].source, [116,110]);
      assert.deepEqual(edits, ['PUT', 'POST']);
      await page.selectOption('#views', 'firstIssues');
      await order(page, [110]);
      await localView(page, 'firstIssues', 'function invoke(){return [110]}', [110]);
    }
    await page.click('[data-request="122"]');
    await page.click('#implement');
    await page.waitForSelector('#diff');
    assert.equal(await page.inputValue('#views'), 'priority');
  } finally { await page.close(); }
}

async function check(mode) {
  const server = await serve(mode);
  const editor = await browser.newContext({ viewport: { width: 1366, height: 768 } });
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
    await checkTheme(server.origin);
    await page.goto(server.origin);
    await shot(page, 'home');
    assert.match(await page.innerText('.hero'), /open HTTP protocol/);
    assert.doesNotMatch(await page.innerText('main'), /Acorn/);
    assert.equal(await page.innerText('.hero a[href="#sample"]'), 'Try a live sample app ↓');
    await page.click('.hero a[href="/start/#server"]');
    await inView(page, '#server > li:first-child h2');
    await page.goto(server.origin);
    await page.click('.hero a[href="#verbs"]');
    await inView(page, '#verbs');
    assert.deepEqual(await page.locator('.requests code').allInnerTexts(), [
      'GET /act/pantry:needed', 'GET /act/pantry:needed/code',
      'PUT /act/pantry:needed/code', 'GET /act/pantry:needed',
    ]);
    assert.equal(await page.innerText('#sample .btn'), 'Try a live sample app →');
    assert.equal(await page.innerText('#sample .demo'), 'Live REST:ACT demo');
    assert.match(await page.innerText('#sample .step'), /Save change to server/);
    assert.equal(await page.getAttribute('#site-nav a[href^="/issues/"]', 'href'), '/issues/?implement=122');
    const another = await editor.newPage();
    await another.goto(server.origin + await page.getAttribute('#sample a[href$="implement=114"]', 'href'));
    await another.waitForSelector('#name');
    assert(await another.isChecked('#create'));
    assert.equal(await another.inputValue('#name'), 'unanswered');
    await another.close();
    assert.equal((await editor.cookies()).length, 0);
    await page.click('#sample a[href="/issues/?implement=122"]');
    await page.waitForSelector('#diff', { timeout: 60000 });
    await order(page, votes);
    expectTraffic(history);
    await shot(page, 'sample');
    assert.equal(await page.getAttribute('#site-nav a[aria-current]', 'href'), '/issues/?implement=122');
    await inView(page, '#save');
    assert.equal(await page.innerText('#save'), 'Save change to server');
    await checkDemoHelp(page, 'live');
    assert(!await page.isVisible('#destination'));
    assert(!await page.isVisible('#next'));
    assert(!await page.isVisible('#sample'));
    assert(!await page.isVisible('#network'));
    assert(!await page.isVisible('#enable'));
    assert(await page.isVisible('#prediction'));
    await page.click('#program > summary');
    assert(await page.isVisible('#sample'));
    await page.click('#program > summary');
    await page.click('#options');
    assert(await page.isChecked('#update'));
    await page.check('#create');
    assert(await page.isVisible('#name'));
    await page.fill('#name', 'New view');
    assert(!await page.locator('#editor').evaluate(form => form.checkValidity()));
    assert(!await page.isVisible('#share'));
    await page.locator('#wire summary').press('Enter');
    assert.match(await page.innerText('#network'), /POST/);
    await page.check('#update');
    assert(await page.locator('#editor').evaluate(form => form.checkValidity()));
    await page.check('#create');
    assert.equal(await page.inputValue('#name'), 'New view');
    assert(!await page.locator('#editor').evaluate(form => form.checkValidity()));
    await page.check('#update');
    await page.click('#options');
    assert.match(await page.innerText('#network'), /PUT/);
    assert.equal((await page.innerText('#workspace')).match(/Developer Tools/g)?.length, 1);
    expectTraffic(history);
    await page.click('#run');
    await page.waitForSelector('#json', { timeout: 60000 });
    await order(page, votes);
    assert.deepEqual(await history.at(-1).json(), votes);
    assert.equal(history.at(-1).headers()['x-acorn-runs'], '1');
    expectTraffic(history, 'POST /_issuetracker', 'GET /act/issues:priority');
    await shot(page, 'edit');
    await page.click('#share summary');
    await page.click('#enable');
    const href = await page.locator('#reader:visible').getAttribute('href');
    assert.match(await page.innerText('#audience'), /Readers of/);
    expectTraffic(history, 'POST /_issuetracker');
    await reader.goto(server.origin + href);
    await order(reader, votes);
    expectTraffic(reads, 'GET /act/issues:priority');
    assert.equal(await reader.isVisible('#edit'), false);
    assert(await reader.isHidden('#local-view'));
    assert(!await reader.isVisible('#about-demo'));
    assert(!await reader.isVisible('#about-toggle'));
    assert.match(await reader.innerText('#title'), /matches/);
    assert.equal(await reader.inputValue('#source'), '');
    await reader.click('[data-issue="124"]');
    await reader.click('#to-preview');
    await reader.waitForSelector('#preview');
    expectTraffic(reads);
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
    assert.equal(await page.innerText('#title'), 'The export bug is now first');
    assert.deepEqual(await page.locator('#scores strong').allTextContents(), ['132 points', '90 points']);
    assert(!await page.isVisible('#receipt'));
    await shot(page, 'saved');
    await inView(page, '#output');
    await inView(page, '#bot');
    // The public exercise is safe to pass on even when the editor has created a reader link.
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: text => { window.copiedDemo = text; } },
    }));
    await page.click('#copy-demo');
    assert.equal(await page.evaluate(() => window.copiedDemo), server.origin + '/issues/?implement=122');
    expectTraffic(history);
    await page.evaluate(() => { delete navigator.clipboard; });
    assert(await page.isVisible('#proof'));
    assert(await page.isVisible('#next'));
    assert(await page.isVisible('#next a[href="/issues/build/"]'));
    await page.click('#wire summary');
    assert(await page.isVisible('#receipt'));
    assert.equal(await page.innerText('#change'), 'GET /act/issues:priority');
    assert.deepEqual(JSON.parse(await page.innerText('#prior-ids')), votes);
    assert.deepEqual(JSON.parse(await page.innerText('#result-ids')), ranked);
    await page.click('#wire summary');
    const [bot] = await Promise.all([editor.waitForEvent('page'), page.click('#bot')]);
    const message = async title => {
      await bot.waitForFunction(expected => document.querySelector('#bot-headline')?.innerText === expected, title);
      assert.equal(await bot.innerText('#bot-state'), 'Live REST:ACT demo');
      assert(!await bot.isVisible('#bot-path'));
      await bot.locator('#triage summary').press('Enter');
      assert.equal(await bot.innerText('#bot-path'), '/act/issues:priority');
      await bot.locator('#triage summary').press('Enter');
    };
    await message('#123 · Export fails on large projects');
    assert.equal(bot.url(), server.origin + '/start/app/?view=priority#triage');
    assert.equal(await bot.evaluate(() => document.referrer), '');
    await shot(bot, 'triage');
    await bot.setViewportSize({ width: 390, height: 844 });
    await bot.locator('#triage').evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await inView(bot, '#bot-run');
    await shot(bot, 'triage-mobile');
    const rerun = async () => {
      const [res] = await Promise.all([bot.waitForResponse(r => r.url() === api), bot.click('#bot-run')]);
      assert.equal(res.request().method(), 'GET');
      return res;
    };
    await output.reload();
    assert.deepEqual(await json(), ranked);
    await reader.click('#refresh');
    await order(reader, ranked);
    expectTraffic(reads, 'GET /act/issues:priority');
    assert.match(await reader.innerText('#title'), /#123 comes first/);
    assert.match(await reader.innerText('#compared'), /from #124 to #123/);
    await reader.click('#comparison summary');
    assert.equal(await reader.innerText('#shared-ids'), '[' + ranked.join(', ') + ']');
    await reader.click('#comparison summary');
    await shot(reader, 'reader');
    await reader.click('#refresh');
    await reader.waitForFunction(() => document.querySelector('#compared').textContent.includes('same IDs'));
    expectTraffic(reads, 'GET /act/issues:priority');
    await reader.setViewportSize({ width: 360, height: 790 });
    await shot(reader, 'phone-reader');
    const [demo] = await Promise.all([other.waitForEvent('page'), reader.click('#reader-next a')]);
    await demo.waitForSelector('#diff');
    assert.equal(demo.url(), server.origin + '/issues/?implement=122');
    assert.equal(await demo.evaluate(() => document.referrer), '');
    await demo.close();
    await stale.click('#save');
    await stale.waitForSelector('#conflict');
    await stale.close();
    await page.click('#restore');
    await order(page, votes);
    assert.equal(history[0].request().postData(), original);
    expectTraffic(history, 'PUT /act/issues:priority/code', 'GET /act/issues:priority');
    assert.deepEqual(await (await rerun()).json(), votes);
    await message('#124 · Add a dark theme');
    assert.match(await bot.innerText('#bot-previous'), /Previously #123/);
    await page.click('[data-request="114"]');
    await page.click('#implement');
    await page.click('#save');
    await order(page, [114,116,110]);
    assert(!await page.isVisible('#scores'));
    await page.click('#wire summary');
    assert(!await page.isVisible('#prior'));
    assert.equal(await page.innerText('#change'), 'GET /act/issues:unanswered');
    await page.click('#wire summary');
    assert.equal(await page.getAttribute('#bot', 'href'), '/start/app/?view=unanswered#triage');
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
    await page.click('#copy-demo');
    await page.waitForSelector('#exercise');
    assert.equal(await page.inputValue('#exercise'), server.origin + '/issues/?implement=114');
    await page.evaluate(() => { delete navigator.clipboard; });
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
    for (const id of ['json', 'output', 'mobile-output']) {
      assert.equal(await page.getAttribute('#' + id, 'href'), '/act/issues:firstIssues');
    }
    for (const id of ['bot', 'mobile-bot']) {
      assert.equal(await page.getAttribute('#' + id, 'href'), '/start/app/?view=firstIssues#triage');
    }
    assert.equal(await page.getAttribute('#example-link', 'href'), '/examples/#marketplace');
    await page.selectOption('#views', 'priority');
    await order(page, votes);
    await page.click('#edit');
    await page.fill('#source', 'function invoke(');
    assert(!await page.isVisible('#prediction'));
    await page.click('#save');
    await page.waitForSelector('#failure:not(:empty)');
    assert.equal(await page.inputValue('#source'), 'function invoke(');
    await page.fill('#source', 'function invoke(){return [119,114]}');
    await page.click('#save');
    await order(page, [119,114]);
    await reader.reload();
    await order(reader, [119,114]);
    assert.match(await reader.innerText('#title'), /2 of 7/);
    await page.click('#edit');
    await page.fill('#source', 'function invoke(){return []}');
    await page.click('#save');
    await order(page, []);
    await reader.click('#refresh');
    await order(reader, []);
    assert.deepEqual(await (await rerun()).json(), []);
    await message('No issues matched today.');
    assert.match(await reader.innerText('#title'), /No issues/);
    await page.click('#restore');
    await order(page, [119,114]);
    await page.click('#edit');
    await page.fill('#source', 'function invoke(){return [999]}');
    await page.click('#save');
    await page.waitForSelector('#empty');
    assert(await page.isHidden('#local-view'));
    assert.equal((await rerun()).status(), 422);
    await bot.waitForFunction(() => document.querySelector('#bot-state').textContent === 'No result');
    assert.equal(await bot.textContent('#bot-ids'), '');
    assert.equal(await bot.innerText('#bot-previous'), '');
    assert(!await page.isVisible('#output'));
    assert(!await page.isVisible('#bot'));
    assert(!await page.isVisible('#prior'));
    await reader.click('#refresh');
    await reader.waitForSelector('#closed-link');
    assert(!await reader.isVisible('#workspace'));
    assert.equal(await reader.getAttribute('#closed-link a', 'href'), '/issues/?implement=122');
    assert(await reader.evaluate(() => document.activeElement.id === 'closed-link'
      && document.getElementById('problem').getBoundingClientRect().top > 60));
    assert.match(await reader.innerText('#problem'), /valid issue list/);
    await shot(reader, 'unavailable');
    await page.click('#restore');
    await order(page, [119,114]);
    await reader.reload();
    await order(reader, [119,114]);
    if (!await page.isVisible('#revoke')) await page.click('#share summary');
    await page.click('#revoke');
    await page.waitForSelector('#enable');
    await reader.click('#refresh');
    await reader.waitForSelector('#closed-link');
    assert(!await reader.isVisible('#workspace'));
    assert.match(await reader.textContent('#problem'), /revoked/);
    await reader.goto(server.origin + '/issues/');
    await reader.waitForSelector('#implement');
    assert.match(await reader.innerText('#hint'), /most votes first/);
    await reader.click('#implement');
    await reader.waitForSelector('#diff');
    await reader.click('#cancel');
    await reader.click('#wire summary');
    await reader.click('#run');
    await reader.waitForSelector('#json', { timeout: 60000 });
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
    assert.equal((await rerun()).status(), 410);
    await bot.waitForSelector('#bot-demo');
    assert.equal(await bot.textContent('#bot-ids'), '');
    assert.equal(await bot.innerText('#bot-state'), 'Unavailable');
    await bot.close();
    assert.equal((await editor.request.get(api, { headers: auth })).status(), 410);
    assert.equal((await editor.request.get(api)).status(), 410);
    await order(reader, votes);
    console.log(mode, 'live tracker passed');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(server.origin);
    await shot(page, 'phone-home');
    await inView(page, '.hero a[href="#sample"]');
    await page.click('.hero a[href="#sample"]');
    await shot(page, 'phone-sample');
    await inView(page, '.sample div:last-child');
    await inView(page, '#sample a[href="/issues/?implement=122"]');
    history.length = 0;
    await page.click('#sample a[href="/issues/?implement=122"]');
    await page.waitForSelector('#diff');
    await shot(page, 'phone-edit');
    await inView(page, '#save');
    // Observe each stage while its real request is still in flight, even on a fast host.
    const stages = [];
    const saveTop = await page.locator('#save-actions').evaluate(el => el.getBoundingClientRect().top);
    const path = /\/(?:_issuetracker|act\/issues:priority(?:\/code)?)$/;
    const observe = async route => {
      stages.push(await page.locator('#save-progress').evaluate(status => {
        const bounds = status.getBoundingClientRect();
        return { text: status.innerText, top: status.parentElement.getBoundingClientRect().top,
          visible: bounds.top >= 0 && bounds.bottom <= innerHeight && bounds.height > 0,
          locked: document.querySelector('#save').disabled };
      }));
      await route.continue();
    };
    await page.route(path, observe);
    await page.click('#save');
    await order(page, ranked);
    await page.unroute(path, observe);
    assert.deepEqual(stages.map(stage => stage.text),
      ['Opening your project…', 'Opening your project…', 'Saving JavaScript…', 'Saved. Running on the server…']);
    for (const stage of stages) {
      assert(stage.visible && stage.locked, stage.text);
      assert.equal(stage.top, saveTop, 'the action row should stay in place during the save');
    }
    assert.equal(await page.textContent('#save-progress'), '');
    expectTraffic(history, 'POST /_issuetracker', 'GET /act/issues:priority',
      'PUT /act/issues:priority/code', 'GET /act/issues:priority');
    await shot(page, 'phone-saved');
    await inView(page, '#mobile-output');
    await inView(page, '#mobile-bot');
    assert.equal(await page.getAttribute('#mobile-bot', 'href'), '/start/app/?view=priority#triage');
    const [raw] = await Promise.all([page.waitForEvent('popup'), page.click('#mobile-output')]);
    assert.equal(raw.url(), api);
    assert.deepEqual(JSON.parse(await raw.innerText('body')), ranked);
    await page.click('#details');
    await page.click('#restore');
    await order(page, votes);
    await raw.reload();
    assert.deepEqual(JSON.parse(await raw.innerText('body')), votes);
    await raw.close();
    expectTraffic(history, 'PUT /act/issues:priority/code', 'GET /act/issues:priority');
    assert.equal((await run('end', 'priority')).status(), 200);
    // The static homepage has no runtime marker and should offer the matching guided step.
    await page.route(server.origin + '/', route => route.fulfill({ path: 'dist/index.html' }), { times: 1 });
    await page.goto(server.origin + '/');
    assert.equal(await page.innerText('.hero a[href="#sample"]'), 'Try a guided sample app ↓');
    assert.equal(await page.innerText('#sample .demo'), 'Guided REST:ACT demo');
    assert.equal(await page.innerText('#sample .btn'), 'Try the guided sample app →');
    assert.match(await page.innerText('#sample .step'), /Apply in this tab/);
    await page.goto(server.origin + '/issues/?guided=1&implement=122');
    await page.waitForSelector('#diff');
    assert(await page.locator('#source').evaluate(el => el.readOnly));
    await shot(page, 'phone');
    await page.click('#save');
    await order(page, ranked);
    assert(!await page.isVisible('#mobile-output'));
    assert(!await page.isVisible('#operation'));
    assert(!await page.isVisible('#wire'));
    assert(!await page.isVisible('#proof'));
    assert(!await page.isVisible('#share'));
    assert(await page.isVisible('#scores'));
    assert.equal(await page.innerText('#kind'), 'Applied in this tab');
    assert(!await page.isVisible('#mobile-bot'));
    assert(!await page.isVisible('#bot'));
    assert.equal(await page.getAttribute('#app-guide', 'href'), '/start/app/');
    await page.reload();
    await order(page, ranked);
    await page.evaluate(() => localStorage.setItem('restact-theme', 'dark'));
    await page.setViewportSize({ width: 320, height: 740 });
    await page.reload();
    await order(page, ranked);
    await shot(page, 'narrow');
    await checkDemoHelp(page, 'guided');
    await page.click('[data-request="114"]');
    await page.click('#implement');
    await page.click('#save');
    await order(page, [114,116,110]);
    await localView(page, 'unanswered', proposals[2].source, [114,116,110]);
    expectTraffic(history);
    await page.click('#details');
    await page.click('#example-link');
    await page.waitForURL(server.origin + '/examples/#community');
    for (const example of examples) {
      const article = page.locator('#' + example.id);
      const choices = casesFor(example);
      assert.equal(await article.locator('.adapt a').getAttribute('href'), example.adapt.href);
      const tab = article.getByRole('tab', { selected: true });
      for (const choice of choices) {
        assert.equal(await tab.innerText(), choice.label);
        const panel = article.getByRole('tabpanel');
        assert.equal(await panel.locator('h4').innerText(), choice.headline);
        assert(!await panel.locator('.wire code').first().isVisible());
        await panel.locator('.wire summary').press('Enter');
        const wire = await panel.locator('.wire').innerText();
        assert(wire.includes(choice.method + ' ' + callPath(choice)));
        assert(wire.includes(JSON.stringify(choice.result)));
        await panel.getByText('See the sample data and JavaScript', { exact: true }).press('Enter');
        const blocks = panel.locator('pre code');
        assert.deepEqual(JSON.parse(await blocks.nth(0).textContent()), choice.data);
        assert.equal(await blocks.nth(1).textContent(), choice.source);
        await panel.locator('summary').last().press('Enter');
        assert.equal(await blocks.nth(2).textContent(), commands(choice));
        if (example.id === 'community') await shot(page, 'example');
        await tab.press('ArrowRight');
      }
      assert.equal(await tab.innerText(), choices[0].label);
    }
    expectTraffic(history);
    await page.goto(server.origin + '/start/app/');
    assert.equal(await page.innerText('#bot-state'), 'Sample output');
    assert(!await page.isVisible('#bot-run'));
    expectTraffic(history);
    await shot(page, 'triage-sample');
    await page.goto(server.origin + '/issues/build/');
    await shot(page, 'tutorial');
    for (const [name, body] of Object.entries({
      'issues.json': JSON.stringify({ items: issues }, null, 2),
      'priority.js': original, 'balanced.js': proposals[0].source, 'first.js': proposals[1].source,
    })) {
      const [file] = await Promise.all([
        page.waitForEvent('download'), page.click('a[download][href="/issues/files/' + name + '"]'),
      ]);
      assert.equal(file.suggestedFilename(), name);
      assert.equal(await readFile(await file.path(), 'utf8'), body);
    }
    assert.deepEqual(errors, []);
    console.log('Guided tracker passed');
    await revisit(server.origin, true);
    await revisit(server.origin, false);
    console.log(mode, 'return visits, original restore and custom names passed');
  } catch (error) {
    console.log((await page.locator('body').innerText()).slice(0,1600), errors);
    throw error;
  } finally {
    await editor.close();
    await other.close();
    await server.close();
  }
}
async function lifecycle(mode) {
  const server = await serve(mode, 120_000, 1, 10_000);
  const first = await browser.newContext();
  const second = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await first.newPage();
  const other = await second.newPage();
  const url = server.origin + '/issues/';
  const status = () => first.request.post(server.origin + '/_issuetracker', {
    data: { action: 'status', name: 'priority' }, headers: { Origin: server.origin },
  });
  const draft = 'function invoke(){return [110,124]}';
  try {
    await other.goto(url);
    await other.click('#edit');
    await other.fill('#source', draft);
    assert.equal((await second.cookies()).length, 0);
    await shot(other, 'draft');
    await page.goto(url + '?implement=122');
    await page.click('#share summary');
    await page.click('#enable');
    const href = await page.locator('#reader:visible').getAttribute('href', { timeout: 60000 });
    const reader = await second.newPage();
    await reader.goto(server.origin + href);
    await order(reader, votes);
    await page.click('#save');
    await order(page, ranked);
    await reader.reload();
    await order(reader, ranked);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
    assert.deepEqual(JSON.parse(await readFile(await download.path(), 'utf8')), [{ name: 'priority', source: proposals[0].source }]);
    await page.click('#edit');
    // The first keystroke renews the project too. Wait for that request before testing the button.
    const renewal = () => page.waitForResponse(r => r.request().postData()?.includes('"keep"'));
    const [typed] = await Promise.all([renewal(), page.fill('#source', draft)]);
    assert(typed.ok());
    await page.waitForSelector('#keep');
    const { expires } = await (await status()).json();
    const [kept] = await Promise.all([renewal(), page.click('#keep')]);
    const extended = await kept.json();
    assert(extended.expires > expires && extended.expires <= extended.limit);
    await other.click('#save');
    await other.waitForSelector('#try-guided');
    assert.equal(await other.inputValue('#source'), draft);
    assert.equal(await other.getAttribute('#try-guided', 'target'), '_blank');
    if (mode === 'restactd') {
      // Even at the private object limit a fresh visitor can run the shared original.
      await other.click('#wire summary');
      assert(await other.isVisible('#json'));
      await order(other, votes);
    }
    await reader.reload();
    await order(reader, ranked);
    assert.equal((await (await status()).json()).expires, extended.expires);
    await page.waitForSelector('#dismiss');
    assert.match(await page.innerText('#notice'), /draft/);
    assert.equal(await page.inputValue('#source'), draft);
    assert.equal((await status()).status(), 410);
    await reader.reload();
    await reader.waitForSelector('#problem:not(:empty)');
    assert.match(await reader.innerText('#problem'), /expired/);
    await other.click('#save');
    await order(other, [110,124]);
    assert(!await other.isVisible('#fallback'));
    other.once('dialog', dialog => dialog.accept());
    await other.click('#end');
    await other.click('#wire summary');
    await other.waitForSelector('#run');
    await page.click('#save');
    await order(page, [110,124]);
    console.log(mode, 'one editing slot, expiry, retry and read-only sharing passed');
  } finally {
    await first.close();
    await second.close();
    await server.close();
  }
}

try {
  for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['restactd', 'restact-js']) {
    if (mode === 'restactd') await checkPermissions();
    await check(mode);
    await lifecycle(mode);
    if (mode === 'restactd') await recovery(browser);
  }
} finally { await browser.close(); }
