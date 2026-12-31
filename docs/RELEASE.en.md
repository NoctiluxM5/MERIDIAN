# MERIDIAN Windows x64 · Build and verification

[简体中文](RELEASE.md) · [1.6.0 release notes](releases/1.6.0.md)


The R2 preview also needs a stable .NET SDK (Roslyn) and .NET Framework 4.7.2 reference assemblies. Set `MERIDIAN_NETFX_REFS` to the targeting pack directory if it is outside the Windows default. Each build compiles both the launcher and SensorBridge. The old helper in the base ZIP is ignored. The optional `buildRevision` in app/package.json is for development only. Remove it before a stable build. Relevant pushes to dev run the [unsigned rehearsal](CODE-SIGNING.md) without retaining artifacts.

## Reproduce the checks

Use a clean checkout, Node.js 24, Python 3.12 and MinGW-w64 x64 with gcc and windres on PATH. The source ZIP contains the tests and build tools. Its application dependencies come from the lockfile. The packaging step reuses an existing Windows runtime, independent of the target version.

```sh
npm --prefix app ci --ignore-scripts --no-fund --no-audit
npm --prefix app test
python tools/check_repo.py
```

The last command checks the Git index and needs a checkout. Source tests also run from an extracted source ZIP. The runner requires real passing cases in every test file and fails on missing or empty suites.

## Build on a compatible runtime

Use the [1.4.2 Windows x64 base](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.4.2/MERIDIAN-1.4.2-LIVE-win-x64.zip). Check its SHA-256 before opening it. The expected value is `b6e42d7bd288be453987f1a3b39dcb978e65e936c6c941e04bc8b27e96a27097`.

```sh
python tools/package.py ../MERIDIAN-1.4.2-LIVE-win-x64.zip --preview
python tools/verify.py dist/MERIDIAN-1.6.2-dev-R2-PREVIEW-win-x64.zip
python tools/package.py ../MERIDIAN-1.4.2-LIVE-win-x64.zip --edition performance --preview
python tools/verify.py dist/MERIDIAN-Performance-1.6.2-dev-R2-PREVIEW-win-x64.zip --edition performance
```

Use `--preview` for X.Y.Z-dev and omit it for X.Y.Z. The builder compiles MERIDIAN.exe with the app version, prerelease flag and matching manifest. Keep the launcher at the root beside runtime and Tools.

The full product pins 1,241 runtime files plus 30 mobile dependency files. It checks each digest, copies the current application and documentation, removes developer scripts from the portable package metadata and writes `INTEGRITY-SHA256.txt`. Choose a fresh output path with `--out` for subsequent builds. A runtime upgrade requires a review of the two pin lists and the workflow base hash. The builder does not compile Electron or the optional sensor bridge.

**MERIDIAN** includes flight instruments, game telemetry and system monitoring. **MERIDIAN Performance** includes the standby clock, local performance monitoring and the system demo. Both support desktop, secondary screens, mobile pairing, themes and Windows login. Extract each to a different folder and start its own `MERIDIAN.exe`. Preferences and pairing records are independent.

The Performance allowlist in `tools/editions.py` includes 70 pinned runtime files, 30 mobile dependency files and five Tools scripts. It excludes gRPC, game providers, credentials UI, sky data and fleet assets. Shared code uses `// @flight-only` for one line or paired `// @flight` and `// @endflight` boundaries. Test that extracted app with `node tools/test-performance.cjs "<folder>/runtime/resources/app"`.

Extract the full ZIP to a new directory. To test that exact app, set `MERIDIAN_TEST_APP` to the absolute path of the extracted `runtime/resources/app`, then run `npm --prefix app test` at the **source root**. On Windows, `Tools/Check-Startup.cmd` checks local files and shows permissions. Keep diagnostics private.

## GitHub Actions

**MERIDIAN release preview** accepts the version without a leading v. The app version and both lockfile values must agree. Use a branch for X.Y.Z-dev. Tags must be stable `vX.Y.Z`. Windows and Linux run the regression suite before assembly. The Windows runner tests the extracted build, checks the Win32 metadata and file hashes, launches setup and LIVE via the root EXE and opens DEMO via Tools. The workflow checks the source ZIP's commit, path list and CRC, and reports all three SHA-256 values. Its optional preview artifact lasts three days. The reusable workflow returns `live_sha256`, `performance_sha256` and `source_sha256` and has read-only repository access. Publishing is a separate operation.

For a release, verify the tag target and the digests of all uploaded assets. A source snapshot should come only from the reviewed Git tree. Exclude credentials, pairing information, profiles, logs, raw telemetry, generated recordings and installed dependencies. Follow [SECURITY.md](../SECURITY.md) for private reporting.

## Display verification

Use a disposable copy of the extracted Windows runtime. The Electron harness in `tools/check-display.cjs` loads the unmodified renderer in an isolated profile. It checks held poses, theme changes and a loopback mobile session. No game connection is required. Treat simulated playback and physical flight testing as separate evidence. Check heading, velocity, landing, turret, shield and warning transitions on real hardware before making performance claims.
