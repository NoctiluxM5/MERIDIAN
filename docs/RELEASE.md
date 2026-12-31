# MERIDIAN Windows x64 · 构建与验证

当前版本为 `1.6.1`。预览构建输出两个 Windows x64 便携包和一份共用的源码快照。公开发行记录以仓库 Releases 为准。

[English](RELEASE.en.md) · [1.6.1 更新记录](releases/1.6.1.md)

## 准备源码

在包含 README.md 的源码根目录操作。源码归档包含完整应用源码、资源、测试、离线文档、构建工具以及 `LICENSE`、`NOTICE`、`TRADEMARK.md` 和第三方许可文本；不包含运行时、`node_modules`、生成文件、Git 身份或历史。新建仓库时可先设为 private。

```sh
cd app
npm ci --ignore-scripts --no-fund --no-audit
cd ..
git init -b main
git add .
git diff --cached --stat
python tools/check_repo.py
```

在 Git 索引里确认只包含预期的源码、文档和许可文本。仓库的 `origin` 由发布者配置。GitHub Actions 配置会在检出后分别使用 Windows 和 Linux 运行测试，不需要游戏凭据。

## Actions 发版预览

将两个工作流放入默认分支后，在 Actions 中选择 **MERIDIAN release preview → Run workflow**。选择含有这两个工作流的已审阅分支，填写与 `app/package.json` 和锁文件两处版本一致的 `X.Y.Z-dev` 或 `X.Y.Z`。开发版只能从分支运行。正式版本的标签名须为 `vX.Y.Z`。也可从仓库内的工作流通过 `uses: ./.github/workflows/release-preview.yml` 调用，传入同名参数，读取 `live_sha256`、`performance_sha256` 和 `source_sha256` 三个输出。

预览固定使用触发时的提交。Windows 和 Linux 检查通过后，工作流校验底包，分别组装、验证并解压两个便携包，再针对解压目录运行测试。Windows 虚拟机检查版本资源和文件清单，用根目录的 EXE 分别打开首次设置和已配置的实时仪表，再用 Tools 脚本启动演示，检查窗口响应和加载日志。此流程不连接真实游戏。源码包从同一提交导出，检查提交号、文件清单和 CRC。允许重复预览同一版本，不创建标签或 Release。

独立的 Ubuntu 任务用 `tools/package_linux.py` 生成 `MERIDIAN-<版本>-LIVE-linux-x64.tar.gz`，测试解压后的应用，并从包内启动设置和演示。它作为单独的附件 `MERIDIAN-<版本>-linux-preview-…` 上传，哈希由 `linux_sha256` 返回。三个 ZIP 及其附件不变。

推送正式版标签 `vX.Y.Z` 会启动 **MERIDIAN release**。标签所在提交须包含 `docs/releases/X.Y.Z.md`。该工作流调用上述预览流程，任一系统的检查或构建失败都会中止发布。只有最后一个任务拥有写入权限：它按 ID 下载两个附件，只接受预期的文件，并将三个 ZIP 和 Linux 包与构建任务返回的哈希逐一比对，随后创建包含这四个文件和一份 `SHA256SUMS.txt` 的 Release **草稿**，再重新下载核对。请检查草稿后手动发布。重新运行前请先删除草稿。

也可在 Windows 上生成此包，无需 Linux 电脑。完成锁定依赖安装后运行 `python tools/package_linux.py`。首次运行会把官方 Electron 45.8.2 下载到 `dist` 并核对 SHA-256，生成后自动校验。实际启动只能在 Linux 上测试，由工作流完成。

默认只在运行摘要显示提交号、底包信息、文件名、大小与 SHA-256。勾选 `upload_preview` 后会保留 3 天的 Actions 附件，公开仓库的已登录读者可下载。解开外层附件后，在三个 ZIP 所在目录运行 `sha256sum --check SHA256SUMS.txt`。核对时以运行摘要中的三个哈希为准，外层附件有独立的哈希。

预览的底包版本与目标版本相互独立。可长期沿用兼容的底包。更换时一并审阅工作流中的 `BASE_VERSION`、`BASE_SHA256` 和下文的运行时清单。历史版本的本地重建仍使用对应的原始底包。

## 本地重建

1. 准备 Node.js 24、npm、Python 3.10 或更高版本以及 MinGW-w64 x64 的 gcc 和 windres。在 `app` 目录执行 `npm ci --ignore-scripts --no-fund --no-audit` 与 `npm test`。`--ignore-scripts` 只用于测试与打包，不下载 Electron 二进制。
2. 准备一个兼容的 Windows x64 底包 ZIP（本次使用 1.4.2 便携包），选择与源文件不同的输出位置。底包中的运行环境由 `tools/base-runtime.json` 固定，`ws` 与 `qrcode-terminal` 由 `tools/mobile-runtime.json` 固定。
3. 用 Python 3.10+ 在仓库根目录执行以下命令（把底包路径换成你的实际位置）：

