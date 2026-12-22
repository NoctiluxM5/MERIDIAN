# MERIDIAN 1.3.0 LIVE

**简体中文** · [English](README.en.md)　｜　**[下载 Windows x64 便携版](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.3.0/MERIDIAN-1.3.0-LIVE-win-x64.zip)** · [1.3.0 更新日志](https://github.com/NoctiluxM5/MERIDIAN/releases/tag/v1.3.0) · [所有版本](https://github.com/NoctiluxM5/MERIDIAN/releases)

**把《星际公民》的飞行仪表放到手机、平板或桌面副屏上。** 起飞时看爬升率，量子抵达前看灯带倒数，交火时看四面护盾。MERIDIAN 在 Windows 上以只读方式连接游戏，自动切换页面，无需额外按键。手机扫码即可在浏览器中使用，无需安装 App。

[![点击观看 MERIDIAN 1.2 的 4K 演示与连接教程。左侧是双峰标志，右侧是待机时钟和硬件读数。](docs/meridian-1.2-youtube.jpg)](https://www.youtube.com/watch?v=BMVQTmeN3sg)

**[▶ 观看演示与连接教程](https://www.youtube.com/watch?v=BMVQTmeN3sg)**　YouTube · 3 分 15 秒 · 4K 60 帧 · 中英文字幕

[00:52 量子航行](https://youtu.be/BMVQTmeN3sg?t=52) · [01:18 战斗](https://youtu.be/BMVQTmeN3sg?t=78) · [01:54 电脑设置](https://youtu.be/BMVQTmeN3sg?t=114) · [02:12 桌面副屏](https://youtu.be/BMVQTmeN3sg?t=132) · [02:30 手机和平板](https://youtu.be/BMVQTmeN3sg?t=150)

## 1.3.0 新增仪表

服务器帧率降至 **15 FPS 或以下**时，底栏展开实时提醒。仪表根据飞行环境切换航向、高度与升降率、深空加速度和过载。拉起、导弹、四面盾与加力可同时显示。完整离线演示的最后 64 秒还展示了合约、炮手和医疗页面。程序界面统一为英文，游戏返回的文字保留原语言。[更新说明](docs/releases/1.3.0.md)

<p align="center"><img src="docs/1.3.0-flight.png" width="48%" alt="深空飞行与低帧提醒"> <img src="docs/1.3.0-defense.png" width="48%" alt="四面盾并发告警"></p>

1.3.0 离线演示，左图为服务器 15 FPS 提醒，右图为四面盾、拉起、导弹和加力同时显示。

## 第一次使用

在游戏电脑上下载 [`MERIDIAN-1.3.0-LIVE-win-x64.zip`](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.3.0/MERIDIAN-1.3.0-LIVE-win-x64.zip) 并完整解压。便携包已带运行环境，GitHub 的 `Source code` 压缩包仅供开发使用。升级前先从系统托盘退出旧版，再解压到新文件夹。已有设置会沿用。

**想先看效果？** 无需启动游戏。在解压目录中双击 `Start-Demo.cmd`，即可在普通窗口里看一轮 220 秒的演示。想直接试手机，运行 `Start-Mobile-Demo.cmd`，用手机相机扫描电脑上的二维码。

### 接入游戏

1. 打开《星际公民》的 **Options → Comms, FOIP, VR & Head Tracking**，启用遥测。
2. 按下表选择显示方式。所有 `.cmd` 文件都在电脑上运行。右键单击 Windows 系统托盘中的双峰图标即可打开菜单。
3. 仅当仪表提示 `SET PASSPHRASE` 或 `CHECK PASSPHRASE` 时，运行 `Configure-Telemetry.cmd`。只填写游戏内的**遥测口令**，切勿输入 RSI 账户密码。

| 显示方式 | 在电脑上操作 |
| --- | --- |
| 桌面副屏 | 按 `Win + P` 选「扩展」，把副屏设为横向。运行 `Start-Desktop.cmd`，从托盘的「Display location」选定副屏。 |
| 手机、平板或折叠屏 | 运行 `Start-Mobile.cmd`，扫描电脑上的配对码。此入口会关闭桌面仪表。 |
| 两边同时显示 | 先启用桌面副屏。在托盘中保持「Desktop display」开启，再勾选「Phone & tablet」并扫码。两端共用一条遥测连接。 |
| 下次沿用设置 | 运行 `Start-Live.cmd`。如果程序正在演示，也可以从托盘选「Return to live monitoring」。 |

**在游戏主菜单看到时钟是正常的。** 进入游戏后，步行时显示生命体征与环境读数，登舰时显示船名，进入驾驶席后切到飞行仪表。

桌面副屏和移动端可独立开关。首次启动默认只开桌面副屏。关掉两路输出，程序会暂停遥测和内置采样、关闭手机服务，保留托盘菜单。

### 手机配对

让电脑和移动设备接入**同一可信局域网**，并处于同一 IPv4 子网。电脑可以接网线，手机连同一路由器的 Wi-Fi。若 Windows 防火墙询问，只允许可信的专用网络。

1. 用系统相机扫描电脑配对窗口中的二维码，在浏览器打开链接。配对码两分钟内有效，用一次即失效。
2. 网页按可用宽高自动重排。系统允许旋转时，无需设置方向。若系统锁定竖屏，轻点仪表，在「Orientation」中选「Left」或「Right」。网页实际进入横屏后自动复位。轻点仪表可选「Full screen」或「Keep awake」。
3. 一次可连接一台移动设备。换机时，在托盘打开「Manage mobile device」，点击「Replace device」。新设备扫码成功后，旧设备才会断开。

轻点仪表，打开「Keep awake」。显示「Screen wake lock active」表示浏览器已获得系统亮屏锁。普通局域网 HTTP 通常只能使用兼容模式，首次需手动开启。它在页面内播放本地无声短片，可能占用音频通道。低电量、浏览器限制或系统策略仍可能让屏幕熄灭。离开页面或断开时会释放资源。返回后如有提示，请轻点「恢复亮屏」，也可从显示选项重试。

<details>
<summary>查看配对窗口、折叠屏适配与断线恢复</summary>

<p align="center"><img src="docs/mobile-pair.png" width="620" alt="配对窗口中的网卡选择、二维码和倒计时。图中是演示码，无法配对。"></p>

图中和影片中的二维码只供演示。实际使用请扫描程序生成的配对码。

- **屏幕适配**　超宽屏并排显示主表与辅助读数。接近方形的内屏会重新排列目的地与校准环。浏览器能识别实体铰链时，关键读数会避开中缝。
- **临时切到后台**　页面暂停绘制。电脑端仍在运行、网络不变且原标签页保留时，可尝试恢复连接。断线后的恢复凭据最长保留 12 小时。
- **需要重新扫码**　主动断开、切换电脑网卡、关闭移动输出或退出电脑端后，从托盘选「Connect mobile device」重新配对。

</details>

> **配对码请保密。** 局域网传输使用未加密的 HTTP 和 WebSocket。不要把端口开放到公网，也不要在直播或截图中展示配对码。手机只接收仪表需要的数据。电脑会将合约标识替换为会话内编号，游戏口令、账户资料和原始帧留在电脑上。详见[隐私与安全](SECURITY.md)。

## 一次飞行，看仪表怎么变

### 离地与着陆

离地后，雷达高度和爬升速度接替停泊读数。起落架收起，地平线卷成航向盘。进近时，同一艘飞船的剪影重新展开。只有游戏确认接地，支柱才会压缩回弹，画面随之变为橙色的 `Landed`。

<p align="center"><img src="docs/demo-flight.gif" width="540" alt="400i 登舰、离地、收起起落架、巡航、进近与触地的连续动画"></p>

### 量子航行

校准环展开成星轨。接近目的地时，两侧灯带随预计抵达时间向中央汇合，最后约一秒联闪三次。想让警示灯保持常亮，可在托盘勾选「Steady warning lights」，量子与战斗提醒都会保留。

<p align="center"><img src="docs/mobile-quantum.png" width="720" alt="手机横屏上的量子抵达倒计时，显示剩余距离、进度和两侧汇合的灯带"></p>

### 护盾、导弹与加力

单面受击时，仪表突出方向、余量和净损失。多面受击时，前、后、左、右四面护盾同时展开，位置固定。只有一面或两面护盾的舰船按实际分面显示。导弹来袭时，警告固定在右上角，加力余量显示在右下角。

<p align="center"><img src="docs/mobile-defense.png" width="720" alt="移动端四面护盾，右上方显示导弹来袭，右下方显示加力耗尽"></p>

<details>
<summary>查看桌面动图 · 护盾恢复、加力耗尽与诱饵投放</summary>

加力时，航向盘收成扇形，给余量条让出空间。余量降到 20% 时慢闪，耗尽时快闪。松开加力后，实际回充才显示 `REGEN`，充满后短暂显示 `READY`。

<p align="center"><img src="docs/demo-defense.gif" width="540" alt="单面受击转入四面护盾，加力条显示低余量、耗尽、回充和充满"></p>

导弹提示会一直保留到来袭信号解除。诱饵库存减少时，散射动画与余量同步更新。仪表不会据此推断导弹方位、距离或规避结果。

<p align="center"><img src="docs/demo-missile.gif" width="540" alt="导弹警告、连续投放诱饵及余量变化"></p>

</details>

### 燃料与环境提醒

航向盘的刻度会拼成液滴或四角星，分别代表氢燃料和量子燃料。两种燃料各自在余量降至 **75%、50%、25%** 时提醒，量子抵达与冷却提示优先。步行或舱外活动时，低气压、低血氧和温度突变会触发临时提醒。

以上画面使用演示数据。想重现这些片段，可运行 `Start-1.1-Demo.cmd` 观看 60 秒起降与战斗循环，或在手机演示开始约 33 秒时查看四面护盾。[查看所有触发条件与演示时间](docs/INSTRUMENTS.md)

## 常见问题

| 现象 | 先检查这里 |
| --- | --- |
| 在驾驶席仍只显示时钟或 `NO FRAMES` | 查看托盘连接状态，检查遥测开关与口令，再选「Reconnect」。游戏遥测地址为本机 `127.0.0.1:2942`。 |
| 扫码后网页打不开 | 选择与手机同网段的电脑网卡，避开 VPN 和虚拟网卡。检查访客网络隔离、路由器客户端隔离和防火墙专用网络权限。 |
| 仪表显示在主屏窗口 | 从「Display location」手动指定副屏。自动模式按 960 × 640 物理像素识别，找不到匹配屏幕时会回到窗口模式。 |
| 出现 `LINK HOLD` 或 `--` | 前者表示暂时没有新帧，仪表先冻结读数，约 2.5 秒后回到待机。后者表示该项数据缺失或无效。 |
| CPU 温度或功耗缺失 | CPU 温度和封装功耗缺失时，先在待机页查看托盘提示。重启电脑或换到新目录后，从当前解压目录运行一次 `Start-SensorBridge.cmd` 并确认 Windows 权限请求。若旧版桥仍在运行，先在任务管理器核对它的文件位置，仅结束自己旧版目录中的 `SensorBridge.exe`。本版不会自动结束其他进程或创建开机任务。 |

[完整使用指南](docs/START-HERE.md) · [版本记录](CHANGELOG.md) · [反馈问题](https://github.com/NoctiluxM5/MERIDIAN/issues/new/choose)

<details>
<summary>全部启动脚本</summary>

| 电脑端入口 | 用途 |
| --- | --- |
| `Start-Live.cmd` | 按保存的输出设置启动实时监控。程序已运行时，保留当前显示选择。 |
| `Start-Desktop.cmd` | 只用桌面副屏，关闭移动连接和局域网监听。 |
| `Start-Mobile.cmd` | 只用手机或平板，打开实时配对页。 |
| `Start-Preview.cmd` | 在普通窗口中查看实时遥测。 |
| `Start-Demo.cmd` | 在普通窗口查看 220 秒完整演示。 |
| `Start-Demo-Screen.cmd` | 在目标屏幕查看 220 秒完整演示。 |
| `Start-Mobile-Demo.cmd` | 只用移动端，循环播放约 64 秒的演示。 |
| `Start-1.1-Demo.cmd` | 循环播放保留的 60 秒起降与战斗演示。 |
| `Configure-Telemetry.cmd` | 设置遥测口令或恢复自动读取。 |
| `Start-SensorBridge.cmd` | 启动可选的硬件传感器桥。 |

便携包中的 `START-HERE.html` 可离线阅读。演示模式用模拟数据驱动飞行仪表，待机硬件读数来自本机。宣传片中的音乐和音效只用于视频。

</details>

## 开发与许可

<details>
<summary>从源码运行、测试与构建</summary>

需要 Node.js 24、npm 和 Python 3.10 或更高版本。在仓库根目录执行以下命令。测试在回环地址上使用模拟数据，无需游戏账号。

```sh
cd app
npm ci --ignore-scripts --no-fund --no-audit
npm test
```

上述安装会跳过 Electron 下载。先从托盘退出已运行的 MERIDIAN，再从 `app` 目录调用便携包中的运行程序。请按实际解压位置修改路径。

```powershell
& 'C:\Apps\MERIDIAN-1.3.0-LIVE-win-x64\runtime\MERIDIAN.exe' (Get-Location).Path --demo --windowed
```

如果本机已有匹配的 Electron 45.8.2 命令，也可以运行 `npm run demo` 或 `npm start`。应用版本为 `1.3.0`。[构建和校验便携包](docs/RELEASE.md)

</details>

<details>
<summary>源码导航</summary>

| 关注点 | 入口 |
| --- | --- |
| 窗口、托盘与配置目录 | [main.cjs](app/src/main.cjs) · [profile.cjs](app/src/profile.cjs) |
| 游戏数据与模拟轨迹 | [telemetry](app/src/telemetry) · [feed.js](app/src/renderer/v5/feed.js) |
| 移动配对与数据筛选 | [mobile-host.cjs](app/src/mobile-host.cjs) · [mobile-model.cjs](app/src/mobile-model.cjs) |
| 移动布局与回放 | [mobile-view.js](app/src/renderer/v5/mobile-view.js) · [mobile-player.js](app/src/renderer/v5/mobile-player.js) |
| 页面选择与事件优先级 | [director.js](app/src/renderer/v5/director.js) · [events.js](app/src/renderer/v5/events.js) |
| 起降与战斗 | [flight-signals.js](app/src/renderer/v5/flight-signals.js) · [flight-display.js](app/src/renderer/v5/flight-display.js) |
| 品牌、转场与读数 | [meridian.js](app/src/renderer/v5/meridian.js) · [motion.js](app/src/renderer/v5/motion.js) · [studio.js](app/src/renderer/v5/studio.js) |
| 燃料轮廓 | [contours.js](app/src/renderer/v5/contours.js) |
| 自动化测试 | [tests](tests) |

</details>

MERIDIAN 是独立的《星际公民》玩家项目，与 Cloud Imperium Games 和 Roberts Space Industries 无隶属或背书关系。仪表只读取遥测，不向游戏发送控制指令。提交反馈前请遮住配对码、局域网地址、口令和个人信息。

项目原创代码、文档与应用资源采用 [Apache License 2.0](LICENSE)。名称、双峰标志与品牌素材的使用见[商标说明](TRADEMARK.md)。[归属声明](NOTICE) · [第三方许可](THIRD_PARTY.md) · [传感器运行库](third_party/sensor-runtime/README.md)
