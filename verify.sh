#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
node --test tests/*.test.mjs
node scripts/validate-catalog.mjs
node scripts/verify-browser.mjs
echo "All portfolio checks passed."
