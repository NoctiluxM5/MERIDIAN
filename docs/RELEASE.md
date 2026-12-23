# MERIDIAN 1.4.2 LIVE · 构建与验证

HORIZON 的应用清单与依赖锁文件使用 `1.4.2`，本次交付为独立的 Windows x64 便携包与源码快照。公开发行记录以仓库 Releases 为准。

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

## Actions 发版预览

将两个工作流放入默认分支后，在 Actions 中选择 **MERIDIAN release preview → Run workflow**。选择含有这两个工作流的已审阅分支，填写与 `app/package.json` 和锁文件两处版本一致的 `X.Y.Z`，例如 `1.4.2`。以标签运行时，标签名须为 `vX.Y.Z`。也可从仓库内的工作流通过 `uses: ./.github/workflows/release-preview.yml` 调用，传入同名参数，读取 `live_sha256` 和 `source_sha256` 两个输出。

预览固定使用触发时的提交。Windows 和 Linux 检查通过后，工作流校验底包，组装、验证并解压便携包，再针对解压目录运行测试。源码包从同一提交导出，检查提交号、文件清单和 CRC。允许重复预览同一版本，不创建标签或 Release。

默认只在运行摘要显示提交号、底包信息、文件名、大小与 SHA-256。勾选 `upload_preview` 后会保留 3 天的 Actions 附件，公开仓库的已登录读者可下载。解开外层附件后，在两个 ZIP 所在目录运行 `sha256sum --check SHA256SUMS.txt`。核对时以运行摘要中的两个哈希为准，外层附件有独立的哈希。

预览的底包版本与目标版本相互独立。可长期沿用兼容的底包。更换时一并审阅工作流中的 `BASE_VERSION`、`BASE_SHA256` 和下文的运行时清单。历史版本的本地重建仍使用对应的原始底包。

## 本地重建

1. 使用 Node.js 24、npm 和 Python 3.10 或更高版本；在 `app` 目录执行 `npm ci --ignore-scripts --no-fund --no-audit` 与 `npm test`。`--ignore-scripts` 只用于测试与打包，不下载 Electron 二进制。
2. 准备一个兼容的 Windows x64 底包 ZIP（本次使用 1.4.1 便携包），选择与源文件不同的输出位置。底包中的运行环境由 `tools/base-runtime.json` 固定，`ws` 与 `qrcode-terminal` 由 `tools/mobile-runtime.json` 固定。
3. 用 Python 3.10+ 在仓库根目录执行以下命令（把底包路径换成你的实际位置）：

```sh
python tools/package.py ../MERIDIAN-1.4.1-LIVE-win-x64.zip
python tools/verify.py dist/MERIDIAN-1.4.2-LIVE-win-x64.zip
```

脚本读取底包中列入 `tools/base-runtime.json` 的 1,242 个条目，并从本地 `app/node_modules` 选取 `tools/mobile-runtime.json` 锁定的 30 个文件，逐一检查 SHA-256，再放入当前项目的 18 个启动脚本、程序代码、字体、协议、文档、`LICENSE`、`NOTICE`、`TRADEMARK.md` 以及 `third_party/sensor-runtime/` 中的许可清单与全文，写入新的 `INTEGRITY-SHA256.txt`。输出已存在时可以用 `--out` 指定新文件，或先归档旧输出。

这是一套使用已有运行环境的组装流程。它不会重新编译 Electron、`SensorBridge.exe` 或其他本机库。修改 C# 文件需要另行编译桥接程序并刷新相应底包哈希。升级 Electron 或依赖时，应先在独立的 Windows 环境中检查新运行库并审阅哈希差异，再更新清单。当前脚本只适配随附的运行环境。源码归档本身不包含 Electron 二进制；如果在本机从源码打开图形界面，需要使用已有的匹配版本。

## 1.4.2 验收

