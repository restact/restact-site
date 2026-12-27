// Content checks over the built site (dist/**/*.html). Run after `astro build`:
//   node scripts/check-site.mjs        (or: pnpm run check:content)
//
// Any error exits non-zero. What it enforces:
//   - banned marketing/AI-tell wording in visible text (allowed inside <code> and <pre>); the
//     specification text itself is exempt, because the normative text is not ours to reword. Pages
//     that render it wrap exactly that span in <!--verbatim-->...<!--/verbatim--> (SpecBody does),
//     so our own copy on those pages is still checked, as are all meta descriptions.
//   - no email addresses, no names or hosts that must not be published
//   - noindex meta on every page, and a disallowing robots.txt, while INDEXABLE is false
//   - exactly one <h1> per page
//   - no duplicate id on a page, and no kramdown or template leftovers ({{ref}}, {:ial}, {::ext},
//     "--- middle") in the rendered specification pages under /spec/
//   - internal links and same-site anchors resolve (every href="#x" needs a matching id="x")
//   - every page but the 404 has a canonical link on `site` (astro.config.mjs) naming its own path,
//     a link-preview image that exists, a meta description of at most 160 characters, and
//     structured data (if any) that parses
//   - /sitemap.xml lists exactly the pages, /llms.txt's links on the site resolve, and robots.txt
//     names the sitemap once INDEXABLE is true
//   - /.well-known/security.txt has a Contact, an Expires date still ahead, and its own Canonical URL
//   - no email address in src/content/spec/** (the vendored specification sources)
//   - the vendored docs under /docs/ match their SOURCE.json, hold no address or forbidden name, have
//     their own 404 page and agree with INDEXABLE on noindex; the page rules above skip them
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { docsOutput, FORBIDDEN, findEmail, scanText, treeHash, walk } from './vendored.mjs';

const DIST = new URL('../dist/', import.meta.url).pathname;
const CONFIG = new URL('../src/site.config.ts', import.meta.url).pathname;
const ASTRO_CONFIG = new URL('../astro.config.mjs', import.meta.url).pathname;

const BANNED_WORDS = [
  /\bseamless(?:ly)?\b/i, /\brobust(?:ness)?\b/i, /\bleverag(?:e|es|ed|ing)\b/i, /\bpowerful\b/i,
  /\bcutting[- ]edge\b/i, /\bunlock(?:s|ed|ing)?\b/i, /\bempower(?:s|ed|ing|ment)?\b/i,
  /\belevate[sd]?\b/i, /\bstreamlin(?:e|es|ed|ing)\b/i, /\bharness(?:es|ed|ing)?\b/i,
  /\bdelv(?:e|es|ed|ing)\b/i, /\bdive into\b/i, /\bgame[- ]changer\b/i, /\brevolutioni[sz]e[sd]?\b/i,
  /\bnext[- ]generation\b/i, /\bworld[- ]class\b/i, /\beffortless(?:ly)?\b/i, /\bsupercharg(?:e|es|ed|ing)\b/i,
  /\bunleash(?:es|ed|ing)?\b/i, /\bin today['’]s\b[^.]{0,60}\blandscape\b/i, /\bwhether you['’]re\b/i,
  /\bat its core\b/i, /\bit['’]s worth noting\b/i, /\bsimply\b/i, /\bjust\b/i, /\bblazing(?:ly)?[- ]fast\b/i,
  /\bimagine\b/i, /\bnot just\b/i, /\bit['’]s not\b[^.]{0,80}\bit['’]s\b/i,
];


const errors = [];
const err = (page, msg) => errors.push(`${page}: ${msg}`);

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run `astro build` first.');
  process.exit(2);
}

const indexable = /INDEXABLE\s*=\s*true/.test(readFileSync(CONFIG, 'utf8'));
const SITE_URL = (readFileSync(ASTRO_CONFIG, 'utf8').match(/\bsite:\s*'([^']+)'/) ?? [])[1];
if (!SITE_URL) {
  console.error('astro.config.mjs has no `site`.');
  process.exit(2);
}

// Vendored specification sources must hold no email address.
const SPEC_SRC = new URL('../src/content/spec/', import.meta.url).pathname;
if (existsSync(SPEC_SRC)) {
  for (const f of walk(SPEC_SRC)) {
    if (!f.endsWith('.md')) continue;
    const m = findEmail(readFileSync(f, 'utf8'));
    if (m) err(relative(SPEC_SRC, f), `email address "${m}" in a vendored specification file`);
  }
}

