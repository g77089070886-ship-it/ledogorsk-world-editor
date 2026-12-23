#!/bin/sh
set -eu
BASE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if command -v open >/dev/null 2>&1; then
  open "$BASE/index.html"
else
  xdg-open "$BASE/index.html"
fi
