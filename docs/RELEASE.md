# MERIDIAN 1.2 LIVE · 构建与发布

显示名为 **MERIDIAN 1.2 LIVE**，应用清单与锁文件版本为 `1.2.0`（有效 semver），Git 标签与 GitHub Release 使用 `v1.2`。

## 首次整理仓库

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

## 本地重建

1. 使用 Node.js 24、npm 和 Python 3.10 或更高版本；在 `app` 目录执行 `npm ci --ignore-scripts --no-fund --no-audit` 与 `npm test`。`--ignore-scripts` 只用于测试与打包，不下载 Electron 二进制。
2. 准备一个兼容的 Windows x64 底包 ZIP（当前 1.2 便携包，或此前的 1.1 便携包），选择与源文件不同的输出位置。底包中的运行环境由 `tools/base-runtime.json` 固定，`ws` 与 `qrcode-terminal` 由 `tools/mobile-runtime.json` 固定。
3. 用 Python 3.10+ 在仓库根目录执行以下命令（把底包路径换成你的实际位置）：

```sh
python tools/package.py ../MERIDIAN-1.2-LIVE-win-x64.zip
python tools/verify.py dist/MERIDIAN-1.2-LIVE-win-x64.zip
```

脚本读取底包中列入 `tools/base-runtime.json` 的 1,242 个条目，并从本地 `app/node_modules` 选取 `tools/mobile-runtime.json` 锁定的 30 个文件，逐一检查 SHA-256，再放入当前项目的 10 个启动脚本、程序代码、字体、协议、文档、`LICENSE`、`NOTICE`、`TRADEMARK.md` 以及 `third_party/sensor-runtime/` 中的许可清单与全文，写入新的 `INTEGRITY-SHA256.txt`。输出已存在时可以用 `--out` 指定新文件，或先归档旧输出。

这是一套使用已有运行环境的组装流程。它不会重新编译 Electron、`SensorBridge.exe` 或其他本机库。修改 C# 文件需要另行编译桥接程序并刷新相应底包哈希。升级 Electron 或依赖时，应先在独立的 Windows 环境中检查新运行库并审阅哈希差异，再更新清单。当前脚本只适配随附的运行环境。源码归档本身不包含 Electron 二进制；如果在本机从源码打开图形界面，需要使用已有的匹配版本。

## 1.2 包含的变化

- 手机和平板浏览器显示：桌面副屏与移动端共用一条只读遥测连接，移动输出默认关闭。
- 扫码配对：配对窗口在本机生成一次性二维码，配对码两分钟有效；一次只支持一台移动设备，支持更换设备和断线后的页面恢复。
- 移动端布局：超宽巡航、量子校准与抵达、四面护盾等页面按可用视口、安全区和浏览器报告的铰链分区重排。
- 两路输出独立开关：没有可见仪表时暂停遥测与本机采样；关闭手机输出会撤销会话并关闭监听端口。
- 新增 `Start-Mobile.cmd`、`Start-Mobile-Demo.cmd`、`Start-Desktop.cmd` 和 64 秒移动端演示；1.1 的桌面布局、起降与战斗演示继续保留。
- 隐私边界：移动端只接收显示所需字段，合约标识替换为会话内编号；局域网使用明文 HTTP 和 WebSocket，仅限可信专用网络。
- 托盘“警示灯常亮”选项的说明文字改为“警示灯常亮（关闭闪烁提醒）”，功能不变。

更细的触发条件和演示时间见 [INSTRUMENTS.md](INSTRUMENTS.md)。

## 发布前验收

2026-12-21 在 Windows x64、Node.js 24.19.0、Python 3.14.7 上的自动检查：

