#!/bin/bash
# Build on Linux after pnpm verify. Optional argument is the local release archive.
set -euo pipefail
umask 077
archive=${1:+$(realpath -- "$1")}
cd -- "$(dirname -- "$0")/../.."
if [[ -n $(git status --porcelain --untracked-files=no) ]]; then
  echo 'Commit tracked website changes before recording a revision.' >&2
  exit 1
fi
tag=v0.1.0-rc.2
name=restactd-full-$tag-x86_64-unknown-linux-gnu
digest=36b4af0f68173be2b76609d0d3e1e8d4165ad331b3f74e29273f39f11bee8b72
runner=06e834111bd53e00b858bef51b92386cbdf18a05129bf09ac6cd10ee82b1ed73
js=7cbdfeaaaaad17c92daf800092145e7173016d0d
integrity='mk93iX+xGxYGLrE4ClUZQ7ejfBIr6BO8ZZJ0/sFHlMAA1lJJRkVTN1eOOf+OWHvX6d0yEAixxyPOE7P6oZhOEg=='
work=$(bash ops/acorn/pack-guided.sh)
out=$work/runtime
core=$work/restact-js/packages/core
mkdir -p "$out" "$work/engine" "$core/node_modules/jose"
if [[ -z $archive ]]; then
  gh release download "$tag" --repo restact/restactd -p "$name.tar.gz" --dir "$work" >&2
  archive=$work/$name.tar.gz
fi
echo "$digest  $archive" | sha256sum -c - >&2
gh attestation verify "$archive" --repo restact/restactd --deny-self-hosted-runners >&2
tar -xzf "$archive" -C "$work" "$name/bin/restactd" "$name/share/restactd/runners/js_runner.wasm" \
  "$name/LICENSE" "$name/THIRD-PARTY-LICENSES.txt"
cp "$work/$name"/{bin/restactd,share/restactd/runners/js_runner.wasm,LICENSE,THIRD-PARTY-LICENSES.txt} "$work/engine/"
echo "$runner  $work/engine/js_runner.wasm" | sha256sum -c - >&2

# Only the JWT signer is used from the JavaScript workspace in restactd mode.
git -C ../restact-js show "$js:packages/core/package.json" > "$core/package.json"
node -e "require('node:assert/strict').equal(require(process.argv[1]).dependencies.jose,'6.3.1')" "$core/package.json"
git -C ../restact-js show "$js:pnpm-lock.yaml" | grep -F "sha512-$integrity" >/dev/null
curl --proto '=https' --max-time 60 -fsS https://registry.npmjs.org/jose/-/jose-6.3.1.tgz -o "$work/jose.tgz"
[[ $(openssl dgst -sha512 -binary "$work/jose.tgz" | base64 -w0) == "$integrity" ]] || { echo 'Unexpected jose package' >&2; exit 1; }
tar -xzf "$work/jose.tgz" -C "$core/node_modules/jose" --strip-components=1
cp scripts/tracker/{admission.test,permissions,bench,turnover}.mjs "$work/site/scripts/tracker/"
cp ops/acorn/{check-runtime.sh,check-recovery.mjs} "$work/"
cp ops/acorn/stage-runtime.sh "$out/"
cd "$work"
printf 'restactd %s\narchive %s\nrunner %s\nrestact-js %s\njose 6.3.1\nwebsite %s\n' \
  "$tag" "$digest" "$runner" "$js" "$(cat site/REVISION)" > VERSIONS
files=(site engine restact-js VERSIONS check-runtime.sh check-recovery.mjs)
if [[ -n $(find "${files[@]}" ! -type d ! -type f -print -quit) ]]; then
  echo 'Unexpected file type in runtime bundle' >&2
  exit 1
fi
find "${files[@]}" -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS
tar -czf "$out/runtime.tar.gz" "${files[@]}" SHA256SUMS
cd "$out"
sha256sum runtime.tar.gz stage-runtime.sh > runtime.sha256
sha256sum runtime.sha256 >&2
echo "$out"
