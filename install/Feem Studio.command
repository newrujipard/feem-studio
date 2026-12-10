#!/usr/bin/env bash
# Double-click to open Feem Studio.
# 1. Checks GitHub for a new version and updates itself (packages + web UI), going back if the update breaks.
# 2. Starts the local server if it isn't running, then opens the browser.
APP="${FEEM_APP_DIR:-$HOME/Applications/Feem Studio/app}"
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

stop_server() {
  if [ -f "$DATA/server.pid" ]; then kill "$(cat "$DATA/server.pid")" 2>/dev/null; rm -f "$DATA/server.pid"; fi
  pkill -f "tsx src/server/main.ts" 2>/dev/null
  sleep 1
}

# Brings the code to $1 and makes it runnable; reinstalls packages only when package-lock.json changed.
build_at() {
  local target="$1" before
  before="$(git -C "$APP" rev-parse HEAD)"
  git -C "$APP" reset --quiet --hard "$target" || return 1
  if ! git -C "$APP" diff --quiet "$before" "$target" -- package-lock.json; then
    (cd "$APP" && npm ci) || return 1
  fi
  (cd "$APP" && npm run build) || return 1
}

update() {
  [ -d "$APP/.git" ] || return 0
  echo "กำลังเช็กอัปเดต…"
  if ! git -C "$APP" fetch --quiet origin main 2>/dev/null; then
    echo "ไม่ได้เช็กอัปเดต (ไม่มีอินเทอร์เน็ต?) — เปิดเวอร์ชันเดิม"
    return 0
  fi
  local current latest
  current="$(git -C "$APP" rev-parse HEAD)"
  latest="$(git -C "$APP" rev-parse origin/main)"
  if [ "$current" = "$latest" ]; then echo "เป็นเวอร์ชันล่าสุดแล้ว"; return 0; fi

  echo "มีเวอร์ชันใหม่ กำลังอัปเดต… (ครั้งแรกอาจใช้เวลา 1–2 นาที)"
  stop_server
  if build_at "$latest"; then
    # refresh this Desktop icon too (new file, so the copy running now is not disturbed)
    if [ -f "$APP/install/Feem Studio.command" ] && [ -d "$HOME/Desktop" ]; then
      cp "$APP/install/Feem Studio.command" "$HOME/Desktop/.Feem Studio.command.new" &&
        chmod +x "$HOME/Desktop/.Feem Studio.command.new" &&
        mv -f "$HOME/Desktop/.Feem Studio.command.new" "$HOME/Desktop/Feem Studio.command"
    fi
    echo "อัปเดตเป็นเวอร์ชันใหม่แล้ว ✦ ($(git -C "$APP" log -1 --format=%s | head -c 80))"
  else
    echo "อัปเดตไม่สำเร็จ — กลับไปใช้เวอร์ชันเดิม (บอกคุณนิวได้เลย)"
    build_at "$current" || echo "⚠ ย้อนเวอร์ชันไม่สำเร็จ ลองติดตั้งใหม่ด้วยคำสั่งติดตั้ง"
  fi
}

update
[ -n "${FEEM_NO_START:-}" ] && exit 0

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