- [x] `npm ci --ignore-scripts`、`npm test` 全部通过（**49 项**：核心 34 项、移动连接 7 项、输出开关与启动入口 8 项；覆盖回环 WebSocket、二维码模块生成、移动端只读数据筛选、合成 gRPC 回环、156 秒完整驱动与元数据）。
- [x] `npm audit` 未报告已知漏洞；JS/CJS 语法检查通过。
- [x] 在 Git 索引中执行 `python tools/check_repo.py` 通过（111 个 tracked 文件；运行时 1,272 个固定条目）。
- [x] `tools/package.py` 从底包重建、`tools/verify.py` 校验通过（`OK 1362 files, 1272 pinned dependencies, version 1.2.0`）；两次重建哈希一致；重新解压的便携包与 ZIP 内容一致。
- [x] 脱敏检查：源码与便携包文本未发现真实用户名、个人路径、令牌、私钥或真实局域网地址；测试中的 IP 均为专用测试地址。展示图片使用演示数据；配对示意图的二维码经解码只包含文档专用地址 `192.0.2.10` 和明显无效的占位票据，不含真实配对码。

发布前仍须由发布者在实际硬件上确认：

- [ ] 在 Windows x64 上将便携包解压到新的本地路径，分别试普通窗口、目标 960 × 640 副屏、Windows 显示缩放及拔插回退。
- [ ] 检查桌面副屏与手机/平板两路输出的独立开关、手机单独连接、扫码过期、更换设备、切到后台后恢复、切换网卡和端口释放。
- [ ] 用真实手机、平板或折叠屏检查横屏、竖握提示、展开内屏、浏览器地址栏与工具栏、安全区和显示比例；核对导弹、诱饵和加力提示的逻辑。
- [ ] 运行 60 秒 `Start-1.1-Demo.cmd` 至少两轮：确认单面受击、四面护盾与加力条、导弹与诱饵、空中放下起落架、复飞、触地和循环。
- [ ] 运行 156 秒完整演示至少一整轮；留意三次氢燃料和一次量子燃料提醒、连续护盾受击、加力耗尽、NAV / SCM 切换和抵达时连续闪烁三次。切换常亮选项后再看一次。
- [ ] 完成一次实际登舰与着陆。巡航时打开护盾和武器，确认没有一直占用主仪表；检查两种燃料在游戏内和副屏的提示时机。
- [ ] 确认退出游戏、短暂断流、口令失效和重连后没有残留的大幅提示；在托盘中设置并清除一次遥测口令，重启后确认读取正确。
- [ ] 如需可选传感器：单独执行 `Start-SensorBridge.cmd`，确认 Windows 管理员权限提示、真实 CPU 温度/功耗/风扇数据和退出行为。

## 发布物与校验值

本版 GitHub Release `v1.2` 发布以下两个附件（品牌包与演示动图为工作区本地资料，不随本版 Release 发布）：

| 交付物 | SHA-256 |
| --- | --- |
| `MERIDIAN-1.2-LIVE-win-x64.zip` | `e5b5ce942ff68b2d20871169bd8a387832d40cf56c6dd09e1780faf1ba2edff6` |
| `MERIDIAN-1.2-Source.zip`（源码快照） | 见 Release 页面附注；GitHub 自动生成的源码归档来自同一 `v1.2` 标签 |

`docs/RELEASE.md` 本身不进入便携包，因此其内容不参与便携包的完整性哈希。发布时，GitHub 自动生成的源码归档来自同一提交；若另外上传现成的源码 ZIP，请把其哈希记录在 Release 说明中，而不要写入会被该 ZIP 包含的文档（避免自引用）。重新生成便携包后请同时更新上表中的哈希。

## 安全与支持

请勿在 Issue 中提交配对码、局域网地址、口令、用户配置、`attributes.xml`、完整日志、原始对局记录、角色与合约标识或个人截图原图。敏感问题请使用仓库 **Security → Report a vulnerability**（GitHub Private Vulnerability Reporting，需仓库维护者启用）；若该入口不可用，请只说明问题类型，等待维护者给出私密渠道。详见 [SECURITY.md](../SECURITY.md)。
