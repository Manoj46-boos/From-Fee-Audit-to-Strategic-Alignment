#!/bin/bash
# capture-evidence.sh — BEFORE/AFTER evidence pack per the visual-audit report.
# Usage: capture-evidence.sh BEFORE|AFTER
set -e
cd /home/z/my-project/work/From-Fee-Audit-to-Strategic-Alignment
PHASE="$1"
EV="/home/z/my-project/work/From-Fee-Audit-to-Strategic-Alignment/evidence"
mkdir -p "$EV"
FD() { node tools/frame-dump.mjs --out "$EV/${PHASE}_$1.png" "${@:2}" >/dev/null 2>&1 && echo "  $PHASE_$1.png"; }

echo "== S-1 source-line occlusion (hook-50k 0.0-6.6s) =="
FD S1_hook50k_5.0s --at 5000
FD S1_hook50k_4.0s --at 4000

echo "== S-3 corner-parked point (hook-50k 2.6s) =="
FD S3_hook50k_2.6s --at 2600

echo "== S-2 perch hover (hook-value sit 26-43s; c3-independent; c3-protected) =="
FD S2_hookvalue_45.5s --at 45500
FD S2_c3indep_283.6s --at 283600
FD S2_c3protected_342.6s --at 342600

echo "== S-4 quote-host stalls (c2-sbl 188-207s) =="
FD S4_c2sbl_197.6s --at 197600
FD S4_c2sbl_205.6s --at 205600
node tools/evidence-clip.mjs --from 194000 --to 212900 --out "$EV/${PHASE}_S4_c2sbl_clip.mp4" 2>&1 | tail -1

echo "== S-5 mitten hands at hero scale (c4-open reaction 375s; endScreen wave 820s) =="
FD S5_c4open_380.6s --at 380600
FD S5_endscreen_825.6s --at 825600

echo "== S-6 empty entrances (statPlate 0.1s; caseFile f=0.02) =="
FD S6_statPlate_0.1s --at 100
FD S6_caseFile_175.6s --at 175600

echo "== S-7 figure-free argument beats (gapBars 43-59s; bigLine 220-234s) =="
FD S7_gapBars_55.6s --at 55600
FD S7_bigLine_233.6s --at 233600

echo "== S-8 feed-first type (costStack 125s; checklistPlate 640s) =="
FD S8_costStack_130.6s --at 130600 --feed
FD S8_checklist_645.6s --at 645600 --feed

echo "== S-9 chapter tone (ch2 ~283s, ch4 ~430s, ch7 ~745s) =="
FD S9_ch2_288.6s --at 288600
FD S9_ch4_435.6s --at 435600
FD S9_ch7_750.6s --at 750600

echo "== S-10 mouth registers at face scale (c4-open 375s) =="
FD S10_c4open_381.6s --at 381600

echo "== U-10 satchel walk-in (costStack entry ~116s) =="
node tools/evidence-clip.mjs --from 120200 --to 126000 --out "$EV/${PHASE}_U10_satchel_entry.mp4" 2>&1 | tail -1

echo "== P-1 guard sweep (4s step over the film) =="
node tools/frame-dump.mjs --sweep 4000 --out-dir "$EV/guard-${PHASE}" > "$EV/${PHASE}_P1_guard-sweep.log" 2>&1 || true
tail -3 "$EV/${PHASE}_P1_guard-sweep.log"
echo "== P-1 targeted fourDoors (748s) =="
node tools/frame-dump.mjs --at 753600 --out "$EV/${PHASE}_P1_fourDoors_753.6s.png" --guard > "$EV/${PHASE}_P1_fourDoors.log" 2>&1 || true
grep -E "guard:|!!" "$EV/${PHASE}_P1_fourDoors.log" | head -20 || true
echo "done: $PHASE"
