# Acorn issue tracker

Acorn is a sample issue tracker. Votes decide which issue the triage bot
picks first. In exercise #122, you change that rule to give older issues
more weight. The tracker and bot both use the new ranking on their next request.

Open [the live exercise](https://restact.org/issues/?implement=122) in a
browser without an account. The [guided version](https://restact.org/issues/?implement=122&guided=1)
lets you compare preset results in your tab. To edit and run JavaScript
on your own machine, see [Run it](#run-it).

On a first visit to `/issues/`, the launcher serves the built Astro site
with sample data. It sends a small set of operations to REST:ACT. With
shared restactd, your first save creates a private copy. Watch the Save row
as the browser sends your JavaScript and the server runs the new rule.
If the save succeeds but the result fails to load, retrying repeats only the GET.

Keep the launcher on loopback. The [hosting guide](ops/acorn/README.md)
covers the supervised service, Cloudflare settings and project revocation.
The [privacy page](https://restact.org/privacy/) explains temporary projects,
reader links and daily counts.

## Take a view to a local server

Under **What’s next?**, expand **Run this view locally**. Save the seven
sample records and the JavaScript for the current view. Both the guided and
live editors offer this step. Reader links have no access to the source.
The commands target a fresh restactd on loopback. Only the validated view
name goes into the commands. The JavaScript stays in its own file.

The first block creates the object, registers the function and requests
the IDs. Compare them with the result shown in Acorn. The second block
replaces the sample records in that local object and requests the same URL
again. For #122, change the dark theme’s age to 60 days. Its score should
rise to 144 and put #124 ahead of #123 without uploading new code.

## Run it

Use Node 24 and pnpm 12. Start in the website directory.

- **Guided walkthrough.** Install the website dependencies, then use `pnpm dev`.
  Preset edits stay in session storage. The browser never runs a visitor’s JavaScript.
- **Live demo with Rust.** Put `restact-js` and `restactd` beside the website
  checkout. The commands below assume Linux with worker confinement available.
- **Live demo with Hono.** Follow the alternative below the command block.
  You can skip the Rust checkout and build.

```sh
pnpm install --frozen-lockfile
pnpm build
(cd ../restact-js && pnpm install --frozen-lockfile)
(cd ../restactd && cargo build --locked --release -p restactd && scripts/build-js-runner.sh)
pnpm tracker
```

Open the printed loopback URL. Stop with Ctrl-C. Rust is the default. Follow the Rust project's bootstrap instructions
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

1. Open #122 and choose **Review the suggested rule**. Check the scoring change.
   **Edit full JavaScript** includes the sample record. To compare the raw
   responses, expand **Under the hood**, choose **Run original first**,
   then **Open JSON**. Leave that tab open. Expand **Share a read-only link**,
   create a link and open it in a private window.
2. Choose **Save change to server**. Refresh the JSON tab. In the reader window choose
   **Run again on the server**. The first two IDs change from 124, 123 to
   123, 124. **Restore previous rule** changes them back.
3. Under **What’s next?**, open #119 and implement it. This request
   defaults to a new view. **Save options** lets you change that choice.
   Choose **Add view on server**. The menu gains
   `firstIssues` from server discovery. The original view keeps its URL and
   rule. #114 gives another example. Edit the full function to try your own.
4. Revoke a reader link. Check that the old link no longer works on refresh.
   **Download views** saves the names and source of the saved views as JSON.
   Under **Edit full JavaScript**, **Download JS** saves the current draft.
   **End project** removes the project and its links.

Browsing, selecting an issue and drafting code leave the server alone. The
first run, share or save opens a session and runs the original rule. Saving
directly also sends the change and requests the new result. An editor can
resume a live session on reload. After five idle minutes or 20 minutes total,
the session and its links expire. A warning appears in the last minute.
Typing, editor requests and **Keep working** extend the idle deadline.
A reader refresh and the automatic deadline check leave it unchanged.
Drafts survive expiry in the open tab only. Save again to start over, or
download before reloading. When editing is full, the guided link opens a
separate tab so the visitor can retry their draft later.

For the Chromium checks set `PLAYWRIGHT_CORE` to the absolute path of Playwright
Core’s `index.mjs` and `CHROMIUM` to your browser executable. Run
`pnpm test:tracker` after a website build. Append a runtime name to test only
one. The restactd checks also test permissions on the host directly.
Set `SCREENSHOTS` to an existing directory to save screenshots.

## Invite a contributor

To let someone try the exercise from scratch, choose **Copy exercise link**
under **What’s next?** after completing it. It uses the configured demo URL and the
exercise number only. No project or reader session is needed to copy it.
If clipboard access is blocked, select the displayed address. A loopback
link works only on the same machine. To show a specific saved result, use
**Share a read-only link** to create a temporary reader link.

A fresh browser starts with the original ranking. In an active project or
guided tab, reopening an exercise looks for the exact suggested source,
including in views saved under another name. A match opens the result
without saving again, so **Restore previous rule** still works. If a
custom rule already uses the suggested name for #119 or #114, the editor
offers an unused name for the new view.

For a first-visit review, start at the homepage in a fresh browser profile.
Keep your own walkthrough in a different profile so the reviewer can make
the first change themselves.

## Follow a saved view into another app

After saving #122, choose **Run the triage bot** beside the JSON link.
Leave the guide open. Restore the rule in Acorn and
choose **Run the bot again** in the guide. The bot's headline should change
from the export bug to the dark theme. Try a second view to see its own
`/act/issues:…` URL.

Each run makes one GET in the same browser session. The link carries
only the view name and a page anchor. It selects that view in the current
project, so use the separate reader link when sharing with someone else.
The guide displays a labeled sample when opened directly. The downloadable
Node example uses the same headline function with two local issues.
Neither version posts to a chat service.

## Inspect the browser requests

In Developer Tools → Network, filter by `/act/`. A save sends the actual
JavaScript in `PUT /act/issues:priority/code`. A new view sends it in
`POST /act/modules?verb=issues:unanswered…`. Both are followed by a GET
to the selected view, such as `GET /act/issues:unanswered`. Its JSON body
supplies the list, including on a read-only visit. Switching views takes
one GET. The guided version makes no API calls.

A reader arriving without the editor sees the original order by votes
alongside the IDs returned by the shared function. The website can report a
change in order, but the IDs alone cannot tell it why the author chose that
order. Each rerun makes one GET with reader permissions. The link to try
editing opens the example in a separate tab without forwarding the reader
token. Expired and revoked links lead back to the original exercise.

The website only accepts the fixed upload options and exact issue paths.
It forwards each operation with its own runtime credentials. A write returns
updated editor metadata, including discovered views and previous source.
`POST /_issuetracker` opens or refreshes that metadata, checks or extends
the session deadline, manages sharing and ends a project. None of those
operations executes an issue view. The browser sends the read-only token
in an Authorization header. Hosted reads also send same-origin cookies.
This lets Cloudflare Access verify testers during a restricted trial.
The public demo requires no Access login. When an
Authorization header is present the launcher ignores editor cookies, even
for invalid or revoked reader links. Local reader requests omit cookies.
Keep tokens and cookies private when sharing network captures.

## What the launcher does

The default launcher starts one restactd process on demand. It uses strict
object binding and requires confined, per-invocation workers. The original
`issues` object and its priority function grant public read and execution.
Only the owner can change them. Visitors use distinct temporary subjects
even when running the same public example. Normal per-principal limits apply.

On the first save, the launcher creates a separate object with the same seven
issues and initial rule, then applies the edit. Only the new owner can change
the object or read and change its source. That project's reader can read the
issue data and run its views. The website maps a reader token to one view and
passes the corresponding identity to restactd. A link made before the first
save follows that session to the private copy. Other visitors keep seeing
the original. Expiry deletes the object and its bound verbs.

The browser sees a stable URL such as `/act/issues:priority`. The website
chooses the internal object and identities from an HTTP-only cookie or a
reader token. It checks the host, origin and request shape. Readers get
validated IDs. All display text comes from the fixed catalog. No runtime
credentials reach the browser. There is no general proxy to the engine.

The shared launcher allows 64 private copies, up to 320 sessions,
four concurrent operations on the shared host and 24 waiting.
An extra visitor can run the original even when all private copies are in use.
The comparison modes (`pnpm tracker restactd-dedicated` or
`pnpm tracker restact-js`) create a runtime per project on first use and retain
the three-project default. The public site
[checks live availability](ops/acorn/README.md#first-visits-during-an-outage)
before opening the selected exercise on the demo host. Explicit guided links,
reader links and existing views skip that check.

The UI handles only functions returning a unique subset of seven public IDs.
The service allows one view operation at a time per project,
six views each and 4 KiB of source per function. It reads exact definitions
and uses conditional creation and source edits when supported. Otherwise
the single writer compares the previous source. A view starts with owner
execution and gets a separate reader policy. Use synthetic code and data.
A runtime without private upload defaults may expose source during creation.

## Admission and overload

Without hosting settings, use the printed loopback URL. The launcher listens
on 127.0.0.1 in every mode. For local testing, `pnpm tracker` accepts the
settings below. On the VPS use the service template instead. Its launcher
requires explicit settings and loads the secret from a systemd credential.
Keep credentials outside the repository, client bundle, screenshots and logs.

| Variable | Meaning |
|---|---|
| `ACORN_PORT` | Optional fixed local TCP port for the tunnel. Omit for a free port. |
| `ACORN_PUBLIC_ORIGIN` | Exact HTTPS origin, such as `https://demo.example.org`, without a trailing slash. |
| `ACORN_TURNSTILE_SITE_KEY` | Public key for the configured hostname. |
| `ACORN_TURNSTILE_SECRET` | Corresponding server-side key for Siteverify. |
| `ACORN_GUIDED_ONLY` | Set to `1` and restart to serve the guided experience and refuse live operations. |

For hosted live sessions configure the origin and both keys together. Partial
configuration stops startup. Only shared restactd supports this mode. Keep
the HTTPS origin configured when switching a tunnel to guided-only mode.
Restarting ends every temporary project. The tunnel must preserve the public
Host and the browser's Origin. The site ignores forwarded host and IP headers.
Keep the actual runtime listener private. Route the entire demo hostname to
the launcher without shared caching. The HTML reflects session state. Keep
the static guided copy on restact.org independent of launcher outages.

The first run, share or save loads the [Turnstile widget](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/).
Before creating a session, the launcher checks the proof with
[Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/),
including the expected hostname and `acorn_open` action. Six checks can run at
once with a five-second verification timeout. A failure leaves the draft in
the open tab. The hosted editor gets a Secure, HttpOnly, SameSite=Strict
cookie. Static browsing, guided mode, existing sessions and reader links
skip verification.

The launcher enforces these limits in memory. Each bucket starts full
and refills continuously. Reader traffic has a separate allowance so a reader
cannot spend the editor's per-session budget.

| Operation | Initial burst | Refill per second |
|---|---:|---:|
| All valid live requests except ending a session | 180 | 60 |
| New session attempts across the launcher | 24 | 2 |
| Editor operations per session | 30 | 5 |
| Saves and new views per session, also charged as editor operations | 16 | 1 |
| Reader calls per session across all its links | 15 | 3 |

One launcher admits four concurrent operations and queues up to 24 for at
most four seconds. Session status, extensions and ending a project bypass
that queue. The server returns 429 for a depleted bucket or 503 for live
capacity problems with `Retry-After` in seconds. Wait and retry explicitly.
If a write succeeded but its result GET failed, **Request the saved result
again** sends only a GET. A connection failure during the write can leave
the outcome unknown. Download the draft and inspect the saved view before
sending another edit.

If shared restactd exits, the website invalidates all projects and links.
A new admission can start a fresh host after a delay of one second, doubling
on repeated early failures up to 30 seconds. The website never replays
uploads. An editor who still has the page open can download the last saved
views known to that tab when it detects expiry. The unsaved draft remains in
the form. Reloading loses this local copy. This recovery covers the shared
child process. Use external supervision for the launcher itself.

After a build, run `pnpm test:admission` and `pnpm test:tracker`. The tests
simulate Turnstile without sending proofs to Cloudflare. They cover admission
failures, queue deadlines, independent reader limits, guided-only mode,
anonymous probes and operator revocation during an active read.
The browser test stops its own disposable host and checks draft recovery,
a new save and invalidation of the old link. Repeat with the actual hostname,
keys and tunnel in a private environment before public access.

## Measure a local hosting trial

The Rust launcher creates a private, temporary compile cache for the lifetime
of the launcher. One host compiles the pinned JavaScript runner on the first
open. Concurrent arrivals wait for that host to start. In dedicated mode,
later hosts can use the same cached image. Shutdown removes the cache. Run
only one version of the host and runner in a launcher.

Build the site and both runtimes as above. Use a release build and a matching
runner for Rust. Use the Node worker pool for the local restact-js comparison.
The pool lives inside the launcher and shares its address space. The Rust host
uses separate processes with required worker confinement. A resource cap over
the whole test does not provide isolation between visitors.

On a Linux machine with cgroup v2, a systemd user manager, CPUs 0–3 available
and Node 24 on PATH, run from the site directory. The wrapper accepts the same
environment settings as the launcher. Each command starts a fresh service with
four CPUs, 3 GiB of RAM, no swap, 512 tasks and a 150-second timeout. These are
test limits. The benchmark disables the launcher's rate buckets so it can
measure saturation. It still uses the bounded execution queue and the project
cap. The last argument sets the number of active clients. For
example, the second command creates 128 saved projects in batches of eight,
then has eight clients edit, read and share while the remaining 120 sit idle.

```sh
bash scripts/tracker/measure.sh restactd 64 warm 4
bash scripts/tracker/measure.sh restactd 128 warm 8
bash scripts/tracker/measure.sh restactd-dedicated 3 cold
for count in 1 3 8 16; do
  for mode in restactd-dedicated restact-js; do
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
- On shared restactd, `ms.firstSave` includes creating the private object
  and retrieving the first changed result. `memory.idle` samples the group
  500 ms after everyone has saved. `memory.open` precedes those copies.
- Each active editor saves six times, alternating the two rankings, and checks the
  result. `ms.saveToResult` includes the PUT and GET. `ms.reader` measures
  a separate read-only request without the editor cookie. Each editor also
  adds an unanswered view. `readsPerSecond` covers a separate burst of 20
  reads per project with one outstanding request per project.
- The first excess save (or open in dedicated modes) must receive 503
  while the guided page stays available.
  One looping function must fail, other readers must get the right answers,
  and the editor must be able to recover. Ending all projects must release
  slots and delete private projects. A replacement must see the original order.
  Shutdown must remove the cache and leave no child processes.
- `memory` reports cgroup MiB and task counts at checkpoints. `peak` is
  cumulative, including the first compilation. `current` includes file cache.
  `ended` samples 500 ms after ending the batch. The Node heap and allocator
  can retain memory. A longer test with repeated arrivals and expiry is
  needed to assess steady state. `openCpuMs` and `workCpuMs` are total
  cgroup CPU milliseconds for opening and for the edit/reader loop.
  `pressure` samples host-wide CPU pressure (10-second average) at both ends.

### Shared host trial, December 24, 2026

[Three exploratory runs](scripts/tracker/measurements/2026-12-24-shared.csv)
used the same Rust build and resource limits as the dedicated runs below.
Each row is one warm run. The first save creates a copy. Both save columns
include the result GET. All latencies are 95th percentiles.

| Saved projects | Active clients | Idle group | Peak group | First save | Later saves |
|---:|---:|---:|---:|---:|---:|
| 8 | 4 | 85 MiB | 145 MiB | 487 ms | 436 ms |
| 64 | 4 | 121 MiB | 179 MiB | 580 ms | 521 ms |
| 128 | 8 | 153 MiB | 218 MiB | 1,066 ms | 972 ms |

The host was under heavy CPU pressure, especially for the last run.
These runs establish that 128 independent saved projects worked together
with eight active clients. They do not measure 128 simultaneous executions.
The group still held 167 MiB half a second after deleting the 128 projects.
Test repeated arrivals, cleanup and longer idle periods before sizing a VPS.

### Repeated arrivals and expiry

Run this from the website root with the same Linux setup. The wrapper allows
up to eight minutes for this test. It uses the pinned restactd filesystem
layout to count objects and measure allocated blocks under `data/store`.

```sh
bash scripts/tracker/measure.sh restactd 20 turnover 4
```

Four editors keep saving and checking the result through a separate reader.
Each of twelve waves adds 16 fresh editors. At capacity, one more visitor
can run the public example but gets 503 on save. The test shortens the idle
timeout to ten seconds. It checks each expired editor session and reader
link for 410, admits a replacement, then checks that the store contains
only the public object and the four active projects. Ending those projects
must leave just the public object. Shutdown must remove the temporary store
and cache and leave no worker processes.

[The twelve waves](scripts/tracker/measurements/2026-12-24-turnover.csv)
completed with 192 expired editors and 192 expired reader links. The four
continuing editors completed 340 save and reader checks. After each cleanup,
the restactd process occupied 74.1–74.7 MiB of resident memory. The website
and synthetic clients shared one Node process. Its resident size grew from
143 MiB after the first wave to 231 MiB after wave six and 233 MiB after
wave twelve. Measure them separately on the VPS. Process RSS counts shared
pages differently from the cgroup, so the figures cannot be added together.

The whole cgroup peaked at 289 MiB. Store allocation grew from 1,520 to
1,544 KiB. All object counts returned to the expected values. The trial
lasted about three minutes with accelerated expiry. Repeat for longer on
the intended host and check storage growth across many more waves.

### Earlier dedicated host measurements, December 24, 2026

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

## Operating the public demo

On a new host, keep access private until the tunnel and verification flow
pass the [launch checklist](ops/acorn/README.md#launch-checklist).
Keep service-level CPU, memory, process, log and disk limits and edge
limits for repeated admissions and abusive traffic. The in-process buckets
cover this launcher and its temporary sessions. They do not track a person
across new sessions or protect the network. Verify private upload defaults
and permissions on the chosen build. Exercise crash cleanup, operator
revocation and abuse reporting. Measure sustained load from another machine.
Use the [daily report](ops/acorn/README.md#optional-daily-usage-report)
to check how many sessions reached a save. It counts sessions by start
day, so one person may contribute more than once.
