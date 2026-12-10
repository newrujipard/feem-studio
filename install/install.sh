#!/usr/bin/env bash
# Feem Studio installer for macOS (Apple Silicon or Intel). Safe to run again.
# Usage: bash install/install.sh [--dry-run] [--in-place]
#   --in-place: the app folder is already the GitHub copy (from bootstrap.sh): build it there, copy nothing.
set -euo pipefail

DRY=0
INPLACE=0
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    --in-place) INPLACE=1 ;;
  esac
done
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$HOME/Applications/Feem Studio"
DATA_DIR="$HOME/Feem Studio"
PLATFORM="${FEEM_FORCE_PLATFORM:-$(uname -s)}"
WEB_DIR="${FEEM_WEB_DIR:-$SRC/dist/web}"

step() { printf '\n==> %s\n' "$1"; }
run() {
  printf '+ %s\n' "$*"
  if [ "$DRY" -eq 0 ]; then "$@"; fi
}

if [ "$PLATFORM" != "Darwin" ] && [ "$DRY" -eq 0 ]; then
  echo "Feem Studio ติดตั้งได้เฉพาะบน Mac" >&2
  exit 1
fi

if [ "$INPLACE" -eq 0 ] && [ ! -f "$WEB_DIR/index.html" ]; then
  echo "ไม่พบหน้าเว็บที่ build แล้ว ($WEB_DIR) — ให้ติดตั้งจากไฟล์ FeemStudio.zip หรือรัน scripts/package.sh ก่อน" >&2
  exit 1
fi

step "1/6 Homebrew"
if ! command -v brew >/dev/null 2>&1 && [ ! -x /opt/homebrew/bin/brew ] && [ ! -x /usr/local/bin/brew ]; then
  if [ "$DRY" -eq 1 ]; then echo "+ install Homebrew"; else
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  fi
fi
for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
  if [ -x "$b" ]; then eval "$("$b" shellenv)"; break; fi
done

step "2/6 Node.js + ffmpeg (full build: needs zscale for iPhone HDR)"
run brew install node@22 ffmpeg-full
NODE_BIN="$( (brew --prefix node@22 2>/dev/null || echo /opt/homebrew/opt/node@22) )/bin"
FFMPEG_BIN="$( (brew --prefix ffmpeg-full 2>/dev/null || echo /opt/homebrew/opt/ffmpeg-full) )/bin/ffmpeg"
export PATH="$NODE_BIN:$PATH"
echo "+ check $FFMPEG_BIN has zscale"
if [ "$DRY" -eq 0 ] && ! "$FFMPEG_BIN" -hide_banner -filters 2>/dev/null | grep -qw zscale; then
  echo "ffmpeg ที่ติดตั้งไม่มี zscale (ใช้แปลงสีคลิป HDR จากไอโฟน) — ลอง: brew reinstall ffmpeg-full" >&2
  exit 1
fi

if [ "$INPLACE" -eq 1 ]; then
  APP_DIR="$(dirname "$SRC")"
  step "3/6 App from GitHub: $SRC"
  step "4/6 Install packages + build"
  run bash -c "cd \"$SRC\" && npm ci && npm run build"
else
  step "3/6 Copy app"
  run mkdir -p "$APP_DIR"
  run rsync -a --delete --exclude node_modules "$SRC/" "$APP_DIR/app/"
  step "4/6 Install packages"
  run bash -c "cd \"$APP_DIR/app\" && npm ci --omit=dev"
fi

step "5/6 Video renderer browser"
run bash -c "cd \"$APP_DIR/app\" && node --input-type=module -e \"import { ensureBrowser } from '@remotion/renderer'; await ensureBrowser();\""

step "6/6 Folders + Desktop icon"
run mkdir -p "$DATA_DIR/Projects" "$DATA_DIR/Media" "$DATA_DIR/Exports"
run cp "$SRC/install/Feem Studio.command" "$HOME/Desktop/Feem Studio.command"
run chmod +x "$HOME/Desktop/Feem Studio.command"
run xattr -dr com.apple.quarantine "$APP_DIR" "$HOME/Desktop/Feem Studio.command"

printf '\nเสร็จแล้ว ✦ ดับเบิลคลิก "Feem Studio" บนเดสก์ท็อปเพื่อเปิดใช้งาน\n'
