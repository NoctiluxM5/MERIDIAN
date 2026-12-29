# Contributing to MERIDIAN · 参与开发

## Choosing a base branch

- **Linux support** — Create a short-lived branch from the latest [`feature/linux`](https://github.com/NoctiluxM5/MERIDIAN/tree/feature/linux) and select `feature/linux` as the base for each Linux PR, including fixes that depend on the Linux integration.
- **Other 1.6 changes** — Create a short-lived branch from `dev` and target `dev`.

Describe the platform, steps to reproduce, expected behavior and tests. Existing pull requests can keep their current base while compatibility is reviewed.

## Development and testing

1. Use Node.js 24 and a matching Electron 45.8.2 executable on PATH for the desktop UI.
2. From `app/`, run `npm ci --ignore-scripts` and `npm test`. From the checkout root, run `python tools/check_repo.py`.
3. On Windows, use `npm start` in `app/` for setup or `npm run demo` for synthetic data. Quit any running MERIDIAN instance first. Desktop builds share local preferences. Login startup requires a packaged Windows build.
4. Report live, simulated and untested scenarios separately. Keep credentials, QR codes, local addresses, logs and raw telemetry private. See [Security](SECURITY.md).

## Platform work

Keep the shared display model independent of OS probes. Check that Windows sampling, first launch, display selection and mobile pairing still work. If a platform lacks a data source, keep the reading unavailable. This branch integrates [#1](https://github.com/NoctiluxM5/MERIDIAN/pull/1). See [Linux notes](docs/START-HERE.en.md#linux-notes). For the sandboxed startup test, use Python 3.12 on x64 Windows or x64 Linux with xvfb-run and unzip. Run `python tools/check-startup.py` to download the checksum-pinned Electron runtime and test the UI in a temporary profile.

## Local Windows preview

Use the verified base archive specified by the preview workflow and MinGW-w64 x64 (gcc and windres on Windows, x86_64-w64-mingw32-gcc and x86_64-w64-mingw32-windres on Linux). After the locked npm install, run `python tools/package.py BASE.zip --preview --out preview.zip`, then `python tools/verify.py preview.zip`. The launcher is compiled from source. Development builds require the preview switch. No tag or release is created.

## 中文

- **Linux 适配**（含依赖 Linux 集成代码的修复）请从最新的 [`feature/linux`](https://github.com/NoctiluxM5/MERIDIAN/tree/feature/linux) 新建开发分支，提交 PR 时将目标分支（base）选为 `feature/linux`。
- **其他 1.6 改动**请从 `dev` 新建开发分支，向 `dev` 提交 PR。

已有 PR 可以保留原目标分支。请注明系统环境、复现步骤、预期行为及测试范围，并区分模拟回放、实机结果和待验证事项。请勿上传本机设置、口令、二维码、原始遥测、运行库或打包产物。提交前执行上方测试和目录检查。涉及桌面与移动共用的改动，请说明两端表现。
