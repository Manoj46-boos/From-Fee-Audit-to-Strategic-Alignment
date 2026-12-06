#!/bin/bash
# scripts/render-full.sh — the full-film render driver (U7/Kaggle path).
# Renders the film in 55-second video-only chunks (resumable: completed
# chunks are skipped), concatenates them, and muxes the cached full audio
# mix. Run:  bash scripts/render-full.sh [workdir]
set -u
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
OUT="${1:-$REPO/.render-assets/film}"
mkdir -p "$OUT"
LOG="$OUT/render.log"
echo "render-full start $(date -Iseconds)" >> "$LOG"

# 1) the full audio mix once (cached)
if [ ! -f .render-assets/full-mix.wav ]; then
  node scripts/render-clip.mjs --mix-only >> "$LOG" 2>&1
fi

# 2) video chunks — exact 55s windows from the FRESH timeline (no +250ms
# overlap: the overlap made the concatenated video run ~6s long with a
# growing PTS drift against the audio; see docs/fixpack-rubric.md U7 note)
CHUNK_MS=55000
TOTAL=$(bash "$(dirname "$0")/fresh-total.sh")
echo "total seconds: $TOTAL" >> "$LOG"
N=$(( TOTAL / (CHUNK_MS/1000) + 1 ))
for i in $(seq 0 $((N-1))); do
  F="$OUT/chunk_$(printf '%02d' $i).mp4"
  if [ -f "$F" ] && [ -s "$F" ]; then echo "chunk $i exists, skip" >> "$LOG"; continue; fi
  FROM=$((i * CHUNK_MS))
  TO=$(( (i + 1) * CHUNK_MS ))
  echo "chunk $i: $FROM → $TO  $(date -Iseconds)" >> "$LOG"
  node scripts/render-clip.mjs --from "$FROM" --to "$TO" --no-audio --out "$F" >> "$LOG" 2>&1 || { echo "chunk $i FAILED" >> "$LOG"; exit 1; }
done

# 3) concat the chunks (stream copy, same codec params)
# the concat demuxer needs  directives, not bare names
: > "$OUT/concat.txt"
for f in $(ls "$OUT"/chunk_*.mp4 | sort); do echo "file '$f'" >> "$OUT/concat.txt"; done
ffmpeg -y -v error -f concat -safe 0 -i "$OUT/concat.txt" -c copy "$OUT/film.video.mp4" >> "$LOG" 2>&1

# 4) mux the full mix (sample-locked to the film clock)
ffmpeg -y -v error -i "$OUT/film.video.mp4" -i .render-assets/full-mix.wav -c:v copy -c:a aac -b:a 256k -shortest "$OUT/film.mp4" >> "$LOG" 2>&1
echo "render-full DONE $(date -Iseconds)" >> "$LOG"
echo "DONE: $OUT/film.mp4"
