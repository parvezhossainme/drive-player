#!/usr/bin/env bash
# Rebuilds the vendored Plyr + Google Drive player from a pinned fork commit.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="https://github.com/raigon-pawa/plyr-gdrive-support.git"
COMMIT="6112c039083d0c99667ca45d74d16902c70ec3c2"
PNPM="npx --yes pnpm@12.4.2"
TMP="$(mktemp -d)"

cleanup() {
  rm -rf "$TMP"
}
trap cleanup EXIT

echo "Cloning $REPO at $COMMIT"
git init -q "$TMP"
git -C "$TMP" remote add origin "$REPO"
git -C "$TMP" fetch -q --depth 1 origin "$COMMIT"
git -C "$TMP" checkout -q FETCH_HEAD

echo "Building the player"
(
  cd "$TMP"
  $PNPM install --frozen-lockfile
  $PNPM build:player
)

mkdir -p "$ROOT/src/vendor/plyr"
cp "$TMP/dist/plyr.mjs" "$ROOT/src/vendor/plyr/plyr.mjs"
cp "$TMP/dist/plyr.css" "$ROOT/src/vendor/plyr/plyr.css"
cp "$TMP/LICENSE.md" "$ROOT/src/vendor/plyr/LICENSE.md"

echo "Fetching mp4box 0.5.4"
(
  cd "$TMP"
  npm pack mp4box@0.5.4 --silent >/dev/null
  tar -xzf mp4box-0.5.4.tgz
)
mkdir -p "$ROOT/public/vendor/mp4box"
cp "$TMP/package/dist/mp4box.all.min.js" "$ROOT/public/vendor/mp4box/mp4box.all.min.js"
cp "$TMP/package/LICENSE" "$ROOT/public/vendor/mp4box/LICENSE"

echo "Done. Vendored player assets are in src/vendor/plyr and public/vendor/mp4box."
