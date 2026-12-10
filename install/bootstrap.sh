#!/usr/bin/env bash
# One-line install of Feem Studio from GitHub (also safe to run again to repair):
#   curl -fsSL https://raw.githubusercontent.com/newrujipard/feem-studio/main/install/bootstrap.sh | bash
# After this, the Desktop icon updates the app by itself every time it is opened.
set -euo pipefail

DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1
REPO="${FEEM_REPO:-https://github.com/newrujipard/feem-studio.git}"
APP_DIR="$HOME/Applications/Feem Studio"
PLATFORM="${FEEM_FORCE_PLATFORM:-$(uname -s)}"

run() {
  printf '+ %s\n' "$*"
  if [ "$DRY" -eq 0 ]; then "$@"; fi
}

if [ "$PLATFORM" != "Darwin" ] && [ "$DRY" -eq 0 ]; then
  echo "Feem Studio ติดตั้งได้เฉพาะบน Mac" >&2
  exit 1
fi

printf '\n==> Homebrew + git\n'
if ! command -v brew >/dev/null 2>&1 && [ ! -x /opt/homebrew/bin/brew ] && [ ! -x /usr/local/bin/brew ]; then
  if [ "$DRY" -eq 1 ]; then echo "+ install Homebrew"; else
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" </dev/tty
  fi
fi
for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
  if [ -x "$b" ]; then eval "$("$b" shellenv)"; break; fi
done
command -v git >/dev/null 2>&1 || run brew install git

printf '\n==> โหลด Feem Studio จาก GitHub\n'
run pkill -f "tsx src/server/main.ts" || true
run mkdir -p "$APP_DIR"
if [ -d "$APP_DIR/app/.git" ]; then
  run git -C "$APP_DIR/app" fetch --quiet origin main
  run git -C "$APP_DIR/app" reset --quiet --hard origin/main
else
  # an older copy installed from a zip is kept aside, not deleted
  if [ -d "$APP_DIR/app" ]; then run mv "$APP_DIR/app" "$APP_DIR/app-old-$(date +%Y%m%d-%H%M%S)"; fi
  run git clone --quiet --branch main "$REPO" "$APP_DIR/app"
fi

run bash "$APP_DIR/app/install/install.sh" --in-place
