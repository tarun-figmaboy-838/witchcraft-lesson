#!/usr/bin/env bash
# Builds the playable demo — Willa's Potion Café with this lesson in it — into ./dist.
# Vercel runs it for this repository (vercel.json); it also works locally: bash integration/build-demo.sh
#
# 1. Fetches the game (tarun-figmaboy-838/witchcraft) at the commit the lesson was built on.
# 2. Copies the lesson's own files (src/, public/, tests/, docs/) into it.
# 3. Applies integration/game-changes.patch (the game-side hooks).
# 4. Installs the game's packages and builds it.
set -euo pipefail

GAME_REPO="tarun-figmaboy-838/witchcraft"
GAME_COMMIT="4ae7b5e049b3c4a9ba07e9ed00a4d816eb4e9614"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$ROOT/.game"

rm -rf "$WORK" "$ROOT/dist"
mkdir -p "$WORK"

echo "→ Fetching the game at ${GAME_COMMIT:0:7}"
curl -fsSL "https://codeload.github.com/$GAME_REPO/tar.gz/$GAME_COMMIT" | tar -xz -C "$WORK" --strip-components=1

echo "→ Adding the lesson"
for dir in src public tests docs; do
  cp -R "$ROOT/$dir/." "$WORK/$dir/"
done

echo "→ Applying the game-side changes"
if command -v git >/dev/null 2>&1; then
  # The ceiling keeps git from finding this repository's own .git (it would then patch only paths
  # under the current folder and skip the rest without a word).
  (cd "$WORK" && GIT_CEILING_DIRECTORIES="$ROOT" git apply --whitespace=nowarn "$ROOT/integration/game-changes.patch")
elif command -v patch >/dev/null 2>&1; then
  patch -d "$WORK" -p1 --forward --silent < "$ROOT/integration/game-changes.patch"
else
  echo "Neither git nor patch is available to apply integration/game-changes.patch" >&2
  exit 1
fi

echo "→ Installing and building"
cd "$WORK"
npm ci --no-audit --no-fund
npm run build

mv "$WORK/dist" "$ROOT/dist"
echo "✓ Built the demo into dist/"
