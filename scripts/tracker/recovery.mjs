// Test only our own loopback host. Simulate the provider in the browser and on the server.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { runtime } from '../club/runtime.mjs';
import { serve } from './server.mjs';
import { settings } from './admission.mjs';

export async function recovery(browser) {
  const hosts = [];
  const proofs = [];
  const { siteKey, verify } = settings({
    ACORN_PUBLIC_ORIGIN: 'https://acorn.example', ACORN_TURNSTILE_SITE_KEY: 'fixture',
    ACORN_TURNSTILE_SECRET: 'never-sent',
  }, async (_, init) => {
    const proof = init.body.get('response');
    proofs.push(proof);
    return Response.json({ success: proof === 'approved', action: 'acorn_open', hostname: 'acorn.example' });
  });
  const server = await serve('restactd', undefined, 1, undefined, {
    access: { siteKey, verify },
    async startHost(mode, options) {
      const host = await runtime(mode, options);
      hosts.push(host);
      return host;
    },
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const reader = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const traffic = [];
  page.on('request', r => {
    if (r.url().startsWith(server.origin + '/act/')) traffic.push(r.method());
  });
  let widgets = 0;
  await context.route('https://challenges.cloudflare.com/**', route => {
    widgets++;
    return route.fulfill({ contentType: 'text/javascript', body: `
      window.turnstile = {
        render(target, options) {
          if (options.action !== 'acorn_open' || options.sitekey !== 'fixture') throw Error('bad widget');
          for (const proof of ['rejected', 'approved']) {
            const button = document.createElement('button');
            button.textContent = proof;
            button.onclick = () => options.callback(proof);
            target.append(button);
          }
          return 'widget';
        },
        remove() {}
      }` });
  });
  const challenge = async proof => {
    await page.click('#save');
    await page.click('#visitor-check button:text-is("' + proof + '")');
  };
  const source = 'function invoke(){return [119,114]}';
  const draft = 'function invoke(){return [110]}';
  try {
    await page.goto(server.origin + '/issues/?guided=1&implement=122');
    await page.waitForSelector('#diff');
    await page.goto(server.origin + '/issues/');
    await page.click('#edit');
    await page.fill('#source', source);
    assert.equal(widgets, 0);
    await page.click('#save');
    await page.click('#visitor-check button:text-is("Cancel")');
    await page.waitForSelector('#try-guided');
    assert.deepEqual(proofs, []);
    await challenge('rejected');
    await page.waitForSelector('#try-guided');
    assert.equal(await page.inputValue('#source'), source);
    assert.equal(hosts.length, 0);
    await challenge('approved');
    await page.waitForSelector('#result', { timeout: 60000 });
    assert.deepEqual(traffic.splice(0), ['GET', 'PUT', 'GET']);
    await page.click('#share summary');
    await page.click('#enable');
    const href = await page.locator('#reader:visible').getAttribute('href');
    // The private preview needs its Access login cookie on the same-origin verb GET.
    await reader.context().addCookies([{ name: 'CF_Authorization', value: 'fixture', url: server.origin, httpOnly: true }]);
    const readRequest = reader.waitForRequest(r => r.url() === server.origin + '/act/issues:priority');
    await reader.goto(server.origin + href);
    const read = await readRequest;
    assert.equal(await read.headerValue('cookie'), 'CF_Authorization=fixture');
    assert.match(await read.headerValue('authorization'), /^Bearer [a-f0-9]{48}$/);
    await reader.waitForSelector('#preview');
    await page.click('#edit');
    await page.fill('#source', draft);
    await page.route('**/act/issues:priority/code', route => route.fulfill({
      status: 429, headers: { 'Retry-After': '2' }, json: { error: 'Too many saves.' },
    }), { times: 1 });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#save').evaluate(button => button.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await page.click('#save');
    await page.waitForSelector('#try-guided');
    assert.match(await page.innerText('#failure'), /Retry in 2 seconds/);
    assert.equal(await page.textContent('#save-progress'), '');
    assert(await page.isEnabled('#save'));
    await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
    for (const selector of ['#save', '#failure', '#try-guided']) {
      assert(await page.locator(selector).evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= innerHeight;
      }), selector + ' should be visible after a rejected save');
    }
    assert.equal(await page.inputValue('#source'), draft);
    traffic.length = 0;
    await page.route('**/act/issues:priority', route => route.fulfill({
      status: 503, headers: { 'Retry-After': '3' }, json: { error: 'Busy.' },
    }), { times: 1 });
    await page.click('#save');
    await page.waitForSelector('#retry-result');
    assert.match(await page.innerText('#title'), /Rule saved/);
    await page.click('#retry-result');
    await page.waitForSelector('#inspect');
    assert.deepEqual(traffic.splice(0), ['PUT', 'GET', 'GET']);
    await page.click('#wire summary');
    await page.waitForSelector('#ids');
    assert.equal(await page.innerText('#ids'), '[110]');
    await page.click('#edit');
    await page.fill('#source', source);
    await page.waitForTimeout(150);
    await hosts[0].close();
    await page.click('#save');
    await page.waitForSelector('#recover');
    assert.equal(await page.inputValue('#source'), source);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#recover')]);
    assert.deepEqual(JSON.parse(await readFile(await file.path(), 'utf8')), [{ name: 'priority', source: draft }]);
    await reader.reload();
    await reader.waitForSelector('#closed-link');
    assert.equal(hosts.length, 1);
    assert.deepEqual(proofs, ['rejected', 'approved']);
    await sleep(1100);
    await challenge('approved');
    await page.waitForSelector('#result', { timeout: 60000 });
    assert.equal(hosts.length, 2);
    if (!await page.isVisible('#result-ids')) await page.click('#wire summary');
    await page.waitForSelector('#result-ids');
    assert.equal(await page.innerText('#result-ids'), '[119, 114]');
    await reader.reload();
    await reader.waitForSelector('#closed-link');
    assert.deepEqual(errors, []);
    console.log('Admission, throttled drafts, GET-only retry, host restart and old link invalidation passed');
  } finally {
    await context.close();
    await reader.close();
    await server.close();
  }
}
