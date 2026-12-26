// Run after pnpm build. Render only local build output, with no live session or network.
import { readFile } from 'node:fs/promises';
import { guidedResult, issues, original, proposals } from '../../src/lib/issues.ts';

const github = process.argv.includes('--github');
const viewport = github ? { width: 1280, height: 640 } : { width: 1200, height: 630 };
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage({ viewport });
  await page.route('**/*', async route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/issues/') return route.fulfill({ path: 'dist/issues/index.html' });
    if (/^\/_astro\/[\w.-]+\.(css|woff2)$/.test(pathname)) return route.fulfill({ path: 'dist' + pathname });
    return route.abort();
  });
  await page.goto('https://preview.invalid/issues/');
  await page.addStyleTag({ content: await readFile('scripts/og/acorn.css', 'utf8') });
  await page.evaluate(async ({ github, before, after, issues }) => {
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
    if (github) {
      document.getElementById('card').className = 'github';
      document.querySelector('#lead h1').innerHTML = 'A web you<br>can shape<span>.</span>';
      document.querySelector('#lead p').innerHTML = 'What if you could edit what a website<br>does as naturally as you edit what it says?';
      document.querySelector('#example').innerHTML = `
        <header>Acorn <span>/</span> Issues</header>
        <div>First by votes</div>
        <strong id="before"></strong>
        <div>With one extra point per day</div>
        <strong id="after"></strong>`;
    }
    document.querySelector('#lead').prepend(logo);
    document.querySelector('#example header').prepend(acorn);
    for (const [id, ids] of [['before', before], ['after', after]]) {
      const result = document.getElementById(id);
      const first = document.createElement('b');
      if (github) {
        const issue = issues.find(i => i.id === ids[0]);
        first.textContent = '#' + issue.id;
        result.append(first, ' ' + issue.title);
        continue;
      }
      first.textContent = ids[0];
      result.append('[', first, ', ' + ids.slice(1, 3).join(', '), ids.length > 3 ? ', …]' : ']');
    }
    await document.fonts.ready;
    if (![...document.fonts].some(font => font.status === 'loaded') || document.querySelector('h1').offsetHeight > 180) {
      throw Error('Check the built fonts and card layout.');
    }
  }, {
    github, issues,
    before: guidedResult(original),
    after: guidedResult(proposals.find(p => p.id === 122).source),
  });
  const png = await page.screenshot({ path: github ? 'scripts/og/github.png' : 'public/og-acorn.png' });
  if (github && png.length >= 1_000_000) throw Error('GitHub preview must be under 1 MB.');
} finally {
  await browser.close();
}
