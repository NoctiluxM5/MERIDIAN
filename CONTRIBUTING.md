# Contributing to MERIDIAN · 参与开发

Target `dev` for 1.6 changes. Use a short-lived topic branch and describe the platform, steps to reproduce, expected behavior and tests. Existing pull requests can stay where they are while compatibility is reviewed.

1. Use Node.js 24 and a matching Electron 45.8.2 executable on PATH for the desktop UI.
2. From `app/`, run `npm ci --ignore-scripts` and `npm test`. From the checkout root, run `python tools/check_repo.py`.
3. On Windows, use `npm start` in `app/` for setup or `npm run demo` for synthetic data. Quit any running MERIDIAN instance first. Desktop builds share local preferences. Login startup requires a packaged Windows build.
4. Report live, simulated and untested scenarios separately. Keep credentials, QR codes, local addresses, logs and raw telemetry private. See [Security](SECURITY.md).

## Platform work

Keep the shared display model independent of OS probes. Check that Windows sampling, first launch, display selection and mobile pairing still work. If a platform lacks a data source, keep the reading unavailable. Linux source launch is under review in [#1](https://github.com/NoctiluxM5/MERIDIAN/pull/1). Testing or feedback is welcome whenever convenient.

## 中文

1.6 的新改动请向 `dev` 提交 PR，注明系统环境、复现步骤、预期行为及测试范围。已有 PR 可以保留原目标分支。请区分模拟回放、实机结果和待验证事项。请勿上传本机设置、口令、二维码、原始遥测、运行库或打包产物。提交前执行上方测试和目录检查。涉及桌面与移动共用的改动，请说明两端表现。
