#!/usr/bin/env bash
# Native Linux launcher for MERIDIAN from a source checkout.
# Usage: ./launch/linux/meridian.sh [--live|--demo|--windowed|--desktop-only|--mobile-only|--configure|...]
# Electron 45.8.2 for Linux: MERIDIAN_ELECTRON=/path/to/electron, or "electron" on PATH.
# Set MERIDIAN_NO_SANDBOX=1 to pass --no-sandbox explicitly.
# Wayland sessions use XWayland by default. Pass --ozone-platform=wayland to opt out.
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd -- "$SCRIPT_DIR/../../app" && pwd)"
if [[ ! -f "$APP_DIR/src/main.cjs" ]]; then
  echo "MERIDIAN app files not found at $APP_DIR" >&2
  exit 1
fi

ELECTRON_BIN="${MERIDIAN_ELECTRON:-}"
if [[ -z "$ELECTRON_BIN" ]] && command -v electron >/dev/null 2>&1; then
  ELECTRON_BIN="$(command -v electron)"
fi
if [[ -z "$ELECTRON_BIN" && -x "$APP_DIR/node_modules/electron/dist/electron" ]]; then
  ELECTRON_BIN="$APP_DIR/node_modules/electron/dist/electron"
fi
if [[ -z "$ELECTRON_BIN" || ! -x "$ELECTRON_BIN" ]]; then
  echo "Electron 45.8.2 for Linux not found. Set MERIDIAN_ELECTRON=/path/to/electron or put electron on PATH." >&2
  exit 1
fi
ELECTRON_BIN="$(readlink -f -- "$ELECTRON_BIN")"

if [[ ! -d "$APP_DIR/node_modules/@grpc/grpc-js" || ! -d "$APP_DIR/node_modules/ws" ]]; then
  echo "Install dependencies first: npm --prefix \"$APP_DIR\" ci --ignore-scripts" >&2
  exit 1
fi

# Electron switches go before the app path; --no-sandbox is only used when explicitly requested.
electron_flags=()
app_args=()
no_sandbox=0
ozone=0
for arg in "$@"; do
  if [[ "$arg" == "--no-sandbox" ]]; then
    no_sandbox=1
  elif [[ "$arg" == --ozone-platform=* ]]; then
    ozone=1
    electron_flags+=("$arg")
  else
    app_args+=("$arg")
  fi
done
if [[ "${MERIDIAN_NO_SANDBOX:-}" == "1" ]]; then
  no_sandbox=1
fi
# No display override means normal 1.6 setup, including the second-instance route.
if [[ ${#app_args[@]} -eq 0 ]]; then
  app_args+=(--meridian-launcher)
fi
if [[ $no_sandbox -eq 1 ]]; then
  electron_flags+=(--no-sandbox)
fi
# Wayland clients cannot choose their monitor. Use XWayland, when present, so the
# dashboard opens on the selected display. An explicit --ozone-platform wins.
if [[ $ozone -eq 0 && -n "${WAYLAND_DISPLAY:-}" && -n "${DISPLAY:-}" ]]; then
  electron_flags+=(--ozone-platform=x11)
fi

if [[ $no_sandbox -eq 0 ]]; then
  restricted=0
  [[ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || true)" == "1" ]] && restricted=1
  [[ "$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null || true)" == "0" ]] && restricted=1
  sandbox="$(dirname -- "$ELECTRON_BIN")/chrome-sandbox"
  setuid_root=0
  if [[ -u "$sandbox" && "$(stat -c %u -- "$sandbox" 2>/dev/null || true)" == "0" ]]; then
    setuid_root=1
  fi
  if [[ $restricted -eq 1 && $setuid_root -eq 0 ]]; then
    # System-wide sysctls do not account for per-app profiles. Chromium
    # makes the final decision and must never be silently relaunched unsandboxed.
    echo "Sandbox restrictions detected. If startup fails, use a sandbox-enabled Electron installation or ask your administrator about its AppArmor profile." >&2
  fi
fi

exec "$ELECTRON_BIN" "${electron_flags[@]}" "$APP_DIR" "${app_args[@]}"
