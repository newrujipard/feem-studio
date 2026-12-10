#!/usr/bin/env bash
# Feem Studio installer for macOS (Apple Silicon or Intel). Safe to run again.
# Usage: bash install/install.sh [--dry-run]
set -euo pipefail

DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$HOME/Applications/Feem Studio"
DATA_DIR="$HOME/Feem Studio"
PLATFORM="${FEEM_FORCE_PLATFORM:-$(uname -s)}"

step() { printf '\n==> %s\n' "$1"; }
run() {
  printf '+ %s\n' "$*"
  if [ "$DRY" -eq 0 ]; then "$@"; fi
}

if [ "$PLATFORM" != "Darwin" ] && [ "$DRY" -eq 0 ]; then
  echo "Feem Studio ติดตั้งได้เฉพาะบน Mac" >&2
  exit 1
fi

step "1/6 Homebrew"
if ! command -v brew >/dev/null 2>&1 && [ ! -x /opt/homebrew/bin/brew ] && [ ! -x /usr/local/bin/brew ]; then
  run /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi
for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
  if [ -x "$b" ]; then eval "$("$b" shellenv)"; break; fi
done

step "2/6 Node.js + ffmpeg"
run brew install node@22 ffmpeg
NODE_BIN="$( (brew --prefix node@22 2>/dev/null || echo /opt/homebrew/opt/node@22) )/bin"
export PATH="$NODE_BIN:$PATH"

step "3/6 Copy app"
run mkdir -p "$APP_DIR"
run rsync -a --delete --exclude node_modules "$SRC/" "$APP_DIR/app/"

step "4/6 Install packages"
run bash -c "cd \"$APP_DIR/app\" && npm ci --omit=dev"

step "5/6 Video renderer browser"
run bash -c "cd \"$APP_DIR/app\" && node --input-type=module -e \"import { ensureBrowser } from '@remotion/renderer'; await ensureBrowser();\""

step "6/6 Folders + Desktop icon"
run mkdir -p "$DATA_DIR/Projects" "$DATA_DIR/Media" "$DATA_DIR/Exports"
run cp "$SRC/install/Feem Studio.command" "$HOME/Desktop/Feem Studio.command"
run chmod +x "$HOME/Desktop/Feem Studio.command"

printf '\nเสร็จแล้ว ✦ ดับเบิลคลิก "Feem Studio" บนเดสก์ท็อปเพื่อเปิดใช้งาน\n'
