# MERIDIAN 1.1 LIVE · 构建与发布

显示名为 **MERIDIAN 1.1 LIVE**，应用清单与锁文件版本为 `1.1.0`（有效 semver），Git 标签与 GitHub Release 使用 `v1.1`。

## 首次整理仓库

在包含 README.md 的源码根目录操作。源码归档包含完整应用源码、资源、测试、离线文档、构建工具以及 `LICENSE`、`NOTICE`、`TRADEMARK.md` 和第三方许可文本；不包含运行时、`node_modules`、生成文件、Git 身份或历史。新建仓库时可先设为 private。

```sh
git init -b main
git add .
git diff --cached --stat
python tools/check_repo.py
```

在 Git 索引里确认只包含预期的源码、文档和许可文本。仓库的 `origin` 由发布者配置。GitHub Actions 配置会在检出后分别使用 Windows 和 Linux 运行测试，不需要游戏凭据。

## 本地重建

1. 使用 Node.js 24、npm 和 Python 3.10 或更高版本；在 `app` 目录执行 `npm ci --ignore-scripts --no-fund --no-audit` 与 `npm test`。`--ignore-scripts` 只用于测试与打包，不下载 Electron 二进制。
2. 准备一个兼容的 Windows x64 底包 ZIP（当前 1.1 便携包，或此前的 1.0/1.1 底包），选择与源文件不同的输出位置。底包中的运行环境仍由 `tools/base-runtime.json` 固定。
3. 用 Python 3.10+ 在仓库根目录执行以下命令（把底包路径换成你的实际位置）：

```sh
python tools/package.py ../MERIDIAN-1.1-LIVE-win-x64.zip
python tools/verify.py dist/MERIDIAN-1.1-LIVE-win-x64.zip
```

脚本只读取底包中列入 `tools/base-runtime.json` 的 1,242 个条目，逐一检查 SHA-256，再放入当前项目的 7 个启动脚本、程序代码、字体、协议、文档、`LICENSE`、`NOTICE`、`TRADEMARK.md` 以及 `third_party/sensor-runtime/` 中的许可清单与全文，写入新的 `INTEGRITY-SHA256.txt`。输出已存在时可以用 `--out` 指定新文件，或先归档旧输出。

这是一套使用已有运行环境的组装流程。它不会重新编译 Electron、`SensorBridge.exe` 或其他本机库。修改 C# 文件需要另行编译桥接程序并刷新相应底包哈希。升级 Electron 或依赖时，应先在独立的 Windows 环境中检查新运行库并审阅哈希差异，再更新清单。当前脚本只适配随附的运行环境。`app/package.json` 的 Electron 依赖是给本机开发/测试用的开发依赖；它不表示便携包内会放入 npm 下载的 Electron。

## 1.1 包含的变化

- 起降共用停泊剪影：加入空中收放轮、进近、复飞、接地回弹与 Landed 转场。
- 单面受击放大方向；1.55 秒内多面受击展开四面盾；护盾恢复时对应外弧逐格亮起。
- 四面盾加独立加力条，支持低量、耗尽、回充、再次加力与满量反馈；单面受击可与加力同屏。
- 独立导弹页与四面盾使用 A 版警示三角；导弹警告按来袭状态保持，诱饵投放时计数与散射联动。
- 新增 `Start-1.1-Demo.cmd` 与托盘“预览 1.1 新动效”入口：60 秒循环查看本次新动效。156 秒完整演示与实时配置保持不变。
- 托盘选项改为“警示灯常亮（关闭量子与战斗联闪）”。

更细的触发条件和演示时间见 [INSTRUMENTS.md](INSTRUMENTS.md)。

## 发布前验收

2026-12-21 在 Windows x64、Node.js 24.19.0、Python 3.14.7 上的自动检查：

- [x] `npm ci --ignore-scripts`、`npm test` 全部通过（当前 28 项；覆盖 1.1 的 60 秒新动效时间轴、组件顺序、合成 gRPC 回环、156 秒完整驱动与元数据）。
- [x] `npm audit`（含 dev）未报告已知漏洞；JS/CJS 语法检查通过。
- [x] 模拟 `git init`/`git add .` 后 `python tools/check_repo.py` 通过。
- [x] `tools/package.py` 从底包重建、`tools/verify.py` 校验通过；重新解压的便携包与 ZIP 内容一致。

发布前仍须由发布者在实际硬件上确认：

- [ ] 在 Windows x64 上将便携包解压到新的本地路径，分别试普通窗口、目标 960 × 640 副屏、Windows 显示缩放及拔插回退。
- [ ] 运行 60 秒 `Start-1.1-Demo.cmd` 至少两轮：确认单面受击、四面盾与加力条、导弹与诱饵、空中放轮、复飞、接地和循环。
- [ ] 运行 156 秒完整演示至少一整轮；留意三次氢燃料和一次量子燃料提醒、连续护盾受击、加力归零、NAV / SCM 与抵达联闪。切换常亮选项后再看一次。
- [ ] 完成一次实际登舰与降落。巡航时开盾开武器，确认没有持续占用主表。分别检查两种燃料在游戏内和副屏的提示时机。
- [ ] 确认退出游戏、短暂停流、口令失效和重连后没有残留大页；在托盘设置并清除一次遥测口令，重启后确认读取正确。测试未启用传感器桥时的基础监控。
- [ ] 如需可选传感器：单独执行 `Start-SensorBridge.cmd`，确认 UAC 提权、真实 CPU 温度/功耗/风扇读数和退出行为。
- [ ] 再次检查日志、游戏个人数据、口令、系统路径和原始遥测未进入版本库或便携包。

## 发布物与校验值

本版 GitHub Release `v1.1` 发布以下两个附件（品牌包与演示动图为工作区本地资料，不随本版 Release 发布）：

| 交付物 | SHA-256 |
| --- | --- |
| `MERIDIAN-1.1-LIVE-win-x64.zip` | `8cb2f89130e7f037a566c898447d79c9a65870a3125a9dcc016e93a3f4bc5351` |
| `MERIDIAN-1.1-LIVE-GitHub.zip`（源码快照） | 见 Release 页面附注；GitHub 自动生成的源码归档来自同一 `v1.1` 标签 |

`docs/RELEASE.md` 本身不进入便携包，因此其内容不参与便携包的完整性哈希。发布时，GitHub 自动生成的源码归档来自同一提交；若另外上传现成的源码 ZIP，请把其哈希记录在 Release 说明中，而不要写入会被该 ZIP 包含的文档（避免自引用）。重新生成便携包后请同时更新上表中的哈希。

## 安全与支持

请勿在 Issue 中提交口令、用户配置、`attributes.xml`、完整日志、原始对局记录、角色与合约标识或个人截图原图。敏感问题请使用仓库 **Security → Report a vulnerability**（GitHub Private Vulnerability Reporting，需仓库维护者启用）；若该入口不可用，请只说明问题类型，等待维护者给出私密渠道。详见 [SECURITY.md](../SECURITY.md)。
