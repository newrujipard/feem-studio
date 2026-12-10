#!/usr/bin/env bash
# Generates small synthetic footage fixtures into tests/fixtures/gen (idempotent).
set -euo pipefail
OUT="$(cd "$(dirname "$0")" && pwd)/gen"
mkdir -p "$OUT"
cd "$OUT"
FF="ffmpeg -hide_banner -loglevel error -y"
[ -f hevc60.mov ] || $FF -f lavfi -i "testsrc2=size=1080x1920:rate=60:duration=3" -f lavfi -i "sine=frequency=440:duration=3" \
  -c:v libx265 -x265-params log-level=error -preset ultrafast -tag:v hvc1 -pix_fmt yuv420p -c:a aac -shortest hevc60.mov
[ -f landscape.mp4 ] || $FF -f lavfi -i "testsrc2=size=1920x1080:rate=30:duration=2" -c:v libx264 -preset ultrafast -pix_fmt yuv420p landscape.mp4
[ -f hdr.mov ] || $FF -f lavfi -i "testsrc2=size=1080x1920:rate=30:duration=2" \
  -vf "format=yuv420p10le" -c:v libx265 -preset ultrafast -tag:v hvc1 \
  -x265-params "log-level=error:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc" \
  -color_primaries bt2020 -color_trc arib-std-b67 -colorspace bt2020nc hdr.mov
[ -f photo.jpg ] || $FF -f lavfi -i "testsrc2=size=1200x1600:rate=1:duration=1" -frames:v 1 photo.jpg
[ -f IMG_0001.AAE ] || echo '<plist/>' > IMG_0001.AAE
[ -f .DS_Store ] || printf '\0' > .DS_Store
[ -f h264-4s.mp4 ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "testsrc2=size=1080x1920:rate=30:duration=4" -f lavfi -i "sine=frequency=330:duration=4" \
  -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac -shortest h264-4s.mp4
mkdir -p multi
if [ ! -f multi/multishot.mp4 ]; then
  ffmpeg -hide_banner -loglevel error -y \
    -f lavfi -i "testsrc2=size=1080x1920:rate=30:duration=2" \
    -f lavfi -i "smptehdbars=size=1080x1920:rate=30:duration=2.5" \
    -f lavfi -i "mandelbrot=size=1080x1920:rate=30" \
    -filter_complex "[2]trim=duration=3,setpts=PTS-STARTPTS[m];[0][1][m]concat=n=3:v=1:a=0,format=yuv420p" \
    -c:v libx264 -preset ultrafast multi/multishot.mp4
fi
echo "$OUT"
