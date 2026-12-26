'use strict';
// Linux may report encryption available even when Chromium uses a plaintext fallback.
const keyrings = new Set(['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6']);
function storageReady(storage, platform = process.platform) {
  try {
    if (!storage.isEncryptionAvailable()) return false;
    return platform !== 'linux' || keyrings.has(storage.getSelectedStorageBackend?.());
  } catch { return false; }
}
module.exports = { storageReady };
