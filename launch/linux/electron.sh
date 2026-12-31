# Sourced by meridian.sh and linux_start.sh. Finds the Electron release MERIDIAN is built for.
ELECTRON_VERSION=45.8.2
ELECTRON_HOME="${XDG_DATA_HOME:-${HOME:-}/.local/share}/meridian/electron-$ELECTRON_VERSION"

electron_version() {
  local file
  file="$(dirname -- "$1")/version"
  if [[ -f "$file" ]]; then
    tr -d 'v[:space:]' <"$file"
  else
    timeout 5 "$1" --version 2>/dev/null | head -n 1 | tr -d 'v[:space:]' || true
  fi
}

# Prints the executable. An explicit MERIDIAN_ELECTRON always wins, then the one in the package. Returns 1 when
# nothing is found and 2 when only another Electron version is available.
find_electron() {
  local candidate other=""
  if [[ -n "${MERIDIAN_ELECTRON:-}" ]]; then
    [[ -f "$MERIDIAN_ELECTRON" && -x "$MERIDIAN_ELECTRON" ]] || return 1
    readlink -f -- "$MERIDIAN_ELECTRON"
    return 0
  fi
  for candidate in "$1/../runtime/electron" "$(command -v electron 2>/dev/null || true)" "$1/node_modules/electron/dist/electron" "$ELECTRON_HOME/electron"; do
    [[ -n "$candidate" && -f "$candidate" && -x "$candidate" ]] || continue
    candidate="$(readlink -f -- "$candidate")"
    if [[ "$(electron_version "$candidate")" == "$ELECTRON_VERSION" ]]; then
      printf '%s\n' "$candidate"
      return 0
    fi
    [[ -n "$other" ]] || other="$candidate"
  done
  [[ -n "$other" ]] || return 1
  printf '%s\n' "$other"
  return 2
}
