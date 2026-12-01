#!/bin/bash
# scripts/render-chunk.sh — render ONE missing video chunk (foreground-safe).
# Usage: bash scripts/render-chunk.sh [workdir]
set -u
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
OUT="${1:-/home/z/my-project/film}"
mkdir -p "$OUT"
CHUNK_MS=55000
# Total from the FRESH timeline (content-keyed TTS cache, same construction
# render-clip uses) — never from a cached manifest that can predate a script
# pacing change.
TOTAL=$(node -e "
const path=require('path');const fs=require('fs');const crypto=require('crypto');
const {execSync}=require('child_process');
const B=path.resolve('.render-check-build');
if(!fs.existsSync(B+'/timeline.js')){execSync(['node_modules/.bin/tsc',...['theme','easing','effects','particles','stickman','stickman-v2','charts','textfx','scene-context','scene-props','scale-law','scenes-suite','scenes-audit','analytics','script-data','timeline','director','thumbnail','shorts','beds','audio'].map(f=>'src/lib/engine/'+f+'.ts'),'--outDir',B,'--module','commonjs','--moduleResolution','node','--target','es2022','--skipLibCheck','--esModuleInterop','--resolveJsonModule'].join(' '),{stdio:'inherit'});}
global.document={createElement:()=>null};global.OffscreenCanvas=class{constructor(){}};
const {SCRIPT}=require(B+'/script-data.js');
const {splitSentences}=require(B+'/easing.js');
const {buildTimeline}=require(B+'/timeline.js');
const VS={neutral:{rate:0,pitch:0},calm:{rate:-6,pitch:0},urgent:{rate:6,pitch:1},reveal:{rate:-10,pitch:-2},quote:{rate:-2,pitch:3}};
const lines={};
SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{const st=VS[b.voStyle??'neutral']??VS.neutral;splitSentences(b.vo).forEach((t,si)=>{const v=b.voice??'en-GB-RyanNeural';const r=-4+st.rate;const p=st.pitch;const k=crypto.createHash('sha1').update(v+'|'+r+'|'+p+'|'+t).digest('hex').slice(0,24);const mp3='.render-assets/tts/'+k+'.mp3';if(!fs.existsSync(mp3))throw new Error('missing TTS '+ci+'-'+bi+'-'+si);const d=parseFloat(execSync('ffprobe -v error -show_entries format=duration -of csv=p=0 \"'+mp3+'\"').toString().trim())*1000;lines[ci+'-'+bi+'-'+si]={durationMs:Math.round(d),words:[]};});}));
console.log(Math.ceil(buildTimeline({lines},30).durationMs/1000));")
N=$(( (TOTAL + CHUNK_MS/1000 - 1) / (CHUNK_MS/1000) ))
for i in $(seq 0 $((N-1))); do
  F="$OUT/chunk_$(printf '%02d' $i).mp4"
  if [ -f "$F" ] && [ $(stat -c%s "$F") -gt 100000 ]; then continue; fi
  FROM=$((i * CHUNK_MS))
  TO=$(( (i + 1) * CHUNK_MS + 250 ))
  echo "chunk $i / $((N-1)): $FROM → $TO"
  node scripts/render-clip.mjs --from "$FROM" --to "$TO" --no-audio --out "$F" 2>&1 | tail -2
  if [ -f "$F" ] && [ $(stat -c%s "$F") -gt 100000 ]; then
    echo "chunk $i done ($(stat -c%s "$F") bytes)"
    exit 0
  else
    echo "chunk $i FAILED"; exit 1
  fi
done
echo "ALL_CHUNKS_DONE"
