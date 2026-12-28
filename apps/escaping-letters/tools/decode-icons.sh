#!/usr/bin/env bash
# Icon binaries are stored as base64 text (.b64) because the GitHub connector
# used by Muse cannot push binary files. Cloudflare Pages runs this as the
# build command; run it locally too after cloning to materialise the icons.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in icons/*.b64; do
  base64 -d "$f" > "${f%.b64}"
  echo "decoded ${f%.b64}"
done