本次运行的 `npm test` 合计 214 项，覆盖遥测与回环连接、桌面与移动端、控制菜单、起降、近地提醒、量子航行和异常退出。使用模拟输入，不需要游戏账号。对解压后的便携版可将环境变量 `MERIDIAN_TEST_APP` 设为该目录内 `runtime/resources/app` 的绝对路径，然后在源码目录执行 `npm --prefix app test`。`tools/verify.py` 核对清单、源码、启动脚本、离线观测表、依赖和版本。实机测试请隐去配对信息和个人数据。

| 实机检查 | 预期结果 |
| --- | --- |
| 用 Corsair 等高翼舰船登舰，横竖屏间旋转 | 舰名基线稳定，翼尖可遮挡字底，厂商名仍可读 |
| 选择不同厂商的舰船，切换炮手和驾驶席 | 长舰名在橙色区内换行，白字不越界，舰影和外环收进火控表，未匹配时使用通用图形 |
| 放轮进近、悬停、接地、停稳 | 确认接地后显示两行同字号的 LANDING COMPLETE，随后回到地面仪表 |
| 跃迁正常结束、跨星系、提前结束、丢失末段读数 | 检查目的地和退出文案，紧急告警优先 |
| 贴地、放轮和起飞，切换耦合状态 | PROX 不占主屏，放轮撤回 PULL UP，起飞仪表连续 |
| 托盘切换简体中文并重启 | 菜单记住选择，其他窗口及仪表仍为英语 |
| 服务器提供 15、16、17 FPS，以及零值、缺数 | 15 出现，稳定高于 15 满两秒或达到 17 退出，零值和缺数隐藏 |
| 雷达高度与海拔分别失效，盾面受击时下降 | 仅有效离地高度参与拉起判断，导弹与加力不被遮挡 |
| 换炮手席、换约、取消追踪或重连 | 武器和目标跟随当前数据，过期提示不补播 |
| 倒地、直接死亡、重生和原地获救 | 对照事件顺序和新旧地点，核实生命值恢复规则 |
| Windows 扩展副屏，切换 100% 与 125% 缩放 | 目标屏占满，无边缘残留，预览仍有普通窗口边框 |
| 待机时分别停用、启动当前目录的传感器桥 | 托盘状态随数据更新，旧数据超过 5 秒即作废 |
| 手机扫码，打开「Keep awake」，前台静置超过两轮自动锁屏时间 | 分别记录显示的模式和实际是否熄屏，检查省电模式的影响 |
| 连续左右横放、竖握、切换全屏，再尝试系统锁定竖屏 | 默认始终正向，手动左转和右转仅用于竖屏，横屏后自动复位 |
| 折叠屏展开、分屏和合拢 | 读数避开浏览器已报告的物理铰链，当前事件继续播放 |
| 切后台、回前台、关闭亮屏、断开连接 | 隐藏时释放亮屏，返回后恢复或提示轻点重试，断开后不继续播放 |
| 量子校准与取消、正常退出和提前中止 | 明确对准时短暂延长校准页，取消时能退出，无 ETA 时不编造倒计时 |

## 交付与隐私

便携文件名为 `MERIDIAN-1.4.2-LIVE-win-x64.zip`，源码快照为 `MERIDIAN-1.4.2-Source.zip`。在本机计算成品 SHA-256 后再发布。源码归档仅从已审阅的 Git 树导出，排除依赖目录、账户信息、网络票据、配置、传感器快照、原始回放和开发日志。

## 安全与支持

请勿在 Issue 中提交配对码、局域网地址、口令、用户配置、`attributes.xml`、完整日志、原始对局记录、角色与合约标识或个人截图原图。敏感问题请使用仓库 **Security → Report a vulnerability**（GitHub Private Vulnerability Reporting，需仓库维护者启用）；若该入口不可用，请只说明问题类型，等待维护者给出私密渠道。详见 [SECURITY.md](../SECURITY.md)。