// The vendored restactd docs (public/docs/, by sync-docs.mjs) are restactd's pages, checked by its
// own gate; they get the checks below the page loop instead of the site's page rules.
const DOCS = join(DIST, 'docs');
const pages = [...walk(DIST)].filter((p) => p.endsWith('.html') && !p.startsWith(DOCS + '/'));
const route = (file) => {
  const r = '/' + relative(DIST, file).replace(/index\.html$/, '').replace(/\.html$/, '');
  return r;
};

const strip = (html, ...tags) => tags.reduce((h, t) => h.replace(new RegExp(`<${t}\\b[^>]*>[\\s\\S]*?</${t}>`, 'gi'), ' '), html);
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
const idsCache = new Map();
const idsOf = (file) => {
  if (!idsCache.has(file)) idsCache.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  return idsCache.get(file);
};
const fileFor = (r) => {
  const base = join(DIST, r);
  for (const c of [join(base, 'index.html'), base + '.html', base]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
};

const titles = new Set();
const acornPages = new Set(['/issues/', '/issues/build/', '/start/app/', '/start/client/']);
const liveDemo = process.env.PUBLIC_ACORN_LIVE === '1';
const demo = (liveDemo ? 'https://demo.restact.org' : '') + '/issues/?implement=122';

for (const file of pages) {
  const page = route(file);
  const html = readFileSync(file, 'utf8');
  const noScripts = strip(html, 'script', 'style');
  // Drop only the verbatim specification span (comments are removed below, so do this first).
  const ours = noScripts.replace(/<!--verbatim-->[\s\S]*?<!--\/verbatim-->/g, ' ');
  const visibleHtml = strip(ours, 'pre', 'code', 'svg').replace(/<!--[\s\S]*?-->/g, ' ');
  const text = decode(visibleHtml.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  const desc = decode((html.match(/<meta name="description" content="([^"]*)"/) ?? [])[1] ?? '');

  // (a) banned words, outside code
  for (const re of BANNED_WORDS) {
    const m = (text + ' ' + desc).match(re);
    if (m) err(page, `banned wording "${m[0]}"`);
  }
  // (b) emails, anywhere in the markup (scripts and styles excluded)
  const em = findEmail(noScripts);
  if (em) err(page, `email address "${em}"`);
  // (c) forbidden names and hosts, anywhere including code
  for (const [re, label] of FORBIDDEN) if (re.test(noScripts)) err(page, `contains ${label}`);
  // (d) noindex while not indexable
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  if (!indexable && !noindex) err(page, 'missing noindex meta while INDEXABLE is false');
  if (indexable && noindex) err(page, 'noindex meta present while INDEXABLE is true');
  // (e) one h1
  const h1s = (noScripts.match(/<h1[\s>]/g) ?? []).length;
  if (h1s !== 1) err(page, `${h1s} <h1> elements (want exactly 1)`);
  // (e2) duplicate ids
  const seenIds = new Set();
  for (const m of noScripts.matchAll(/\sid="([^"]+)"/g)) {
    if (seenIds.has(m[1])) err(page, `duplicate id "${m[1]}"`);
    seenIds.add(m[1]);
  }
  // (e3) markup that should have been consumed by the specification renderer
  if (page.startsWith('/spec/')) {
    const body = decode(noScripts.replace(/<[^>]+>/g, ' '));
    for (const [re, label] of [[/\{\{/, '{{'], [/\{:/, '{:'], [/(?:^|\s)---\s+(?:abstract|middle|back)\b/, '--- section marker'], [/@@\w+@@/, '@@ placeholder'], [/\u0000/, 'NUL placeholder']]) {
      if (re.test(body)) err(page, `unrendered markup "${label}"`);
    }
  }
  // (e4) canonical, link preview, description length, structured data
  const canonical = (html.match(/<link rel="canonical" href="([^"]*)"/) ?? [])[1];
  if (page === '/404') {
    if (canonical) err(page, 'the 404 page has a canonical link');
  } else if (canonical !== new URL(page, SITE_URL).href) {
    err(page, `canonical link ${canonical ?? '(missing)'}, want ${new URL(page, SITE_URL).href}`);
  }
  const og = (html.match(/<meta property="og:image" content="([^"]*)"/) ?? [])[1];
  if (!og) err(page, 'no og:image');
  else if (!og.startsWith(SITE_URL) || !existsSync(join(DIST, new URL(og).pathname))) err(page, `og:image ${og} is not a file on the site`);
  // The shared demo card represents the exercise, never a session, query or reader link.
  if (page !== '/404') {
    const title = decode(html.match(/<title>([^<]+)<\/title>/)?.[1] ?? '');
    if (!title || titles.has(title)) err(page, 'expected a unique page title');
    titles.add(title);
    if (title.split('REST:ACT').length !== 2) err(page, 'name REST:ACT once in the page title');
    if (!desc) err(page, 'missing meta description');
    for (const [key, value] of [['title', title], ['description', desc]]) {
      const ogValue = html.match(new RegExp(`<meta property="og:${key}" content="([^"]+)"`))?.[1];
      const twitterValue = html.match(new RegExp(`<meta name="twitter:${key}" content="([^"]+)"`))?.[1];
      if (!ogValue || !twitterValue || [ogValue, twitterValue].some(v => decode(v) !== value)) {
        err(page, 'inconsistent or missing preview ' + key);
      }
    }
    const ogUrl = html.match(/<meta property="og:url" content="([^"]*)"/)?.[1];
    if (ogUrl !== canonical) err(page, 'og:url must match the public canonical URL');
    const alt = html.match(/<meta property="og:image:alt" content="([^"]+)"/)?.[1];
    if (!alt || !html.includes(`<meta name="twitter:image:alt" content="${alt}"`)) err(page, 'missing or inconsistent preview text');
    if (!html.includes(`<meta name="twitter:image" content="${og}"`)) err(page, 'preview images disagree');
    if (acornPages.has(page)) {
      if (og !== new URL('/og-acorn.png', SITE_URL).href) err(page, 'missing Acorn preview');
      const file = join(DIST, 'og-acorn.png');
      if (existsSync(file)) {
        const png = readFileSync(file);
        if (png.length < 24 || png.toString('ascii', 1, 4) !== 'PNG' || png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) {
          err(page, 'Acorn preview must be a 1200 × 630 PNG');
        }
      }
    }
  }
  if (desc.length > 160) err(page, `meta description is ${desc.length} characters (at most 160)`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch (e) {
      err(page, `structured data does not parse: ${e.message}`);
    }
  }
  // On the static launch build, all demo entry points use the tunnel, but the
  // guided path must remain usable if the entire live host goes away.
  if (liveDemo && /href="\/issues\/\?implement=\d+"/.test(html)) {
    err(page, 'demo link still opens the static copy');
  }
  if (page === '/') {
    if (og !== new URL('/og.png', SITE_URL).href) err(page, 'use the project preview on the homepage');
    if (!html.includes('href="' + demo.replace('122', '114') + '"')) err(page, 'missing add-a-view exercise');
    for (const section of ['header', 'main', 'footer']) {
      const area = html.split('<' + section)[1]?.split('</' + section + '>')[0];
      if (!area?.includes('href="' + demo + '"')) err(page, 'incorrect demo link in ' + section);
    }
    if (liveDemo && !decode(html).includes('href="/issues/?implement=122&guided=1"')) {
      err(page, 'live demo needs an independent guided link');
    }
  }
  if (page === '/issues/') {
    if (!html.includes(`data-demo="${demo}"`)) err(page, 'incorrect exercise sharing URL');
    if (html.includes(`id="try-live" href="${demo}"`) !== liveDemo) err(page, 'unexpected live demo link setting');
  }
  // (f) links
  for (const m of noScripts.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)) {
    const href = decode(m[1]);
    if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue; // external, mailto, tel
    const [pathPart, hash] = href.split('#');
    const target = pathPart.split('?')[0] || page;
    const abs = target.startsWith('/') ? target : new URL(target, 'http://x' + page).pathname;
    const dest = fileFor(abs);
    if (!dest) {
      err(page, `link to ${abs} (no such route)`);
      continue;
    }
    if (hash && dest.endsWith('.html') && !idsOf(dest).has(hash)) err(page, `anchor #${hash} not found on ${abs}`);
  }
}

// robots.txt must agree with INDEXABLE
const robots = existsSync(join(DIST, 'robots.txt')) ? readFileSync(join(DIST, 'robots.txt'), 'utf8') : '';
if (!indexable && !/^Disallow:\s*\/\s*$/m.test(robots)) err('/robots.txt', 'does not disallow everything while INDEXABLE is false');
if (indexable && /^Disallow:\s*\/\s*$/m.test(robots)) err('/robots.txt', 'disallows everything while INDEXABLE is true');

if (indexable && !/^Sitemap:\s*\S+\/sitemap\.xml\s*$/m.test(robots)) err('/robots.txt', 'does not name the sitemap while INDEXABLE is true');

// sitemap.xml lists every page but the 404, and nothing else
const sitemap = existsSync(join(DIST, 'sitemap.xml')) ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
const listed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
const want = new Set(pages.map(route).filter((r) => r !== '/404').map((r) => new URL(r, SITE_URL).href));
for (const u of want) if (!listed.has(u)) err('/sitemap.xml', `missing ${u}`);
for (const u of listed) if (!want.has(u)) err('/sitemap.xml', `lists ${u}, which is not a page`);

// llms.txt: its links on the site resolve
const llms = existsSync(join(DIST, 'llms.txt')) ? readFileSync(join(DIST, 'llms.txt'), 'utf8') : '';
if (!llms.startsWith('# ')) err('/llms.txt', 'missing, or does not start with an H1');
for (const m of llms.matchAll(/\]\((https?:[^)\s]+)\)/g)) {
  if (!m[1].startsWith(SITE_URL)) continue;
  const p = new URL(m[1]).pathname;
  if (!fileFor(p)) err('/llms.txt', `link to ${p} (no such route)`);
}

