#!/usr/bin/env bash
# Start MERIDIAN on Linux with one click. No Node.js, npm or root needed.
# The Linux package contains everything and works offline. From a source checkout the
# first start downloads and checks Electron and the pinned packages.
# Both add MERIDIAN to the app menu.
#   --no-menu       do not add the app menu entry
#   --remove-menu   remove the app menu entry and exit
# Everything else is passed on, for example --live or --demo. See launch/linux/meridian.sh.
set -euo pipefail

ROOT="$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")"
APP_DIR="$ROOT/app"
DATA="${XDG_DATA_HOME:-${HOME:-}/.local/share}"
MENU="$DATA/applications/meridian.desktop"
MARK="X-Meridian-Start=1"

say() {
  echo "$*"
  if [[ ! -t 1 ]] && command -v notify-send >/dev/null 2>&1; then
    notify-send -a MERIDIAN MERIDIAN "$*" 2>/dev/null || true
  fi
}
fail() {
  echo "$*" >&2
  # Started by a click there is no terminal to read. Show a dialog instead.
  if [[ ! -t 2 && -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
    if command -v kdialog >/dev/null 2>&1; then
      kdialog --title MERIDIAN --error "$*" 2>/dev/null || true
    elif command -v zenity >/dev/null 2>&1; then
      zenity --error --no-markup --title=MERIDIAN --text="$*" 2>/dev/null || true
    fi
  fi
  exit 1
}

menu=1
args=()
for arg in "$@"; do
  case "$arg" in
    --no-menu) menu=0 ;;
    --remove-menu)
      if [[ -f "$MENU" ]] && grep -qxF "$MARK" "$MENU"; then rm -- "$MENU"; fi
      echo "MERIDIAN is no longer in the app menu."
      exit 0 ;;
    *) args+=("$arg") ;;
  esac
done

[[ $EUID -ne 0 ]] || fail "Start MERIDIAN as your normal user, not as root."
[[ -f "$APP_DIR/src/main.cjs" && -f "$ROOT/launch/linux/electron.sh" ]] ||
  fail "MERIDIAN files are missing. Extract the whole archive and start linux_start.sh from that folder."
# shellcheck source=launch/linux/electron.sh
source "$ROOT/launch/linux/electron.sh"

# Quote a path for the Exec key of a desktop entry.
exec_quote() {
  local value="$1"
  value="${value//\\/\\\\\\\\}"
  value="${value//\"/\\\\\"}"
  value="${value//\`/\\\\\`}"
  value="${value//\$/\\\\\$}"
  printf '"%s"' "${value//%/%%}"
}
add_menu() {
  local entry
  # Leave an entry that somebody else wrote alone.
  if [[ -e "$MENU" ]] && ! grep -qxF "$MARK" "$MENU"; then return; fi
  entry="$(printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=MERIDIAN' \
    'Comment=Flight and performance dashboards for Star Citizen' \
    "Exec=$(exec_quote "$ROOT/linux_start.sh")" "Icon=${APP_DIR//\\/\\\\}/assets/icon.png" \
    'Terminal=false' 'Categories=Utility;' "$MARK")"
  if [[ -f "$MENU" && "$(cat -- "$MENU")" == "$entry" ]]; then return; fi
  if mkdir -p -- "$(dirname -- "$MENU")" && printf '%s\n' "$entry" >"$MENU"; then
    say "MERIDIAN is now in your app menu."
  fi
}

found=0
electron="$(find_electron "$APP_DIR")" || found=$?
if [[ $found -ne 0 && -n "${MERIDIAN_ELECTRON:-}" ]]; then
  fail "MERIDIAN_ELECTRON does not point to an executable file."
fi
if [[ $found -ne 0 || ! -d "$APP_DIR/node_modules" ]]; then
  # Only the source has the download step. A package without its runtime is incomplete.
  [[ -f "$ROOT/launch/linux/download.sh" ]] ||
    fail "MERIDIAN files are missing. Extract the whole archive again and start linux_start.sh from that folder."
  # shellcheck source=launch/linux/download.sh
  source "$ROOT/launch/linux/download.sh"
  if [[ $found -ne 0 ]]; then install_electron; fi
  if [[ ! -d "$APP_DIR/node_modules" ]]; then install_packages; fi
fi
if [[ $menu -eq 1 ]]; then add_menu; fi

started=$SECONDS
status=0
MERIDIAN_ELECTRON="$electron" "$ROOT/launch/linux/meridian.sh" ${args[@]+"${args[@]}"} || status=$?
if [[ $status -ne 0 && $((SECONDS-started)) -lt 10 ]]; then
  if [[ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || true)" == 1 ]]; then
    fail "MERIDIAN could not start. This system, such as Ubuntu 24.04 or later, may block Electron's sandbox. See \"Sandbox on Ubuntu\" in docs/START-HERE.en.md for the one-time setup."
  fi
  fail "MERIDIAN could not start. Run linux_start.sh in a terminal to see the reason."
fi
exit "$status"
