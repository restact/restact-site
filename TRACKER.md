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

## Measure a local hosting trial

The Rust launcher creates a private, temporary compile cache for the lifetime
of the launcher. One host compiles the pinned JavaScript runner on the first
open. Concurrent arrivals wait for that host to start. Later projects use the
same cached image. Only the compiled runner needs to be reusable. The website
accepts JavaScript functions and gives every project its own host process,
store and credentials. Shutdown removes the cache. Run only one version of
the host and runner in a launcher.

Build the site and both runtimes as above. Use a release build and a matching
runner for Rust. Use the Node worker pool for the local restact-js comparison.
The pool lives inside the launcher and shares its address space. The Rust host
uses separate processes with required worker confinement. A resource cap over
the whole test does not provide isolation between visitors.

On a Linux machine with cgroup v2, a systemd user manager, CPUs 0–3 available
and Node 24 on PATH, run from the site directory. The wrapper accepts the same
environment settings as the launcher. Each command starts a fresh service with
four CPUs, 3 GiB of RAM, no swap, 512 tasks and a 150-second timeout. These are
test limits. Only the benchmark changes the three-project default.

```sh
bash scripts/tracker/measure.sh restactd 3 cold
for count in 1 3 8 16; do
  for mode in restactd restact-js; do
    bash scripts/tracker/measure.sh "$mode" "$count" warm || break 2
  done
done
```

Repeat on the target host when it is otherwise quiet. Alternate which runtime
runs first. Capture stdout as JSON Lines. Compare the medians of repeated runs
and keep failures alongside the results. The client runs in the same cgroup
as the launcher. Requests go over loopback with independent cookies, through
the same HTTP routes the browser uses. This omits internet latency, TLS,
Cloudflare, rendering and human pauses.

- `cold` starts all projects immediately. `warm` opens, runs and deletes one
  project first. `ms.firstResult` includes setup, seeding and the first
  `GET /act/issues:priority`. It measures a fresh project in either case.
- Each editor saves six times, alternating the two rankings, and checks the
  result. `ms.saveToResult` includes the PUT and GET. `ms.reader` measures
  a separate read-only request without the editor cookie. Each editor also
  adds an unanswered view. `readsPerSecond` covers a separate burst of 20
  reads per project with one outstanding request per project.
- An extra project must receive 503 while the guided page stays available.
  One looping function must fail, other readers must get the right answers,
  and the editor must be able to recover. Ending all projects must release
  slots and delete stores. A replacement must see the original order.
  Shutdown must remove the cache and leave no child processes.
- `memory` reports cgroup MiB and task counts at checkpoints. `peak` is
  cumulative, including the first compilation. `current` includes file cache.
  `ended` samples 500 ms after ending the batch. The Node heap and allocator
  can retain memory. A longer test with repeated arrivals and expiry is
  needed to assess steady state. `openCpuMs` and `workCpuMs` are total
  cgroup CPU milliseconds for opening and for the edit/reader loop.
  `pressure` samples host-wide CPU pressure (10-second average) at both ends.

### Local measurements, December 24, 2026

[The 27 runs](scripts/tracker/measurements/2026-12-24.csv) used Node 24.22.3
on x86-64 Linux, with the limits above and temporary files on tmpfs.
Rust used restactd `554f97602` and its own QuickJS component, built with
the pinned toolchain in release mode. Hono used restact-js `61c0b4dd` and
its pinned component. Each launcher ran one runtime per visitor project.
The external load varied during the experiment.

Each row below takes the median of three warm runs. Opening includes
the first ranked response. Saving includes the subsequent GET. Active
memory is the cgroup reading after the burst of GETs. Peak includes
startup, the overrun and replacement.

| Projects | Host | Open p50 | Save p95 | GET p95 | GET/s | Active MiB | Peak MiB |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | restactd | 212 ms | 63 ms | 55 ms | 20 | 83 | 121 |
| 1 | restact-js | 146 ms | 17 ms | 7 ms | 230 | 131 | 165 |
| 3 | restactd | 267 ms | 76 ms | 64 ms | 49 | 138 | 181 |
| 3 | restact-js | 204 ms | 33 ms | 11 ms | 427 | 187 | 225 |
| 8 | restactd | 481 ms | 181 ms | 151 ms | 64 | 272 | 353 |
| 8 | restact-js | 470 ms | 72 ms | 20 ms | 552 | 364 | 390 |
| 16 | restactd | 920 ms | 403 ms | 322 ms | 61 | 474 | 624 |
| 16 | restact-js | 931 ms | 157 ms | 39 ms | 601 | 596 | 623 |

Three simultaneous arrivals at a cold Rust launcher took a median
1.34 seconds to get the first result. Once the runner was cached,
fresh projects were much faster. With eight projects the extra work of
launching a confined process on every Rust call is visible in latency.
The Node worker pool offers substantially more throughput, with a different
isolation model. Treat this as a comparison of the two available website
adapters. The public hosting decision also depends on confinement and
how the system behaves under sustained use.

## Before a public launch

Only the guided mode ships in static `dist/`. The local server injects a
runtime marker when serving HTML. A public version needs a trusted HTTPS
origin and secure session handling, admission checks, resource and rate limits,
abuse controls, failure recovery and measured capacity for the chosen host.
Keep the guided route `/issues/?guided=1` available independently. The
prototype creates a runtime per project to separate data. Measure startup
and memory on the intended host before choosing an isolation model or
advertising a visitor count. See `EXPERIENCE_PLAN.md` in the protocol repo.
