# Rehearse server-side edits before connecting Cloudflare

Once the [guided service](PRIVATE.md#stage-and-verify) works on loopback, test
whether the VPS can run and save a rule. You don’t need domain access yet. The rehearsal uses a separate
release directory and temporary services. It never restarts the guided launcher,
changes the firewall, installs a live drop-in or uses a Turnstile credential.

## Build on Linux x86-64

Use a clean website checkout and a sibling `../restact-js` clone with the
commit in [pack-runtime.sh](pack-runtime.sh). Install the website dependencies
and use Node 24, pnpm, the GitHub CLI with [attestation verification](https://cli.github.com/manual/gh_attestation_verify),
curl, OpenSSL and GNU tools. Verify the SSH host key for the `demo-vps` alias.

```bash
unset PUBLIC_ACORN_LIVE
pnpm verify &&
bundle=$(bash ops/acorn/pack-runtime.sh) &&
remote=$(ssh demo-vps 'mktemp -d "$HOME/restact-runtime.XXXXXXXX"') &&
scp "$bundle"/{runtime.tar.gz,runtime.sha256,stage-runtime.sh} "demo-vps:$remote/" &&
printf 'Private directory on VPS: %s\n' "$remote"
```

The packer verifies the full Linux [RC.2 release](https://github.com/restact/restactd/releases/tag/v0.1.0-rc.2)
against a pinned SHA-256 and the repository's build attestation. To reuse a
download, pass its archive path as the first argument. Keep the binary and its
own JS component together. The launcher only needs `jose` for signing local
identities in this mode. The packer checks the pinned core manifest and lockfile,
verifies the npm archive and extracts it without running package scripts.
No source checkout, SSH material or environment file goes to the VPS.

## Check on the VPS

Review the scripts first. In the printed private directory, compare the first
line of output below with the digest printed by the local packer. Stop on any
difference. The transferred manifest by itself only detects corruption.

```bash
sha256sum runtime.sha256
```

```bash
sha256sum -c runtime.sha256 &&
sudo -v && (set -o pipefail; sudo bash ./stage-runtime.sh 2>&1 | tee rehearsal.log)
```

Record the printed candidate path, `VERSIONS`, Node version and test results.
Each run creates a new root-owned directory under `/opt/restact/releases/`.
A failed candidate stays inactive. To repeat the checks without installing
another copy, use `sudo bash "$base/check-runtime.sh"` with `base` set to that
candidate's absolute path.

Each test gets a separate temporary user, private loopback network and
512 MiB temporary filesystem. The service limits are three CPUs, 3 GiB of RAM
and 256 tasks. Keep worker confinement required. A pass covers

- Public sample reads, separate identities, first-save copies and deletion
- Admission, queueing, denial and revocation with simulated visitor verification
- Eight projects with up to four active clients in a warm run, including cleanup

The benchmark bypasses normal admission. Use it to catch regressions, never
as a public capacity estimate. A real visitor challenge, tunnel behavior and
sustained traffic still need the [private trial](README.md#launch-checklist).
Keep the guided service active until those prerequisites are in place.

## Upgrade an active live trial

**For the public service**, first check the [operator status](README.md#respond-to-a-report).
Plan an idle window. Rehearse the candidate while the current launcher
keeps serving visitors. Before switching, pause new arrivals, check the
status again and defer the switch if any sessions or private copies remain.
Keep the static guided exercise available. The stock command below runs
its own rehearsal and restarts without checking occupancy. The public
rollout used a separate operator script with idle checks and tunnel recovery.

The default staging command never changes the active service. To install
a website update during a private trial, review and transfer a fresh
bundle as above. Verify the manifest before running the following command
from its directory, with `origin` set to the current HTTPS origin.

**The restart ends all temporary projects and reader links.** Ask testers
to export any work first. This procedure keeps the existing Turnstile keys
and requires an unchanged engine, component and base service unit.

```bash
sudo bash ./stage-runtime.sh --upgrade-live "$origin"
```

The script checks the live origin, runs the candidate rehearsal and replaces
only the live drop-in. If the restart or probe fails, it attempts to restore
the previous release. A rollback cannot restore the sessions. Verify the
expected Access policy for the host. A private trial should require login.
For public service, check the [live handoff and guided fallback](README.md#first-visits-during-an-outage)
once arrivals resume. In either mode, save the rule, open a reader link in
another browser and confirm that the next scheduled monitor check passes.

## Check capacity before inviting more testers

On a quiet VPS, set `base` to the printed candidate path. Run the optional
suite using the reviewed script. For an older candidate, use the current
`check-runtime.sh` from the website repository as the script path. Leave
the candidate files and checksum manifest unchanged.

```bash
sudo -v && (set -o pipefail; sudo bash "$base/check-runtime.sh" --capacity "$base" 2>&1 | tee capacity.log)
```

The tests run one at a time under the same restrictions as the initial
rehearsal. Allow several minutes. The first two fill 64 private copies with
four and then eight active clients. Compare first-save and later save-to-result
latencies, read throughput, CPU pressure and peak group memory. Each run
checks that visitors can still run the original when all copies are in use.

The last run shortens idle expiry to ten seconds. Four editors keep working
while 16 other projects expire in each of 12 waves. Check that all 192
expired projects lose editor and reader access, new editors can save and
the store returns to five objects after each wave. Compare `storageKiB`
and `memory.reclaimed1` through `memory.reclaimed12` for growth. Test clients
are in the measured group. Repeat with regular admission and realistic
pauses through the protected hostname before raising limits.

## Check cold start and engine recovery

Use the same candidate path as above. For an older candidate, copy the
current `check-runtime.sh` and `check-recovery.mjs` into a separate private
directory together and point the command at that copy of the shell script.

```bash
sudo -v && (set -o pipefail; sudo bash "$base/check-runtime.sh" --recovery "$base" 2>&1 | tee recovery.log)
```

The temporary unit checks guided and live responses on private loopback,
rejects a mismatched Host, Origin and simulated challenge hostname, then
runs the original and ends that session. It checks that no private copy
or session remains. A second session saves the change for issue 122 and
reads it through a separate link. The test kills only the restactd child
it created, checks both credentials expire and saves again with a fresh
session. The replacement timing begins after the restart delay. Rehearse
a full service restart separately during the protected trial.

Before inviting testers, sign in and run the original once through the
protected hostname, then end the project. This pays the cold-start cost
once and tests the real challenge without leaving an edited project behind.
The anonymous probe never starts the engine. Repeat after a service restart.

## Prepare a future live configuration

After the tests pass, set `base` to the printed path on the VPS. Verify the
candidate again and record the runner digest for `/etc/restact/acorn.env`.

```bash
(cd "$base" && sha256sum --quiet -c SHA256SUMS && cat VERSIONS)
```

For [first activation](README.md#first-activation-from-guided-mode), use the
reviewed helper with the original [live template](live.conf.example). For a
manual installation, replace each `@RELEASE@` with the same absolute path.
This keeps the website, host,
component and signer together. Removing the drop-in restores the original guided
working directory on restart. Keep the last working release until rollback has
been tested. Never delete a directory referenced by a running or configured unit.
