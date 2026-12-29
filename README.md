# restact.org · restact.dev

This repository builds the REST:ACT website. It explains how people can add
features to a running web app, publishes the protocol drafts and includes
examples you can try in a browser.

- **Working on the site?** [Run Astro locally](#run). The static build includes
  the guides and a guided demo. You don’t need a REST:ACT server.
- **Want to edit JavaScript?** [Try the live tracker](https://restact.org/issues/?implement=122)
  in a browser or [run it locally](TRACKER.md#run-it) on restactd or restact-js.
- **Hosting Acorn?** The [hosting guide](ops/acorn/README.md) covers
  the service at `demo.restact.org`, its tunnel, usage report and rollback.
  The static site and the live launcher deploy separately.

## Run

Use Node 24+ and pnpm 12. `corepack enable` makes the pnpm version pinned in
`package.json` available. Start the dev server for live updates. Stop it with
Ctrl-C when you’re ready to build or verify the site.

```sh
corepack pnpm install
corepack pnpm dev        # http://localhost:4321
corepack pnpm build      # writes dist/
corepack pnpm verify     # astro check, build, then scripts/check-site.mjs
```

`pnpm-workspace.yaml` keeps the lockfile in a single document so GitHub’s
dependency graph and Dependabot can read it. It also controls which install
scripts can run. Installs and weekly Dependabot updates both observe a
one-day waiting period for new packages.

`check-site.mjs` fails the build on banned words in prose, email addresses (in the built pages and in
the vendored `src/content/spec/` sources), strings that must not be published, a second `<h1>`, a
duplicate `id`, kramdown or template leftovers on the `/spec/` pages, a robots or `noindex` setting
that disagrees with `INDEXABLE`, and broken internal links or anchors. It prints the number of
pages checked and exits non-zero on any error.

The banned-word check skips the specification text itself, because the normative wording is not
ours to change. `SpecBody.astro` wraps exactly that text in `<!--verbatim-->` ... `<!--/verbatim-->`
markers and the check drops only that span, so our own copy on the same pages (the document card,
the hub, the page descriptions) is still checked. Meta descriptions are always checked.

## Test the getting started guides

The downloads on `/start/app/` and `/start/client/` come from `src/tutorial/`.
To test them, use Node 24, pnpm 12 and a POSIX shell. You’ll need a free
loopback port 8787 and may need access to the package registry.

1. Build a trusted restact-js checkout as described on the app page.
2. Set `RESTACT_JS` to that directory. It defaults to `../restact-js`.
3. Run `pnpm test:start` from the website directory.

This optional check packs the local libraries, installs the sample dependencies
in temporary directories and runs the downloaded client against Express and Hono.
It checks the published fields, both rankings, the triage bot’s headline before
and after the edit, a repeated edit and the app’s original route.

## Try the issue tracker

[Acorn](TRACKER.md) is a sample issue tracker. Its triage bot picks the issue
with the most votes. Give each issue an extra point for every day it’s been
open. Does the 90-day-old export bug move ahead of the dark theme?

Open [issue #122](https://restact.org/issues/?implement=122), choose
**Save change to server** and run the triage bot. The export bug should
come first. You can share the result with a temporary read-only link.
See [what the demo keeps](https://restact.org/privacy/).

If the live host is unavailable, the [guided exercise](https://restact.org/issues/?implement=122&guided=1)
shows preset results in your tab. The [walkthrough](https://restact.org/issues/build/)
explains the requests and offers files to try locally.

## Examples for other apps

The homepage and tracker point to `/examples/`. Each feature request has two sample outcomes.
The tabs switch between prebuilt examples and make no server calls. The selected data,
JavaScript, expected response and local commands come from `src/lib/examples.ts`.
With the same runtime setup as the [tracker](TRACKER.md), run `pnpm test:examples`
to check all ten cases on both servers.
Pass `restactd` or `restact-js` to check one. This optional test uses disposable projects.
The static page needs neither runtime and includes copyable commands for local restactd.

## Smaller example

The game club at `/club/` also works as static assets. See [Friday Game Club](CLUB.md) to run the
optional local editor with restactd or restact-js, check a reader link and test the mobile demo.

## The specification pages

`/spec/`, `/spec/draft/`, the extension drafts (`/spec/objects/`, `/spec/events/`, `/spec/delegation/`,
`/spec/connectors/`, `/spec/mcp/`, `/spec/http-verbs/` and `/spec/presentation-verbs/`) and `/spec/registries/` are rendered at build
time from copies of the sources in `restact/restact` (the specification repository), committed
under `src/content/spec/` (the Cloudflare build needs no sibling checkout).
`SOURCE.json` there records the source commit. When the specification changes, run the sync and verify the result.

```sh
corepack pnpm sync:spec [path-to-spec-checkout]   # default ../restact
corepack pnpm verify
```

Commit the updated sources after verification. The sync copies all eight drafts, the core protocol
and seven extensions. It keeps only the `ins:` line in each draft’s `author:` list.
A missing front matter block stops the sync. If the scan finds an email address
in any copied file, the sync deletes its output and fails.

`src/lib/specmd.ts` turns the kramdown-rfc drafts and the plain
Markdown files into HTML (section numbering, `{#anchor}` ids, `{{xref}}` links, references,
BCP 14 keywords). `src/lib/spec-map.ts` holds the hand-written gists and core/optional tags for the
section map on `/spec/`; the build fails if the draft gains a top-level section with no entry.

### The restactd documentation, at /docs

`/docs/` is the restactd documentation (Astro Starlight), built in the restactd repository and
committed here as static files under `public/docs/`. The build there bakes
`https://restact.org` and `/docs` into every link. To update it, choose **one** of the two sync commands below, then verify the site.

```sh
corepack pnpm sync:docs v0.1.0                     # a restactd release: its docs tarball and .sha256
corepack pnpm sync:docs ../restactd                # or a local restactd checkout, before the release asset exists
corepack pnpm verify
```

If you change the theme, run `node scripts/sync-theme.mjs ../../restact-site`
from `restactd/docs-site/` and commit the updated files there before syncing
the docs back here. The wordmark, theme toggle, colors and
fonts come from this site. The GitHub Pages mirror uses its own saved theme.
Readers on `/docs/` keep the theme they chose anywhere on this site.

Commit the verified copy. For a release, the sync checks the tarball against
the published SHA-256 digest. For a checkout, it runs `make docs-site-check`
in restactd. Run `make docs-site-install` in that checkout first to install
LikeC4 and Chromium. Use `C4_EXPORT=skip` only for local previews with placeholders.

The sync scans the copy for addresses
and names that must not be published, replaces `public/docs/` wholesale, and writes
`public/docs/SOURCE.json` (the release or commit, and a hash of the tree). `pnpm verify` recomputes
that hash, so a hand edit under `public/docs/` fails it. The Astro build applies the site's
theme script and indexing policy to `dist/docs/`. Verification checks that these are the
only differences from the original files. The docs carry their own `404.html`:
Cloudflare serves the nearest one, so a missing `/docs/…` page gets the docs' 404 and the rest of
the site keeps its own.

## Layout

| Path | What |
|---|---|
| `src/site.config.ts` | `INDEXABLE`, site constants, header `NAV`, docs side nav `DOCS_NAV` |
| `src/styles/tokens.css` | colour, type and spacing tokens for light and dark themes |
| `src/styles/global.css` | reset, shared utilities (`.container`, `.band`, `.btn`, `.card`, `.eyebrow`, `.h2`), code span classes, `.prose` |
| `src/layouts/Base.astro` | document shell: head, theme script, header, footer. Props `title`, `description`, `wide` |
| `src/layouts/Docs.astro` | docs page: side nav, article, on-this-page list, prev/next |
| `src/layouts/MdPage.astro` | maps MDX frontmatter onto `Docs.astro` |
| `src/components/` | Shell: Header, Wordmark, ThemeToggle, Footer. Building blocks: CodeBlock, Tabs, Callout, MethodTag, InRestactd, ReaderGroups, SpecBody, SpecSideNav. Figures and demos: WebIllustration, GameShelf, AnatomyDemo, Venn, BudgetFigure, UiMock, UiDocumentDemo, NodeFamilies, ResolutionWalk |
| `src/pages/spec/` | the specification hub, the draft, the extension drafts and registries pages |
| `scripts/` | `sync-spec.mjs` (vendor the specification sources), `sync-docs.mjs` (vendor the restactd docs), `check-site.mjs` (content checks), `vendored.mjs` (their shared scans) |
| `src/lib/term.ts` | markup helper for hand-coloured terminal and JSON blocks |
| `src/lib/shiki-theme.mjs` | the highlighting theme, built from the CSS tokens |

### Adding a docs page

Create `src/pages/<slug>.mdx` with the shared layout and frontmatter shown below.

```mdx
---
layout: ../layouts/MdPage.astro
title: Security
description: One-sentence lead shown under the title and used as the meta description.
section: Protocol
chips: [Explanatory]
---
```

Add the route to `DOCS_NAV` in `src/site.config.ts`. It controls the side navigation
and the previous and next links. `check:content` checks links against the pages
in `dist/`, so a passing check doesn’t tell you whether you added the page to the menu.

Use `h2` and `h3` headings to build the on-page contents list. You can import
components such as `CodeBlock`, `Tabs`, `Callout` and `ResolutionWalk` in the MDX body.

### Theme

The site follows the browser’s `prefers-color-scheme` setting, including changes while a page is
open. It falls back to light when the browser supplies no preference. The header button switches
themes with one click. Switching back to the system theme resumes automatic updates.

`src/scripts/theme.js` runs before first paint on the site and in the bundled docs. It remembers
overrides under `restact-theme` in `localStorage` (`light` or `dark`). When storage is blocked, a
manual choice lasts for the current page.

## Preview a link

![Acorn preview showing different results from the same GET](public/og-acorn.png)

The homepage uses the [project preview](public/og.png) with the headline
**A web you can shape.** The demo, tracker walkthrough and app and client
guides use the Acorn card above. To regenerate it after
a visual or scoring change, run `pnpm build`, then `node scripts/og/acorn.mjs`
with the [Chromium settings](TRACKER.md#see-the-effect) and run `pnpm verify`.
The renderer reads the built site's fonts, wordmark and Acorn icon and
computes the example responses from the sample rules. It runs offline.
The canonical address stays at `/issues/` for all demo sessions. Share
[`/issues/?implement=122`](https://restact.org/issues/?implement=122) to
open the first edit. The public site checks availability before sending
visitors to the live editor. Keep reader links private.

The [proposed GitHub card](scripts/og/github.png) pairs the homepage
headline with the two different outcomes of the triage rule. Run
`node scripts/og/acorn.mjs --github` after the same build to render the
1280 × 640 PNG. It stays outside the public site. Applying the card in
[repository settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)
is a separate launch step.

## Search indexing

One constant lets search engines in: `INDEXABLE` in `src/site.config.ts`. It is `true`, so the generated
`/robots.txt` (`src/pages/robots.txt.ts`) allows every crawler and names the sitemap. There is no
`public/robots.txt`. To keep search engines out, set it to `false`, run `corepack pnpm verify`, and deploy:
every page then carries a `noindex` meta tag and robots.txt disallows everything.

Search and answer engines read these, all built from `site` in `astro.config.mjs` (`https://restact.org`):

- a canonical link and Open Graph tags on every page but the 404, with the preview image
  `public/og.png` or the Acorn card on the pages listed above
- `/sitemap.xml`, listing every page from the page files;
- `/llms.txt`, a reading list for language models (`src/pages/llms.txt.ts`);
- schema.org JSON-LD on the home page, explanatory guides, draft and /restactd/.

`/.well-known/security.txt` (RFC 9116, `src/pages/.well-known/security.txt.ts`) names where to report a
vulnerability. Its `Expires` date must stay under a year away; renew it before it passes, or `pnpm verify` fails.

`pnpm verify` checks them all. Cloudflare can still block crawlers before they reach the site; the settings to
check are in #8.

## Deploy (Cloudflare Workers, static assets)

`wrangler.jsonc` deploys `dist/` as static assets with no Worker script. Its
`assets.not_found_handling` is `"404-page"`, so an unknown path gets `dist/404.html` (built from
`src/pages/404.astro`) with status 404; without it Cloudflare answers with a bare 404. Wrangler runs
`pnpm run build` itself before uploading. In the Worker's build settings in the Cloudflare
dashboard:

| Setting | Value |
|---|---|
| Build command | empty (or `pnpm build`; harmless) |
| Deploy command | `npx wrangler deploy` |
| Preview command (other branches) | `npx wrangler preview`; needs the `previews` block in `wrangler.jsonc` |
| Worker name | `restact-site` (must match `name` in `wrangler.jsonc`) |
| Production build variable | `PUBLIC_ACORN_LIVE=1` enables the [live availability check](ops/acorn/README.md#first-visits-during-an-outage). Leave it unset on the VPS. |
| Node version | `24.22.0` (read from `.node-version`) |
| pnpm version | from `packageManager` in `package.json` (the build image's own pnpm switches to it) |

**Keep `wrangler.jsonc`.** Without it, `wrangler deploy` runs its framework autoconfig, which adds
`@astrojs/cloudflare` (`astro add cloudflare`) and builds through the adapter. In October 2026 that
failed with "Failed to get static paths from the Cloudflare prerender server … getAllWithMetadata
is not a function", and a static page has no use for the adapter anyway.

Add `restact.org` as the custom domain on the Worker (Settings → Domains & Routes). `restact.dev`,
`www.restact.dev`, and `www.restact.org` `301`-redirect to `https://restact.org` via Cloudflare
Redirect Rules so search engines and AI crawlers see a single canonical site.

## Identity

The site frame is a petrol masthead band (`--brand`) with the name REST:ACT set as text, a
pale-petrol tagline bar under it, and white reading space with hairline rules. Petrol is the only
hue; rust marks POST. Public Sans sets headings, UI and body text, and JetBrains Mono sets only
code, paths and identifiers. Both are self-hosted from the fontsource packages. The SVG mark and
wordmark in `src/assets/` are not used by the site.
