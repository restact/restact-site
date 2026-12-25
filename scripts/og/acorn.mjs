// Run after pnpm build. Render only local build output, with no live session or network.
import { readFile } from 'node:fs/promises';
import { guidedResult, original, proposals } from '../../src/lib/issues.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.route('**/*', async route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/issues/') return route.fulfill({ path: 'dist/issues/index.html' });
    if (/^\/_astro\/[\w.-]+\.(css|woff2)$/.test(pathname)) return route.fulfill({ path: 'dist' + pathname });
    return route.abort();
  });
  await page.goto('https://preview.invalid/issues/');
  await page.addStyleTag({ content: await readFile('scripts/og/acorn.css', 'utf8') });
  await page.evaluate(async ([before, after]) => {
    const logo = document.querySelector('.site-header .wordmark');
    const acorn = document.querySelector('.mast h1 svg');
    document.body.innerHTML = `
      <main id="card">
        <div id="lead">
          <h1>Change the rule.<br><span>Keep the URL.</span></h1>
          <p>Edit the server-side JavaScript<br>behind an issue tracker.</p>
        </div>
        <div id="example">
          <header>Acorn <span>/</span> Issues</header>
          <code><b>GET</b> /act/issues:priority</code>
          <div>Before</div><code id="before"></code>
          <div>After adding a point per day</div><code id="after"></code>
        </div>
      </main>`;
    document.querySelector('#lead').prepend(logo);
    document.querySelector('#example header').prepend(acorn);
    for (const [id, ids] of [['before', before], ['after', after]]) {
      const result = document.getElementById(id);
      const first = document.createElement('b');
      first.textContent = ids[0];
      result.append('[', first, ', ' + ids.slice(1, 3).join(', ') + ', …]');
    }
    await document.fonts.ready;
    if (![...document.fonts].some(font => font.status === 'loaded') || document.querySelector('h1').offsetHeight > 180) {
      throw Error('Check the built fonts and card layout.');
    }
  }, [guidedResult(original), guidedResult(proposals[0].source)]);
  await page.screenshot({ path: 'public/og-acorn.png' });
} finally {
  await browser.close();
}
