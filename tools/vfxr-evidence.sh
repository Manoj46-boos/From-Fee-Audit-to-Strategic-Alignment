#!/bin/bash
# VFX round evidence capture — BEFORE pass (and AFTER pass via PASS=AFTER).
# Usage: PASS=AFTER bash tools/vfxr-evidence.sh
# Frames dump at deterministic --scene/--nth/--frac specs (identical for both
# passes), so every BEFORE/AFTER pair judges the same scene at the same
# narrative position on the estimated clock.
set -u
cd "$(dirname "$0")/.."
PASS="${PASS:-BEFORE}"
OUT="evidence3"
FD="node tools/frame-dump.mjs"
dump () { # dump <outname> <args...>
  local name="$1"; shift
  echo "--- $name"
  $FD "$@" --out "$OUT/${PASS}_${name}.png" 2>&1 | grep -E "saved|Error|error" | head -3
}
dumpfeed () { # with the 320 twin
  local name="$1"; shift
  echo "--- $name (+feed)"
  $FD "$@" --feed --out "$OUT/${PASS}_${name}.png" 2>&1 | grep -E "saved|Error|error" | head -3
}

# QC-01 · the held card's value (hook-value hero host, holdCard prop)
dump QC-01_hook-value --scene host --nth 1 --frac 0.50
# AD-01/R3 · rest arms on three host scenes
dump AD-01_c3indep --scene host --nth 11 --frac 0.60
dump AD-01_c5trail --scene host --nth 18 --frac 0.50
dump AD-01_c6close --scene host --nth 23 --frac 0.50
# DV-01/R2 · the thesis pair
dumpfeed DV-01_gapBars --scene gapBars --nth 0 --frac 0.85
# DV-02/R2 · the declining trend
dump DV-02_trendBars --scene trendBars --nth 0 --frac 0.80
# R2 · the standards pair
dump R2_standardCompare --scene standardCompare --nth 0 --frac 0.80
# AN-01/R1 · the cameo hand (frame + clip made separately)
dump AN-01_caseFile --scene caseFile --nth 0 --frac 0.30
dump AN-01_waterfall --scene waterfall --nth 0 --frac 0.30
# AN-02/R1 · the hold-event scheduler sites
dump AN-02_checklist --scene checklistPlate --nth 0 --frac 0.72
dump AN-02_costStack --scene costStack --nth 1 --frac 0.50
dump AN-02_redFlags --scene redFlags --nth 0 --frac 0.50
dump R1_renewalBrief --scene renewalBrief --nth 0 --frac 0.50
# AN-03 · the gesture aim
dump AN-03_hook-promise --scene host --nth 5 --frac 0.45
dump AN-03_hook-value --scene host --nth 1 --frac 0.35
# AN-04/R4 · reaction close-ups
dump AN-04_hook50k --scene statPlate --nth 0 --frac 0.40
dump AN-04_c2case --scene caseFile --nth 0 --frac 0.58
dump AN-04_c6flags --scene redFlags --nth 0 --frac 0.62
dump AN-04_c7doors --scene fourDoors --nth 0 --frac 0.45
# ED-01 · the c4-open trio
dump ED-01_c4open-a --scene host --nth 13 --frac 0.50
dump ED-01_c4open-b --scene host --nth 14 --frac 0.50
dump ED-01_c4open-c --scene host --nth 15 --frac 0.50
# ED-02 · the 26.4s checklist hold (early + late)
dump ED-02_c6check-early --scene checklistPlate --nth 2 --frac 0.30
dump ED-02_c6check-late --scene checklistPlate --nth 2 --frac 0.85
dump ED-02_c6check-splitB --scene checklistPlate --nth 3 --frac 0.50
# CD-01/R5 · the single-cast scenes
dump CD-01_c2sbl --scene host --nth 9 --frac 0.50
dump CD-01_c6flags --scene redFlags --nth 0 --frac 0.40
# QC-02/R6 · the six chapter cards (+1.1s into the 2.1s ceremony)
# card times are computed per clock (BEFORE 108598/240166/373680/495692/628425/724290
# · AFTER 108598/240166/373680/495692/628425/724815) — +1.1s into the 2.1s ceremony
CARDS="${CARDS:-108598 240166 373680 495692 628425 724290}"
i=1
for cs in $CARDS; do
  t=$((cs+1100))
  echo "--- QC-02_card$(printf %02d $i) @$t"
  $FD --at $t --out "$OUT/${PASS}_QC-02_card$(printf %02d $i).png" 2>&1 | grep -E "saved|Error" | head -2
  i=$((i+1))
done
# QC-03/R7 · the end screen
dump QC-03_endScreen --scene endScreen --nth 0 --frac 0.50
# TY-01 · the caption pill
dump TY-01_pill --scene gapBars --nth 0 --frac 0.50
# DV-03/R8 · the money chain (+feed)
dumpfeed DV-03_moneyFlow --scene moneyFlow --nth 0 --frac 0.80
# AD-02 · figure-frame grain measure frame
dump AD-02_grain --scene host --nth 11 --frac 0.60
# AD-03 · the converging rooms (report rows 3-4 = the steel ch4 + slate ch5)
dump AD-03_ch4room --scene host --nth 13 --frac 0.50
dump AD-03_ch5room --scene host --nth 18 --frac 0.50
# SB-01 · the cold-open P&L (+feed)
dumpfeed SB-01_invoiceHook --scene invoiceHook --nth 1 --frac 0.85
# SB-02/QC-04 · the payoff frame and the plated hero
dump SB-02_fourDoors --scene fourDoors --nth 0 --frac 0.90
dump QC-04_statPlate --scene statPlate --nth 0 --frac 0.50
echo "=== $PASS pass complete ==="