// The vendored docs: the files sync-docs.mjs recorded (no hand edits), no address or forbidden
// name in any text file, a 404 page of their own, and noindex agreeing with INDEXABLE.
if (existsSync(DOCS)) {
  const src = existsSync(join(DOCS, 'SOURCE.json')) ? JSON.parse(readFileSync(join(DOCS, 'SOURCE.json'), 'utf8')) : {};
  const original = new URL('../public/docs/', import.meta.url).pathname;
  const expected = treeHash(original, [], (path, bytes) => docsOutput(path, bytes, indexable));
  if (treeHash(DOCS) !== expected) err('/docs/', 'built docs differ from the vendored copy with site theme and indexing policy');
  if (src.tree_sha256 !== treeHash(original, ['SOURCE.json'])) err('/docs/', 'files differ from SOURCE.json; re-run `pnpm sync:docs` rather than editing public/docs/');
  for (const [f, what] of scanText(DOCS)) err(`/docs/${f}`, what);
  if (!existsSync(join(DOCS, '404.html'))) err('/docs/', 'no 404.html of its own');
  for (const f of walk(DOCS)) {
    if (!f.endsWith('.html')) continue;
    const noindex = /<meta name="robots" content="[^"]*noindex/.test(readFileSync(f, 'utf8'));
    if (noindex !== !indexable) err(`/docs/${relative(DOCS, f)}`, `noindex ${noindex ? 'present' : 'missing'} while INDEXABLE is ${indexable}`);
  }
}

// security.txt (RFC 9116): a contact, an Expires date that has not passed, and its own URL as Canonical
const sectxt = existsSync(join(DIST, '.well-known/security.txt')) ? readFileSync(join(DIST, '.well-known/security.txt'), 'utf8') : '';
if (!/^Contact: \S+$/m.test(sectxt)) err('/.well-known/security.txt', 'missing, or has no Contact');
const expires = Date.parse((sectxt.match(/^Expires: (\S+)$/m) ?? [])[1]);
if (!(expires > Date.now())) err('/.well-known/security.txt', 'Expires is missing or has passed; renew EXPIRES in src/pages/.well-known/security.txt.ts');
if (!sectxt.includes(`Canonical: ${new URL('/.well-known/security.txt', SITE_URL)}\n`)) err('/.well-known/security.txt', 'Canonical does not name its own URL on `site`');

const unique = (a) => [...new Set(a)];
for (const e of unique(errors)) console.error(`error    ${e}`);
console.log(`checked ${pages.length} pages, ${unique(errors).length} errors`);
process.exit(errors.length ? 1 : 0);