```sh
python tools/package.py ../MERIDIAN-1.4.2-LIVE-win-x64.zip
python tools/verify.py dist/MERIDIAN-1.6.1-LIVE-win-x64.zip
python tools/package.py ../MERIDIAN-1.4.2-LIVE-win-x64.zip --edition performance
python tools/verify.py dist/MERIDIAN-Performance-1.6.1-LIVE-win-x64.zip --edition performance
```

开发版必须传入 `--preview`。正式版本须省略该参数。程序按应用版本编译根目录的 `MERIDIAN.exe`，自动填写 Windows 版本资源、预发布标志和清单。

完整版脚本读取底包中列入 `tools/base-runtime.json` 的 1,242 个条目，并从本地 `app/node_modules` 选取 `tools/mobile-runtime.json` 锁定的 30 个文件，逐一检查 SHA-256，再放入当前项目的 25 个 `Tools` 辅助脚本、程序代码、字体、协议、文档、`LICENSE`、`NOTICE`、`TRADEMARK.md` 以及 `third_party/sensor-runtime/` 中的许可清单与全文，写入新的 `INTEGRITY-SHA256.txt`。输出已存在时可以用 `--out` 指定新文件，或先归档旧输出。

**MERIDIAN** 保留全部飞行仪表、游戏遥测和性能监控。**MERIDIAN Performance** 仅保留待机时钟、本机性能监控和相应演示。两者都支持桌面、副屏、手机和平板、双主题与开机自启。分别解压到独立目录，双击各自的 `MERIDIAN.exe`。两个版本分别保存偏好与配对信息，原有完整版配置不迁移。

Performance 从同一份源码按 `tools/editions.py` 的清单构建。它复用底包中的 71 个运行环境文件和 30 个移动端依赖文件，只包含 5 个辅助脚本。游戏专用模块、星图、舰船资源、gRPC 和游戏口令入口均不装入。共享脚本中，单行 `// @flight-only` 和成对的 `// @flight`、`// @endflight` 标记完整版本专有逻辑。新增模块需要明确列入清单。测试解压后的精简版请运行 `node tools/test-performance.cjs "<解压目录>/runtime/resources/app"`。

这是一套使用已有运行环境的组装流程。它不会重新编译 Electron、`SensorBridge.exe` 或其他本机库。修改 C# 文件需要另行编译桥接程序并刷新相应底包哈希。升级 Electron 或依赖时，应先在独立的 Windows 环境中检查新运行库并审阅哈希差异，再更新清单。当前脚本只适配随附的运行环境。源码归档本身不包含 Electron 二进制；如果在本机从源码打开图形界面，需要使用已有的匹配版本。

## 历史记录 · 1.5.0 验收

本版使用 Node.js 24。源码根目录执行 `npm --prefix app test`，本版共 242 项。测试目录不存在、没有用例、任一测试文件缺少实际通过的用例或用例失败时，测试命令会返回非零状态。依赖安装和测试可在解压的源码包中进行，`check_repo.py` 另需 Git 索引。

- **底包**　1.4.2 Windows x64 的 SHA-256 为 `b6e42d7bd288be453987f1a3b39dcb978e65e936c6c941e04bc8b27e96a27097`。在解压前核对。
- **成品**　便携版剔除开发脚本。验证程序会确认应用清单的其他字段与源码一致。把 `MERIDIAN_TEST_APP` 设为解压后的 `runtime/resources/app` 绝对路径，再从源码根目录执行同一套测试。
- **显示**　使用独立的临时 Windows 运行环境和 `tools/check-display.cjs` 检查两套主题、连续定格截图、手机回环连接与刷新。实机另查驾驶席、量子出入、起降、炮手、受击提示、换屏和长时间双端运行。
- **启动**　`Check-Startup.cmd` 只读列出目录权限并核对文件。请勿公开本地路径或用户名。同一压缩包在新目录能启动时，优先检查原解压父目录的限制。

## 交付与隐私

两个便携包为 `MERIDIAN-1.6.1-LIVE-win-x64.zip` 与 `MERIDIAN-Performance-1.6.1-LIVE-win-x64.zip`，源码快照为 `MERIDIAN-1.6.1-Source.zip`。在本机计算成品 SHA-256 后再发布。源码归档仅从已审阅的 Git 树导出，排除依赖目录、账户信息、网络票据、配置、传感器快照、原始回放和开发日志。

## 安全与支持

请勿在 Issue 中提交配对码、局域网地址、口令、用户配置、`attributes.xml`、完整日志、原始对局记录、角色与合约标识或个人截图原图。敏感问题请使用仓库 **Security → Report a vulnerability**（GitHub Private Vulnerability Reporting，需仓库维护者启用）；若该入口不可用，请只说明问题类型，等待维护者给出私密渠道。详见 [SECURITY.md](../SECURITY.md)。
