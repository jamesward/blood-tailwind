#!/usr/bin/env bash
# Moves the port to another Tailwind CSS release: fetches it, regenerates everything made from it,
# and shows what changed in Tailwind's compiler since the version the port is of. Run from the repo
# root:
#
#   tools/update-tailwind.sh            # the latest release
#   tools/update-tailwind.sh 4.4.0      # a given one
#
# Needs git, Node (npm) and Python 3. Work goes in $WORK (default /tmp/tailwind-update). After it:
# 1. Port the changes it lists (`git diff` of packages/tailwindcss/src, in $WORK/src) into the
#    `.blood` files that port each TypeScript file (their first lines name them).
# 2. Run `blood test`: the golden tests show, byte for byte, what's still different.
# Tests that hold Tailwind's output inline (`*_tests.blood` ported from Tailwind's tests) have the
# version in their license comment; this script updates it.
set -euo pipefail

old=$(sed -n 's/.*pub fn tailwind.version() -> str { "\(.*\)" }.*/\1/p' stylesheets.blood)
new=${1:-$(npm view tailwindcss version)}
work=${WORK:-/tmp/tailwind-update}
echo "Tailwind CSS $old -> $new (work in $work)"

mkdir -p "$work"
# the npm package: its stylesheets and compiled compiler
rm -rf "$work/pkg" && mkdir -p "$work/pkg"
(cd "$work/pkg" && npm pack --silent "tailwindcss@$new" >/dev/null && tar -xzf tailwindcss-*.tgz)
pkg="$work/pkg/package"
# the source, at the release's tag, for the TypeScript the port follows
if [ ! -d "$work/src/.git" ]; then git clone -q https://github.com/tailwindlabs/tailwindcss.git "$work/src"; fi
git -C "$work/src" fetch -q --tags
git -C "$work/src" checkout -q "v$new"
# Lightning CSS: the version Tailwind's workspace pins
lightning=$(sed -n "s/^  lightningcss: \(.*\)$/\1/p" "$work/src/pnpm-workspace.yaml")
npm install --silent --prefix "$work/lightningcss" "lightningcss@$lightning" >/dev/null

python3 tools/vendor.py "$pkg" "$work/src"
python3 tools/legacy_theme.py "$work/src"
NODE_PATH="$work/lightningcss/node_modules" node tools/golden.cjs "$pkg"
if [ "$old" != "$new" ]; then
  grep -rl "tailwindcss v$old" --include='*_tests.blood' . | xargs -r sed -i "s/tailwindcss v$old/tailwindcss v$new/g"
  echo
  echo "What changed in Tailwind's compiler, v$old..v$new (port these):"
  git -C "$work/src" diff --stat "v$old" "v$new" -- packages/tailwindcss/src ':!*.test.ts' ':!*.bench.ts' ':!*__snapshots__*'
fi
echo
echo "Lightning CSS $lightning. Now: blood test"
