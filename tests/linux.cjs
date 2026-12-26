'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const app = path.resolve(process.env.MERIDIAN_TEST_APP || path.join(__dirname, '../app'));
const {resolveGpuPath} = require(path.join(app, 'src/hardware.cjs'));
const {telemetryRoots, discoverPassphrase} = require(path.join(app, 'src/telemetry/flight-model.cjs'));
const sc = (...parts) => path.join(...parts, 'drive_c', 'Program Files', 'Roberts Space Industries', 'StarCitizen', 'LIVE');

test('Linux GPU | resolveGpuPath keeps the Windows path and finds an executable nvidia-smi on Linux', t => {
  assert.equal(resolveGpuPath('win32', {WINDIR: 'D:\\Windows'}, () => false), path.join('D:\\Windows', 'System32', 'nvidia-smi.exe'));
  assert.equal(resolveGpuPath('win32', {}, () => true), path.join('C:\\Windows', 'System32', 'nvidia-smi.exe'));

  const seen = [];
  const found = resolveGpuPath('linux', {PATH: '/opt/nvidia/bin:/usr/bin'}, p => { seen.push(p); return p === '/opt/nvidia/bin/nvidia-smi'; });
  assert.equal(found, '/opt/nvidia/bin/nvidia-smi');
  assert.deepEqual(seen, ['/opt/nvidia/bin/nvidia-smi']);
  assert.equal(resolveGpuPath('linux', {PATH: ''}, p => p === '/usr/bin/nvidia-smi'), '/usr/bin/nvidia-smi');
  assert.equal(resolveGpuPath('linux', {PATH: '/nope'}, () => false), null);

  if (process.platform !== 'linux') return;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-gpu-'));
  t.after(() => fs.rmSync(tmp, {recursive: true, force: true}));
  const bin = path.join(tmp, 'bin'), plain = path.join(tmp, 'plain'), dir = path.join(tmp, 'dir');
  for (const d of [bin, plain, dir]) fs.mkdirSync(d);
  fs.writeFileSync(path.join(bin, 'nvidia-smi'), '', {mode: 0o755});
  fs.writeFileSync(path.join(plain, 'nvidia-smi'), '', {mode: 0o644});
  fs.mkdirSync(path.join(dir, 'nvidia-smi'));
  // Directories and non-executable files are skipped, the executable one is used.
  assert.equal(resolveGpuPath('linux', {PATH: [dir, plain, bin].join(':')}), path.join(bin, 'nvidia-smi'));
});

test('Linux telemetry | roots include Wine, Proton, Flatpak Steam and STEAM_COMPAT_DATA_PATH prefixes', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-home-'));
  t.after(() => fs.rmSync(home, {recursive: true, force: true}));
  fs.mkdirSync(path.join(home, '.var/app/com.valvesoftware.Steam/data/Steam/steamapps/compatdata/555'), {recursive: true});
  fs.mkdirSync(path.join(home, '.local/share/Steam/steamapps/compatdata/777'), {recursive: true});
  const roots = telemetryRoots('linux', {WINEPREFIX: '/custom/prefix', STEAM_COMPAT_DATA_PATH: '/steam/compat/1234'}, home);
  for (const expected of [
    sc('/custom/prefix'),
    sc('/steam/compat/1234', 'pfx'),
    sc(home, 'Games', 'star-citizen'),
    sc(home, '.wine'),
    sc(home, '.var/app/com.valvesoftware.Steam/data/Steam/steamapps/compatdata/555', 'pfx'),
    sc(home, '.local/share/Steam/steamapps/compatdata/777', 'pfx'),
  ]) assert.ok(roots.includes(expected), 'missing ' + expected);
  assert.equal(new Set(roots).size, roots.length);

  const win = telemetryRoots('win32', {ProgramFiles: 'C:/Program Files'}, home);
  assert.ok(win.every(r => !r.includes('drive_c')));
  assert.ok(win.includes(path.join('C:/Program Files', 'Roberts Space Industries', 'StarCitizen', 'LIVE')));
});

test('Linux telemetry | discoverPassphrase reads lowercase client folders from isolated roots only', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-sc-'));
  t.after(() => fs.rmSync(tmp, {recursive: true, force: true}));
  const lower = path.join(tmp, 'lower', 'LIVE'), upper = path.join(tmp, 'upper', 'LIVE');
  const xml = pass => '<Attributes><Attr name="GameTelemetryPassphrase" value="' + pass + '"/></Attributes>';
  fs.mkdirSync(path.join(lower, 'user', 'client', '0', 'Profiles', 'default'), {recursive: true});
  fs.writeFileSync(path.join(lower, 'user', 'client', '0', 'Profiles', 'default', 'attributes.xml'), xml('lower-pass'));
  fs.mkdirSync(path.join(upper, 'USER', 'Client', '0', 'Profiles', 'default'), {recursive: true});
  fs.writeFileSync(path.join(upper, 'USER', 'Client', '0', 'Profiles', 'default', 'attributes.xml'), xml('upper-pass'));

  const a = discoverPassphrase([lower], 'linux');
  assert.ok(a);
  assert.equal(a.pass, 'lower-pass');
  assert.equal(a.channel, 'LIVE');
  const b = discoverPassphrase([upper], 'linux');
  assert.equal(b && b.pass, 'upper-pass');
  assert.equal(discoverPassphrase([path.join(tmp, 'missing')], 'linux'), null);
  if (process.platform === 'linux') {
    // Windows behaviour stays unchanged: only the "Client" spelling is scanned.
    assert.equal(discoverPassphrase([lower], 'win32'), null);
  }
});
