# Sourced by linux_start.sh in a source checkout only. The Linux package includes all of this.
# Official electron@45.8.2 checksum, the same as in tools/package_linux.py.
ELECTRON_SHA256=fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3

install_electron() {
  local name="electron-v$ELECTRON_VERSION-linux-x64.zip" url parent
  [[ "$(uname -m)" == x86_64 ]] || fail "MERIDIAN for Linux needs a 64-bit x86 computer."
  url="https://github.com/electron/electron/releases/download/v$ELECTRON_VERSION/$name"
  parent="$(dirname -- "$ELECTRON_HOME")"
  mkdir -p -- "$parent"
  stage="$(mktemp -d -- "$parent/.download-XXXXXX")"
  trap 'rm -rf -- "$stage"' EXIT
  say "First start: downloading Electron $ELECTRON_VERSION. This can take a few minutes."
  if command -v curl >/dev/null 2>&1; then
    curl -fL --proto '=https' --proto-redir '=https' --retry 2 --connect-timeout 20 -o "$stage/$name" "$url" ||
      fail "Electron could not be downloaded. Check your internet connection and start again."
  elif command -v wget >/dev/null 2>&1; then
    wget --https-only -O "$stage/$name" "$url" ||
      fail "Electron could not be downloaded. Check your internet connection and start again."
  else
    fail "Install curl or wget with your package manager, then start again."
  fi
  echo "$ELECTRON_SHA256  $stage/$name" | sha256sum -c --quiet - >/dev/null 2>&1 ||
    fail "The Electron download does not match its official checksum and was deleted. Start again."
  mkdir -- "$stage/electron"
  if command -v unzip >/dev/null 2>&1; then
    unzip -q "$stage/$name" -d "$stage/electron" || fail "Electron could not be extracted. Check your free disk space."
  elif command -v bsdtar >/dev/null 2>&1; then
    bsdtar -xf "$stage/$name" -C "$stage/electron" || fail "Electron could not be extracted. Check your free disk space."
  else
    fail "Install unzip with your package manager, then start again."
  fi
  rm -rf -- "$ELECTRON_HOME"
  mv -- "$stage/electron" "$ELECTRON_HOME"
  rm -rf -- "$stage"
  trap - EXIT
  electron="$(readlink -f -- "$ELECTRON_HOME/electron")"
}

install_packages() {
  say "Installing the MERIDIAN packages."
  ELECTRON_RUN_AS_NODE=1 "$electron" "$ROOT/launch/linux/install-packages.cjs" ||
    fail "The MERIDIAN packages could not be installed. Check your internet connection and start again."
}
