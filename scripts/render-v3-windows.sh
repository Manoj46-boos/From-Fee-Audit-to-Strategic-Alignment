#!/usr/bin/env bash
# render-v3-windows.sh — the visual review 2026-12 verification batch:
# the 12 production windows that cover every changed system, rendered
# through the production gate path (render-clip-premium.mjs — collision,
# title-edge, truncation, type-floor gates + the premium passes).
set -u
cd "$(dirname "$0")/.."
OUT=${OUT:-/tmp/v3win}
mkdir -p "$OUT"
run () { # name from_ms to_ms
  echo "=== $1  $2s → $3s ==="
  node scripts/render-clip-premium.mjs --from "$2" --to "$3" --no-audio --out "$OUT/$1.mp4" 2>&1 | tail -3
}
run w01_hook               0      35800
run w03_coststack          108000 136000
run w04_host_check_case    153400 206300
run w06_noteanatomy        340100 356400
run w07_waterfall_card3    368000 395300
run w08_twr_attr           451300 487200
run w09_strongweak_host    528700 560000
run w10_checklist_trend    605100 642300
run w12_green_card6_renew  738700 790000
run w13_doors_comment      789200 860000
run w14_closing_end        859400 885000
echo "ALL DONE"
