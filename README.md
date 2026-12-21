<p align="center"><img src="docs/meridian.svg" width="750" alt="MERIDIAN"></p>

# MERIDIAN 1.1 LIVE

**独立飞行仪表　·　Windows x64　·　960 × 640　·　只读遥测**

为《星际公民》和一块五寸副屏设计。离地时看高度，巡航时看速度，加力时罗盘收成扇面，能量条随之展开。临时提醒沿用原有刻度和数字，结束后自动退回主表。所有切换都由数据驱动，无需专门的操作键。1.1 补上起降共用停泊剪影、四面盾与独立加力条、A 版警示三角和 60 秒新动效预览。

## 1.1 动效预览

下面三段 GIF 都取自 1.1 自带的 60 秒新动效时间轴（`Start-1.1-Demo.cmd`），按仪表页面拆开，方便看清每一页的设计和动画。

### Flight · 起航、飞行与着陆

从 `400i` 登舰欢迎到离地收轮；巡航段里护盾恢复会点亮罗盘外弧；进近时放下起落架，接地后转入橙色 `Landed`。

<p align="center"><img src="docs/demo-flight.gif" width="540" height="360" alt="MERIDIAN Flight 页 1.1 动效：400i 登舰、离地收轮、护盾恢复点亮罗盘外弧、放下起落架进近、接地 Landed"></p>

### Defense · 护盾与加力

单面受击放大受损方向，多面受击展开四面盾；加力条从低量、耗尽到回充，单面受击时仍可与加力同屏。

<p align="center"><img src="docs/demo-defense.gif" width="540" height="360" alt="MERIDIAN Defense 页 1.1 动效：单面受击放大、四面盾展开、加力耗尽与回充、单面受击与加力条同屏"></p>

### Missile · 导弹与诱饵

导弹警报按来袭状态保持；四面盾上的加力条可与导弹同屏，独立导弹页显示诱饵计数和散射，两者共用 A 版警示三角。

<p align="center"><img src="docs/demo-missile.gif" width="540" height="360" alt="MERIDIAN Missile 页 1.1 动效：四面盾上的导弹警报与加力、独立导弹页、诱饵计数与散射"></p>

## 在电脑上使用

从 [Releases](../../releases) 页面下载 `MERIDIAN-1.1-LIVE-win-x64.zip` 并完整解压。打开 `START-HERE.html` 阅读离线使用指南。升级前先在托盘退出旧版，配置目录会原地沿用。当前版本标签为 `v1.1`，应用清单版本为 `1.1.0`。源代码 ZIP 不含 Electron、依赖库或已编译的传感器桥。

| 入口 | 用途 |
| --- | --- |
| `Start-Live.cmd` | 连接本机游戏，按显示设置选择副屏，缺少合适显示器时回退窗口 |
| `Start-1.1-Demo.cmd` | 60 秒循环查看 1.1 新动效：四面盾、加力条、导弹与起降 |
| `Start-Demo-Screen.cmd` | 在目标屏幕上查看 156 秒完整离线演示 |
| `Start-Demo.cmd` | 在普通窗口里查看 156 秒完整离线演示 |
| `Start-Preview.cmd` | 在普通窗口里查看实时游戏数据 |
| `Configure-Telemetry.cmd` | 设置遥测口令或恢复自动读取 |
| `Start-SensorBridge.cmd` | 可选的硬件传感器桥，沿用旧版入口，需要额外权限 |

也可以右键托盘图标，选择“预览 1.1 新动效 · 60 秒”进入短演示；之后从托盘返回实时监控即可。升级到 1.1 会先查找当前 Windows 用户已有的配置目录。

[使用与排障](docs/START-HERE.md) · [事件条件与时间表](docs/INSTRUMENTS.md) · [版本记录](CHANGELOG.md) · [构建与发布](docs/RELEASE.md)

## 1.1 的新变化

- **起降共用停泊剪影。** 加入空中收放轮、进近、复飞、接地回弹和 Landed 转场。起飞和降落不再各用一套造型。
- **四面盾与独立加力条。** 多面受击时展开上、下、左、右四面盾，单面受击放大方向；护盾恢复时罗盘外弧逐格亮起。四面盾另有加力条，支持低量、耗尽、回充、再次加力和满量反馈，单面受击可与加力同屏。
- **独立导弹页。** 导弹警报按来袭状态保持，投放诱饵时计数和散射联动；它与四面盾统一使用 A 版警示三角，不推测导弹方向、距离或命中。
- **警示灯常亮。** 托盘可以切换“警示灯常亮（关闭量子与战斗联闪）”，选择会保留。

## 飞行中的细节

