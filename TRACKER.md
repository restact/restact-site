# Acorn issue tracker

The live experience begins at **Implement this feature** on the homepage.
The visitor only needs a browser. The website serves the built Astro files,
creates an isolated sample project on the first visit to `/issues/` and
routes a small set of operations to REST:ACT. Keep this launcher on loopback.

## Run it

Use Node 24 and pnpm 12. Start in the website directory with sibling
`restact-js` and `restactd` checkouts. For a static walkthrough only, skip
the sibling builds and use `pnpm dev`. The static site offers preset edits
in session storage and never evaluates a visitor’s JavaScript.

```sh
pnpm install --frozen-lockfile
pnpm build
(cd ../restact-js && pnpm install --frozen-lockfile)
(cd ../restactd && cargo build --locked --release -p restactd && scripts/build-js-runner.sh)
pnpm tracker
```

Open the printed loopback URL. Stop with Ctrl-C. Rust is the default on Linux
with worker confinement available. Follow the Rust project's bootstrap instructions
for cargo-component and wasm32-wasip2. Build the host and runner from the same
revision. The component shipped in restact-js can have a different WIT contract.
Both modes use the JWT library installed in restact-js.

To try Hono instead, skip the Rust build, run `(cd ../restact-js && pnpm build)`
and use `pnpm tracker restact-js`. This runs the local thread pool and verifies
the component against its pinned digest and generated integrity data.

The tracker scripts accept environment overrides, including via an ignored
`.env.tracker.local` in the website checkout. Use trusted absolute paths or
paths relative to this directory.

| Variable | What it selects |
|---|---|
| RESTACTD_BIN | Rust executable |
| RESTACT_JS_RUNNER_WASM | Rust host’s matching QuickJS component |
| RESTACT_JS_RUNNER_SHA | Optional expected SHA-256 for that component |
| RESTACT_JS | TypeScript checkout with dependencies |

## See the effect

1. Choose **Implement this feature** on #122. Compare the sample JSON with
   the highlighted line. Open the JSON response in a new tab and leave it open.
   Create a reader link and open it in a private window on this computer.
2. Save to the server. Refresh both tabs. The first two IDs change from
   124, 123 to 123, 124. **Restore previous rule** changes them back.
3. Open #119, implement it and choose **Add a view**. The menu gains
   `firstIssues` from server discovery. The original view keeps its URL and
   rule. #114 gives another example. Edit the full function to try your own.
4. Revoke a reader link. Check that the old link no longer works on refresh.
   **Start over** discards the whole project. Download any JavaScript you
   want to keep first. A project lasts 45 minutes or until the process stops.

For the Chromium checks set `PLAYWRIGHT_CORE` to the absolute path of Playwright
Core’s `index.mjs` and `CHROMIUM` to your browser executable. Run
`pnpm test:tracker` after a website build. Append a runtime name to test only
one. Set `SCREENSHOTS` to an existing directory to save screenshots.

## Inspect the browser requests

In Developer Tools → Network, filter by `/act/`. A save sends the actual
JavaScript in `PUT /act/issues:priority/code`. A new view sends it in
`POST /act/modules?verb=issues:unanswered…`. Both are followed by a GET
to the selected view, such as `GET /act/issues:unanswered`. Its JSON body
supplies the list, including on a read-only visit. Switching views takes
one GET. The guided version makes no API calls.

The website only accepts the fixed upload options and exact issue paths.
It forwards each operation with its own runtime credentials. A write returns
updated editor metadata, including discovered views and previous source.
`POST /_issuetracker` opens or refreshes that metadata, manages sharing and
ends a project. None of those operations executes an issue view. The browser
sends the read-only token in an Authorization header and omits cookies on
reader requests. Keep reader tokens private when sharing network captures.

## What the launcher does

Each browser project owns a separate temporary runtime, data store, signing
key and HTTP-only editor cookie. The site checks the host and origin. A
shared URL carries a random token in the fragment. The reader submits that
token to the website for one view and receives validated IDs. No runtime
bearer token reaches either browser. The editor’s JSON tab also validates
the server result before returning it. All display text comes from the fixed
catalog. There is no general proxy to the engine.

The UI handles only functions returning a unique subset of seven public IDs.
The service allows three simultaneous projects, one request per project,
six views each and 4 KiB of source per function. It reads exact definitions
and uses conditional creation and source edits when supported. Otherwise
the single writer compares the previous source. A view starts with owner
execution and gets a separate reader policy. Use synthetic code and data.
A runtime without private upload defaults may expose source during creation.

## Before a public launch

Only the guided mode ships in static `dist/`. The local server injects a
runtime marker when serving HTML. A public version needs a trusted HTTPS
origin and secure session handling, admission checks, resource and rate limits,
abuse controls, failure recovery and measured capacity for the chosen host.
Keep the guided route `/issues/?guided=1` available independently. The
prototype creates a runtime per project to separate data. Measure startup
and memory on the intended host before choosing an isolation model or
advertising a visitor count. See `EXPERIENCE_PLAN.md` in the protocol repo.
