<p align="center"><img src="docs/meridian.svg" width="750" alt="MERIDIAN"></p>

# MERIDIAN 1.1 LIVE

**独立飞行仪表　·　Windows x64　·　960 × 640　·　只读遥测**

为《星际公民》和五英寸副屏设计的独立飞行仪表。离地时关注高度，巡航时看速度，加力时航向盘会收成扇形并展开加力条；护盾受击、燃料偏低、导弹来袭等提醒会短暂切换画面，结束后自动回到主仪表。页面切换完全由遥测数据驱动，不需要为副屏设置按键。1.1 新增了起飞和降落共用的飞船停泊图形、四面护盾与独立加力条、带感叹号的三角警示图标，以及 60 秒新动效预览。

## 1.1 动效预览

下面三段 GIF 都取自 1.1 自带的 60 秒新动效时间轴（`Start-1.1-Demo.cmd`），按仪表画面拆开，方便看清每一页的设计和动画。

### Flight · 起飞、巡航与着陆

从 `400i` 登舰欢迎画面开始，离地后收起起落架；巡航时护盾恢复会点亮航向盘外圈的弧线；进近时放下起落架，触地后切换到橙色的 `Landed` 画面。

<p align="center"><img src="docs/demo-flight.gif" width="540" height="360" alt="MERIDIAN Flight 页 1.1 动效：400i 登舰欢迎、离地后收起起落架、护盾恢复点亮航向盘外圈、放下起落架进近、触地后显示 Landed"></p>

### Defense · 护盾与加力

只有一面护盾受击时，画面会突出受损方向；多面受击时展开四面护盾。加力条会显示余量偏低、耗尽和回充；单面受击时，护盾和加力条可以同时显示。

<p align="center"><img src="docs/demo-defense.gif" width="540" height="360" alt="MERIDIAN Defense 页 1.1 动效：只有一面护盾受击时突出受损方向、多面受击时展开四面护盾、加力余量偏低与耗尽、回充、单面受击与加力条同时显示"></p>

### Missile · 导弹与诱饵

导弹来袭警告会一直保留到警报解除，四面护盾画面中可以同时看到加力条。独立导弹页会显示诱饵余量，以及投放诱饵时的散射动画。两种画面都使用相同的带感叹号的三角警示图标。

<p align="center"><img src="docs/demo-missile.gif" width="540" height="360" alt="MERIDIAN Missile 页 1.1 动效：四面护盾画面上的导弹警告与加力条、独立导弹页、诱饵余量与散射动画"></p>

## 在电脑上使用

从 [Releases](../../releases) 页面下载 `MERIDIAN-1.1-LIVE-win-x64.zip` 并完整解压。打开 `START-HERE.html` 阅读离线使用指南。升级前请先从托盘退出旧版；原有的配置目录会继续使用。当前发布标签为 `v1.1`，应用清单版本为 `1.1.0`。源代码 ZIP 不包含 Electron、依赖库或已编译的传感器桥。

| 入口 | 用途 |
| --- | --- |
| `Start-Live.cmd` | 连接本机游戏；按显示设置选择副屏，找不到合适的显示器时改用普通窗口 |
| `Start-1.1-Demo.cmd` | 60 秒循环播放 1.1 新动效：四面护盾、加力条、导弹与起降 |
| `Start-Demo-Screen.cmd` | 在指定屏幕上播放 156 秒完整离线演示 |
| `Start-Demo.cmd` | 在普通窗口中播放 156 秒完整离线演示 |
| `Start-Preview.cmd` | 在普通窗口中查看实时游戏数据 |
| `Configure-Telemetry.cmd` | 设置遥测口令，或恢复自动读取 |
| `Start-SensorBridge.cmd` | 可选的硬件传感器桥（沿用旧版入口，需要管理员权限） |

也可以右键单击托盘图标，选择“预览 1.1 新动效 · 60 秒”播放短演示，之后从托盘返回实时监控即可。升级到 1.1 时，程序会优先查找当前 Windows 用户已有的配置目录。

[使用与排障](docs/START-HERE.md) · [事件条件与时间表](docs/INSTRUMENTS.md) · [版本记录](CHANGELOG.md) · [构建与发布](docs/RELEASE.md)

## 1.1 的新变化

- **起飞和降落共用一套停泊图形。** 新增空中收起或放下起落架、进近、复飞、触地回弹和 `Landed` 转场。起飞和降落不再各用一套图形。
- **四面护盾与独立加力条。** 多面受击时展开上、下、左、右四面护盾，只有一面受击时突出受损方向；护盾恢复时，航向盘外圈的弧线会逐格点亮。四面护盾画面另有一条独立的加力条，会显示余量偏低、耗尽、回充、再次加力和加满等状态；单面受击时，加力条仍可同时显示。
- **独立导弹页。** 导弹来袭警告会一直保留到警报解除；投放诱饵时，诱饵余量和散射动画会同步变化。独立导弹页和四面护盾画面使用相同的带感叹号的三角警示图标。画面只反映遥测给出的状态，不推测导弹方向、距离或是否命中。
- **警示灯常亮。** 托盘中可以开启“警示灯常亮”，让量子抵达提示和战斗警报不再闪烁；选择会被保留。

## 页面与提醒细节

