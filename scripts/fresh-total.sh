#!/bin/bash
# scripts/fresh-total.sh — the film's total seconds from the FRESH timeline
# (content-keyed TTS cache; never a cached manifest that can predate a
# script pacing change).
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
# the node tool prints an info line + the seconds; capture the number only
node tools/fresh-timeline.cjs --seconds | tail -n 1
