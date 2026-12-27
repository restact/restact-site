# Friday Game Club

The club played Kites last time. Can you get the site to suggest something
different for four players?

Open [Game night](/club/). Choose **Edit rule**, **Skip the last game**, then
**Apply in this tab**. You should see Red Moon on its own.

The static site offers two preset changes. It remembers your choices in
this tab and never runs the source code. Close the tab to start over.
The tutorial at `/club/build/` shows the JavaScript and HTTP requests.
To try your own code, start the live editor below.

## Run a live club on your computer

Use Node 24 and pnpm 12. Keep the three projects in sibling directories. The website folder
can have any name. The site still builds independently of the servers.

1. In `../restact-js`, run `pnpm install --frozen-lockfile`. Both modes use its
   local JWT library. For the Hono version also build the pinned JavaScript runner with `pnpm build`.
2. For the default Rust version, in `../restactd` run `cargo build --release --locked -p restactd`
   and `scripts/build-js-runner.sh` on Linux with Landlock available. Use the matching Rust runner.
3. In this website checkout, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm club
```

Open the printed single-use editor URL on this computer. It sets a session cookie and redirects to
`/club/`. Other sessions see the guided demo unless you share a reader link. Stop with Ctrl-C
and restart for a fresh club. Save your work with **Download JS** before stopping.

To try the same site on restact-js, use `pnpm club restact-js`. The `RESTACT_JS` checkout and
`RESTACTD_BIN` executable paths can be overridden. Set `RESTACT_JS_RUNNER_WASM` to override the Rust QuickJS
component. The Node version sends requests through Hono's in-process Fetch interface under
`/restact`. The Rust version launches a disposable loopback host with a temporary filesystem
store, process isolation, required confinement and a two-invocation limit.

## Check the experience

1. Start at four players. Expect Kites and Red Moon. Create a read-only
   link and open it in a separate browser profile. Leave it open.
2. In the editor, choose **Edit rule**, **Skip the last game**, then **Save change to server**.
   Refresh the existing reader tab. Only Red Moon remains.
3. Add a second rule. Check that four plus one returns Kites and **Player count** still returns
   Red Moon. Each rule has a separate preview. Revoke one and reload it.
4. On **Player count**, change the recorded game to Red Moon. Kites comes back.
   Restore the previous rule. Both games return and the record still says Red Moon.

For the automated version, set `PLAYWRIGHT_CORE` to the absolute path of Playwright Core’s
`index.mjs` and `CHROMIUM` to a Chromium binary. Run `pnpm test:club` after a website build.
Pass one runtime name to test only that runtime. The restact-js run includes the guided mobile
demo. Set `SCREENSHOTS` to an existing folder for review images.

## Deployment boundary

Deploy only the static `dist/` as before. Keep the optional launcher on loopback.
It assumes one trusted local user, one editor, two fixed functions, synthetic data and a fresh
store. It does not implement public enrollment, tenancy, quotas or time-based expiry.
A reader link grants read access to one rule until revoked or stopped. The server checks the
viewer separately from the editor, accepts only known unique game IDs, and returns a fixed
message on bad output. The site exposes no general REST:ACT proxy.

The editor reads the exact local definition. Where advertised, creation uses `If-None-Match: *`
and edits and restores use the source ETag with `If-Match`. Otherwise the launcher serializes
edits and compares the previous source to catch stale tabs. This cannot protect against another
writer on the runtime. Uploading starts with owner execution, then the launcher sets a reader
policy. Source can be exposed during creation on a host without private defaults. Use sample code
only. Never give the browser a runtime credential.

For a public trial, first measure the Rust host under a memory cap, test independent workspaces
and cleanup, and implement the admission and abuse controls in the experience plan. Keep the
guided demo available when admission is closed. The JS mode here uses worker threads and makes
no claim about multi-tenant isolation or relative production capacity.