- **两种燃料，两种图形。** 氢燃料提示使用液滴，量子燃料提示使用四角星。提示出现时，航向盘的 96 根刻度会散开，每四根一组，拼成 24 层轮廓；速度数值移到左下角，另一种燃料的余量显示在百分比下方。
- **分别在 75%、50%、25% 时提醒。** 是否触发以遥测原始数值为准；如果同一帧跨过多个档位，只显示较低的档位。跃迁、抵达和驱动冷却提醒优先，燃料提示约 2.79 秒后自动收起。
- **加力状态会完整呈现。** 开始加力、受限、耗尽、回充和充满，分别由按键输入、限制标志和剩余量驱动。加力结束后，收起的航向盘会恢复成圆形，并保留当前航向。
- **护盾提醒会标出方向和净损失。** 连续受击会合并在同一画面中；优先级较低的故障先显示完整名称，再缩写显示。近距障碍提示只表示存在危险，不推断方向。
- **量子航行有明确的终点。** 航向盘两侧的提示灯会随着预计到达时间逐渐靠拢，最后连续闪烁三次；可在托盘中改为常亮。正常抵达和跃迁中断会分别处理。
- **日常数值尽量不打断主画面。** 过载峰值不会单独弹出页面；武器一直开启也不会触发驾驶席火控页。高度无效、遥测帧过期或短暂断流时，会按各自情况处理。

## 本地开发

使用 Node.js 24、npm 和 Python 3.10 或更高版本。在源码根目录执行以下命令。测试会在回环地址的临时端口上生成合成数据，不需要运行游戏。

```sh
cd app
npm ci --ignore-scripts --no-fund --no-audit
npm test
```

要在本机运行图形界面，请在 `app` 目录执行下面的命令，安装开发依赖（其中包含 Electron 45.8.2，安装时会下载运行时，所以不要加 `--ignore-scripts`），然后运行演示或实时窗口。上面的 `npm ci --ignore-scripts` 只用于测试，不会下载 Electron。

```sh
npm ci --no-fund --no-audit
npm run demo
# 或 npm start
```

不想下载 Electron 时，也可以用便携版自带的运行程序加载此目录：

```powershell
& 'C:\Apps\MERIDIAN-1.1-LIVE-win-x64\runtime\MERIDIAN.exe' (Get-Location).Path --demo --windowed
```

请将示例路径替换为实际的便携版目录，并先从托盘退出已经运行的仪表程序。即使没有连接游戏，待机页也会显示本机的硬件基础指标。

## 程序结构

| 位置 | 职责 |
| --- | --- |
| [meridian.js](app/src/renderer/v5/meridian.js) | 双峰标志与字标的矢量路径及绘制动画 |
| [profile.cjs](app/src/profile.cjs) | 选择新安装或旧版的配置目录 |
| [main.cjs](app/src/main.cjs) | 应用进程、窗口、托盘、显示目标、短演示与本地设置 |
| [telemetry](app/src/telemetry) | 本机 gRPC 连接、只读消息转换、协议与缺值处理 |
| [director.js](app/src/renderer/v5/director.js) | 区分驾驶、量子、步行、EVA、炮手、乘员与地面状态 |
| [motion.js](app/src/renderer/v5/motion.js) | 页面切换、加力、登舰、环境与编组动画 |
| [flight-signals.js](app/src/renderer/v5/flight-signals.js) | 判断护盾、起落架、导弹/诱饵与加力的状态变化 |
| [events.js](app/src/renderer/v5/events.js) | 燃料档位、故障与临时页面时长，并承载 FlightSignals |
| [flight-display.js](app/src/renderer/v5/flight-display.js) | 1.1 新增的四面护盾、单面受击、起降、导弹与加力绘制 |
| [contours.js](app/src/renderer/v5/contours.js) | 航向盘、液滴与四角星之间的曲线插值，以及液面和速度位置 |
| [studio.js](app/src/renderer/v5/studio.js) | 临时画面、刻度转场和原位数值动画 |
| [feed.js](app/src/renderer/v5/feed.js) | 供 demo.html 使用的 20 Hz 合成轨迹与 60 秒短演示数据 |
| [tests](tests) | 状态、时序、主模式、模拟传输与完整回放测试 |
| [third_party/sensor-runtime](third_party/sensor-runtime/README.md) | 可选传感器桥所用第三方运行库的版本、来源与许可全文 |

正式版显示为 **1.1 LIVE**，应用清单版本为 `1.1.0`；离线演示会标注 DEMO。实时模式只读取本机游戏遥测，不会向游戏发送控制命令。检测到旧版的配置目录时，程序会继续使用该目录，无需手动迁移遥测口令。请勿提交原始遥测、个人日志、授权配置或完整游戏目录。

本项目为独立作品，文中出现的相关名称仅用于说明适配对象。第三方组件与发布信息见 [THIRD_PARTY.md](THIRD_PARTY.md)。

## 许可

本项目原创的源代码、文档和随附应用资源采用 [Apache License 2.0](LICENSE)。第三方组件保留各自许可，见 [THIRD_PARTY.md](THIRD_PARTY.md) 与 [第三方传感器运行库声明](third_party/sensor-runtime/README.md)。`MERIDIAN` 名称、双峰标志及品牌素材的商标使用边界见 [TRADEMARK.md](TRADEMARK.md)。版权与归属声明见 [NOTICE](NOTICE)。
