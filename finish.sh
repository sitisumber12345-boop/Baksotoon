#!/usr/bin/env bash
# finish.sh <nama-output.mp4>  : gabungkan out/seg_*.mp4 + voiceover.mp3 (H.264 CRF 17 sudah di segmen, AAC 192k)
# PREVIEW_SECONDS=7 bash finish.sh pembuka-preview.mp4  -> hanya untuk preview; video akhir tidak pernah memotong voiceover
set -euo pipefail
OUT="${1:-final.mp4}"
cd out
printf "file '%s'\n" $(ls seg_*.mp4 | sort) > list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy video.mp4
if [ -n "${PREVIEW_SECONDS:-}" ]; then
  ffmpeg -y -loglevel error -i video.mp4 -i ../voiceover.mp3 -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -t "$PREVIEW_SECONDS" -movflags +faststart "$OUT"
else
  ffmpeg -y -loglevel error -i video.mp4 -i ../voiceover.mp3 -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart "$OUT"
fi
echo "selesai: out/$OUT"