- **两种燃料，两个轮廓。** 氢燃料用液滴，量子燃料用四角星。航向盘的 96 根刻度旋开，四根一组接成 24 层轮廓。速度退到左下角，另一个油箱的余量留在百分比下方。
- **各自按 75%、50%、25% 提醒。** 以遥测原值为准。同一帧跨多档时显示较低的一档。跃迁、抵达和驱动冷却优先，燃料页约 2.79 秒后自动收回。
- **加力有完整的消耗过程。** 触发、受限、耗尽、回充和充满分别由输入、限制标志和储量驱动。罗盘回到圆形时保留航向。
- **护盾给出方位和净损失。** 连击累积在同一页。低优先级故障显示明确名称后缩成缩写。近障信号仅提示危险，不推测方向。
- **量子航行有明确的终点。** 左右两列提示灯随 ETA 靠拢，末段联闪可以在系统托盘中改成常亮。正常抵达与中断分别处理。
- **日常读数尽量保持稳定。** 过载峰值不会触发独立页面。武器常开不触发驾驶席火控页。无效高度、旧帧和短时断流分别处理。

## 本地开发

使用 Node.js 24、npm 和 Python 3.10 或更高版本。在源码根目录执行以下命令。测试通过回环地址上的临时端口产生合成数据，不需要运行游戏。

```sh
cd app
npm ci --ignore-scripts --no-fund --no-audit
npm test
```

要在本机运行图形界面，在 `app` 目录执行下面命令，安装包含 Electron 45.8.2 的开发依赖（会下载 Electron 运行时二进制，所以不加 `--ignore-scripts`），然后运行演示或实时窗口。上面的 `npm ci --ignore-scripts` 只用于测试，不下载 Electron。

```sh
npm ci --no-fund --no-audit
npm run demo
# 或 npm start
```

不想下载 Electron 时，也可用便携版自带的运行程序加载此目录：

```powershell
& 'C:\Apps\MERIDIAN-1.1-LIVE-win-x64\runtime\MERIDIAN.exe' (Get-Location).Path --demo --windowed
```

请将示例路径替换为实际的便携版目录，并先从托盘退出已经运行的仪表程序。待机基础指标可独立工作。

## 程序结构

| 位置 | 职责 |
| --- | --- |
| [meridian.js](app/src/renderer/v5/meridian.js) | 双峰标志、字标的矢量路径与绘制动画 |
| [profile.cjs](app/src/profile.cjs) | 新安装与旧配置目录的选择 |
| [main.cjs](app/src/main.cjs) | 进程、窗口、托盘、显示目标、短演示入口与本地设置 |
| [telemetry](app/src/telemetry) | 本机 gRPC、只读消息转换、协议及缺值处理 |
| [director.js](app/src/renderer/v5/director.js) | 区分驾驶、量子、步行、EVA、炮手、乘员与地面状态 |
| [motion.js](app/src/renderer/v5/motion.js) | 页面交接、加力、登舰、环境与编组 |
| [flight-signals.js](app/src/renderer/v5/flight-signals.js) | 护盾、起落架、导弹/诱饵及加力的状态边沿判断 |
| [events.js](app/src/renderer/v5/events.js) | 油量档位、故障与临时页面时限，并承载 FlightSignals |
| [flight-display.js](app/src/renderer/v5/flight-display.js) | 1.1 的四面盾、单面受击、起降、导弹与加力绘制 |
| [contours.js](app/src/renderer/v5/contours.js) | 从航向盘到液滴和四角星的曲线插值、液面和速度位置 |
| [studio.js](app/src/renderer/v5/studio.js) | 临时画面、刻度过渡和原位读数动画 |
| [feed.js](app/src/renderer/v5/feed.js) | 仅由 demo.html 加载的 20 Hz 合成轨迹与 60 秒短演示数据 |
| [tests](tests) | 状态、定时、主模式、模拟传输与完整回放测试 |
| [third_party/sensor-runtime](third_party/sensor-runtime/README.md) | 可选传感器桥第三方运行库的版本、来源与许可全文 |

正式版本标为 **1.1 LIVE**，应用清单版本为 `1.1.0`。离线入口标注 DEMO。实时入口只读取本机游戏遥测，程序不发送游戏控制命令。检测到旧版的本机配置目录时原地沿用，避免移动遥测口令。请勿提交原始遥测、个人日志、授权配置或完整游戏目录。

本项目为独立作品。相关名称用于说明适配对象。第三方组件与发布说明见 [THIRD_PARTY.md](THIRD_PARTY.md)。

## 许可

本项目原创的源代码、文档和随附应用资源采用 [Apache License 2.0](LICENSE)。第三方组件保留各自许可，见 [THIRD_PARTY.md](THIRD_PARTY.md) 与 [第三方传感器运行库声明](third_party/sensor-runtime/README.md)。`MERIDIAN` 名称、双峰标志及品牌素材的商标使用边界见 [TRADEMARK.md](TRADEMARK.md)。版权与归属声明见 [NOTICE](NOTICE)。
