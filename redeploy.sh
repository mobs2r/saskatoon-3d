#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SRC="${SASKATOON_SRC:-/workspace/saskatoon-3d}"

if [[ ! -d "$SRC/web" ]]; then
  echo "Source game not found at $SRC/web" >&2
  exit 1
fi

# m20: pre-deploy gate (node --check + comment-swallow lint); SKIP_PREDEPLOY=1 to bypass in an emergency
if [[ "${SKIP_PREDEPLOY:-0}" != 1 ]]; then bash "$SRC/tools/predeploy.sh" "$SRC/web" || { echo "predeploy gate failed; not deploying" >&2; exit 1; }; fi

# rsync is not installed on this box; copy then drop files removed from source.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -a "$SRC/web/." "$tmp/"
# stamp a build id (versioned module/asset URLs) so returning players never run a stale cached mix
python3 "$SRC/tools/stamp_build.py" "$tmp"
python3 - "$tmp" "$ROOT/web" << 'PY'
import os, shutil, sys
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
# Copy or update files
for root, dirs, files in os.walk(src):
    rel = os.path.relpath(root, src)
    dest_root = dst if rel == os.curdir else os.path.join(dst, rel)
    os.makedirs(dest_root, exist_ok=True)
    for name in files:
        s = os.path.join(root, name)
        d = os.path.join(dest_root, name)
        shutil.copy2(s, d)
# Remove files and dirs that no longer exist in source
for root, dirs, files in os.walk(dst, topdown=False):
    rel = os.path.relpath(root, dst)
    src_root = src if rel == os.curdir else os.path.join(src, rel)
    for name in files:
        if not os.path.lexists(os.path.join(src_root, name)):
            os.remove(os.path.join(root, name))
    if not os.path.isdir(src_root) and os.path.abspath(root) != os.path.abspath(dst):
        if not os.listdir(root):
            os.rmdir(root)
PY

cd "$ROOT"
if [[ ! -d .git ]]; then
  echo "Not a git repo: $ROOT" >&2
  exit 1
fi

git add -A web server.js redeploy.sh
if git diff --cached --quiet; then
  echo "No web/ changes to deploy."
  exit 0
fi

git commit -m "Sync web/ from local snapshot $(date -Iseconds)"
git push origin HEAD
echo "Pushed. Railway will redeploy from GitHub."
