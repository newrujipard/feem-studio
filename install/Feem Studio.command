#!/usr/bin/env bash
# Double-click to open Feem Studio. Starts the local server if it isn't running, then opens the browser.
APP="$HOME/Applications/Feem Studio/app"
DATA="$HOME/Feem Studio"
PORT=4747
URL="http://127.0.0.1:$PORT"

for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
  if [ -x "$b" ]; then eval "$("$b" shellenv)"; break; fi
done
NODE_PREFIX="$(brew --prefix node@22 2>/dev/null)"
[ -n "$NODE_PREFIX" ] && export PATH="$NODE_PREFIX/bin:$PATH"
FF_PREFIX="$(brew --prefix ffmpeg-full 2>/dev/null)"
if [ -n "$FF_PREFIX" ] && [ -x "$FF_PREFIX/bin/ffmpeg" ]; then
  export FFMPEG_PATH="$FF_PREFIX/bin/ffmpeg" FFPROBE_PATH="$FF_PREFIX/bin/ffprobe"
fi

if ! curl -fs "$URL/api/projects" >/dev/null 2>&1; then
  mkdir -p "$DATA"
  echo "กำลังเปิด Feem Studio…"
  (cd "$APP" && nohup ./node_modules/.bin/tsx src/server/main.ts >"$DATA/server.log" 2>&1 & echo $! >"$DATA/server.pid")
  for _ in $(seq 1 120); do
    curl -fs "$URL/api/projects" >/dev/null 2>&1 && break
    sleep 0.5
  done
fi

if curl -fs "$URL/api/projects" >/dev/null 2>&1; then
  open "$URL"
else
  echo "เปิดไม่สำเร็จ ดูรายละเอียดที่ $DATA/server.log"
  read -r -p "กด Enter เพื่อปิด"
fi
