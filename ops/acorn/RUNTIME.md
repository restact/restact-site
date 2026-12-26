# Rehearse server-side edits before connecting Cloudflare

Start once the [guided service](PRIVATE.md#stage-and-verify) works on loopback.
You can do this while waiting for domain access. The rehearsal uses a separate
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

## Prepare a future live configuration

After the tests pass, set `base` to the printed path on the VPS. Verify the
candidate again and record the runner digest for `/etc/restact/acorn.env`.

```bash
(cd "$base" && sha256sum --quiet -c SHA256SUMS && cat VERSIONS)
```

For the [private live trial](README.md#3-enable-a-private-live-trial), copy the
reviewed [live template](live.conf.example) from the website repository. Replace
each `@RELEASE@` with the same absolute path. This keeps the website, host,
component and signer together. Removing the drop-in restores the original guided
working directory on restart. Keep the last working release until rollback has
been tested. Never delete a directory referenced by a running or configured unit.
