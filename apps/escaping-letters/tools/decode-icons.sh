#!/usr/bin/env bash
# Icon binaries are stored as base64 text (public/icons/*.b64) because the
# GitHub connector used by Muse cannot push binary files. Vite copies the
# .b64 files into dist/icons; this decodes them in place after the build.
# Usage: bash tools/decode-icons.sh [icons-dir]  (default: dist/icons)
set -euo pipefail
cd "$(dirname "$0")/.."
DIR="${1:-dist/icons}"
for f in "$DIR"/*.b64; do
  [ -e "$f" ] || continue
  base64 -d "$f" > "${f%.b64}"
  rm "$f"
  echo "decoded ${f%.b64}"
done
