**简体中文** · [English](README.en.md)　　**[下载 Windows x64 便携版](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.5.0/MERIDIAN-1.5.0-LIVE-win-x64.zip)**　·　[快速开始](#第一次使用)　·　[更新记录](https://github.com/NoctiluxM5/MERIDIAN/releases/tag/v1.5.0)

![MERIDIAN 1.5.0 LIVE · HORIZON](docs/horizon/horizon.gif)

**把《星际公民》的飞行仪表放在手边。** MERIDIAN 在 Windows 上只读连接游戏。驾驶、跃迁、进入炮塔，仪表随你切换。桌面副屏、手机、平板可以共用一条遥测连接，移动端扫码即用。

**第一次打开？** 完整解压便携包，双击 `Start-Horizon-Demo.cmd`。无需启动游戏，108 秒看完登舰与量子航行演示。[连接实机](#接入游戏) · [手机配对](#手机配对) · [▶ 1.6 预告片（Dev Only）](https://www.youtube.com/watch?v=kwl0AwXuBJo) · [1.2 连接教程](https://youtu.be/BMVQTmeN3sg?t=114)

## 从 Fury 到 Javelin

登上 Fury，短小的机身停在画面中央。换成 Javelin，狭长的舰艏与舰尾几乎横贯整块屏幕。**17 家厂商、192 个型号**，船名、剪影和推进器尾迹随舰型排布。600i 和 F8C 行政版登舰时，从五套专属动画中随机播放一套。其他型号沿用两套常规动画。下面是用程序的模拟遥测渲染的六艘船。

<p align="center"><img width="48%" src="docs/horizon/fury.png" alt="Mirai · Fury">
<img width="48%" src="docs/horizon/scorpius.png" alt="RSI · Scorpius"></p>

<p align="center"><img width="48%" src="docs/horizon/cutlass-black.png" alt="Drake · Cutlass Black">
<img width="48%" src="docs/horizon/400i.png" alt="Origin · 400i"></p>

<p align="center"><img width="48%" src="docs/horizon/carrack.png" alt="Anvil · Carrack">
<img width="48%" src="docs/horizon/javelin.png" alt="Aegis · Javelin"></p>

<details>
<summary>看 400i 的另一套登舰动画，或直接找自己的船</summary>

<p align="center"><img width="68%" src="docs/horizon/400i-boarding.gif" alt="Origin 400i 斜切登舰动画"></p>

双击 `Start-Random-Boarding.cmd`，或在托盘选择 **Random boarding**。用 **Boarding controls → Find ship and hold** 按厂商选船。演示窗口中按空格定格，← / → 换船，V 换构图，R 重播。退出演示请选择 **Return to live monitoring**。

</details>

## 一次跃迁，三种结尾

倒计时最后几秒，灯带从两侧向中央合拢。确认抵达时，圆环沿地平线展开，显示目的地。跨星系时，它会变成轨道图。

<p align="center"><img width="48%" src="docs/horizon/tunnel.png" alt="量子航行末段的倒计时和灯带">
<img width="48%" src="docs/horizon/arrival.png" alt="正常量子抵达后的目的地和星系"></p>

<p align="center"><img width="48%" src="docs/horizon/pyro.png" alt="从 Stanton 进入 Pyro 的轨道图">
<img width="48%" src="docs/horizon/interrupted.gif" alt="量子航行提前结束，隧道收束，仪表重新接管"></p>

提前结束跃迁时，隧道从中间断开，仪表保留目标、剩余距离和进度。若遥测不足以判断是否到达，画面会标明 **UNCONFIRMED**。[查看提前退出的静帧](docs/horizon/interrupted.png)

## 从炮手席看本舰

坐进炮塔，先看舰体轮廓，再看武器编组、可用数与射击模式。**188 个型号的本舰俯视图**也用于四面护盾页。没有匹配图形时，仪表沿用通用图标。轮廓用于辨认本舰，不指示具体炮塔位置。

<p align="center"><img width="48%" src="docs/horizon/gunner.png" alt="Idris-M 炮手入座与本舰俯视轮廓">
<img width="48%" src="docs/horizon/fire-control.png" alt="炮手火控、武器编组与护盾读数"></p>

## 贴地飞行时，读数留在原位

靠近障碍物时，**PROX** 只点亮顶部灯带。离地、收轮且雷达高度有效时，**PULL UP** 根据下降速度提前提醒，触发高度最低 10 米、最高 120 米。放轮后立即解除。紧急拉起、导弹、四面护盾和加力余量可以同时显示。

<p align="center"><img width="48%" src="docs/horizon/prox.png" alt="近距提示保留速度和罗盘">
<img width="48%" src="docs/horizon/pull-up.png" alt="拉起、导弹、护盾和加力并发显示"></p>

<details>
<summary>查看 Idris-M 四面护盾与登舰演示时间点</summary>

<p align="center"><img width="64%" src="docs/horizon/idris-m.png" alt="Idris-M 在四面护盾中显示本舰轮廓"></p>

`Start-Fleet-Demo.cmd` 依次演示 400i、Scorpius 和 Idris-M，约第 27 秒进入炮手席，第 39 秒看四面盾。所有演示均使用模拟飞行数据。

</details>

## 同一段航程，两种底色

桌面副屏可以留在深色，手边的平板换成 **Horizon Light**。切换时，航向、速度和加力余量留在原位，当前动画接着播放。两端默认深色，分别记住上次的选择。

<p align="center"><img src="docs/horizon/flight-light.gif" width="540" alt="浅色飞行仪表上的航向盘、速度和加力余量随飞行变化"></p>

电脑端在托盘的「桌面主题」中选择。手机或平板轻点仪表，打开「Display options → Theme」。移动端偏好保存在当前浏览器的这个站点下。

<details>
<summary>沿途一瞥 · Orison、Levski 与两艘行政版</summary>

量子航行结束，穿梭机掠过 Orison 的浮空平台，或是一艘小船从 Levski 的矿井里飞出。抵达画面短暂停留，随后回到飞行仪表。

<p align="center"><img width="48%" src="docs/horizon/orison.gif" alt="浅色主题下 Orison 的浮空平台与飘落的花瓣"> <img width="48%" src="docs/horizon/levski.gif" alt="深色主题下小型飞船从 Levski 矿井升空"></p>

Origin 600i 和 Anvil F8C 行政版各有五套登舰动画。实机登舰时，桌面和手机会看到同一套。运行 `Start-Random-Boarding.cmd`，从托盘选船并定格，按 **V** 换构图，按 **R** 重播。

<p align="center"><img width="48%" src="docs/horizon/600i-executive.gif" alt="Origin 600i 行政版浅色登舰动画"> <img width="48%" src="docs/horizon/f8c-executive.gif" alt="Anvil F8C 行政版深色登舰动画"></p>

以上五段动图均由 1.5 仪表使用模拟遥测绘制。

</details>

<p align="center">
  <a href="https://www.youtube.com/watch?v=kwl0AwXuBJo"><img src="docs/meridian-1.6-youtube.jpg" width="640" alt="观看 MERIDIAN 1.6 预告片，封面为带有双峰标志的橙色芯片"></a><br>
  <strong><a href="https://www.youtube.com/watch?v=kwl0AwXuBJo">▶ MERIDIAN 1.6 预告片</a></strong> · Dev Only · YouTube · 0:46 · 4K60<br>
  <sub>1.6 仍在 <a href="https://github.com/NoctiluxM5/MERIDIAN/tree/dev"><code>dev</code></a> 分支开发中。当前稳定版为 <a href="https://github.com/NoctiluxM5/MERIDIAN/releases/tag/v1.5.0">1.5.0</a>。</sub>
</p>

## 第一次使用

在游戏电脑上下载 [`MERIDIAN-1.5.0-LIVE-win-x64.zip`](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.5.0/MERIDIAN-1.5.0-LIVE-win-x64.zip) 并完整解压。便携包已带运行环境，GitHub 的 `Source code` 压缩包仅供开发使用。升级前先从系统托盘退出旧版，再解压到新文件夹。已有设置会沿用。

**想先看效果？** 无需启动游戏。在解压目录中双击 `Start-Demo.cmd`，即可在普通窗口里看一轮 220 秒的演示。想直接试手机，运行 `Start-Mobile-Demo.cmd`，用手机相机扫描电脑上的二维码。

**托盘菜单语言**　右击 Windows 托盘中的双峰图标，选择 **Language / 语言 → 简体中文**。菜单默认英语，切换后自动记住。仪表、配对页和设置页仍为英文。

**MERIDIAN 1.2 连接教程**　[01:54 电脑设置](https://youtu.be/BMVQTmeN3sg?t=114) · [02:12 桌面副屏](https://youtu.be/BMVQTmeN3sg?t=132) · [02:30 手机和平板](https://youtu.be/BMVQTmeN3sg?t=150)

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

**在游戏主菜单看到时钟是正常的。** 进入游戏后，步行时显示生命体征与环境读数，登舰时显示对应舰影和船名，进入驾驶席后切到飞行仪表。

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

图中和 1.2 连接教程中的二维码只供演示。实际使用请扫描程序生成的配对码。

- **屏幕适配**　超宽屏并排显示主表与辅助读数。接近方形的内屏会重新排列目的地与校准环。浏览器能识别实体铰链时，关键读数会避开中缝。
- **临时切到后台**　页面暂停绘制。电脑端仍在运行、网络不变且原标签页保留时，可尝试恢复连接。断线后的恢复凭据最长保留 12 小时。
- **需要重新扫码**　主动断开、切换电脑网卡、关闭移动输出或退出电脑端后，从托盘选「Connect mobile device」重新配对。

</details>

> **配对码请保密。** 局域网传输使用未加密的 HTTP 和 WebSocket。不要把端口开放到公网，也不要在直播或截图中展示配对码。手机只接收仪表需要的数据。电脑会将合约标识替换为会话内编号，游戏口令、账户资料和原始帧留在电脑上。详见[隐私与安全](SECURITY.md)。

<details>
<summary>更多飞行仪表与演示动图</summary>

## 一次飞行，看仪表怎么变

### 离地与着陆

离地后，雷达高度和爬升速度接替停泊读数。起落架收起，地平线卷成航向盘。进近时，同一艘飞船的剪影重新展开。只有游戏确认接地，支柱才会压缩回弹，橙色画面随即显示 `LANDING COMPLETE`。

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

</details>

## 常见问题

| 现象 | 先检查这里 |
| --- | --- |
| 双击后没有窗口，进程随即退出 | 将原 ZIP 完整解压到自己可写的新目录，避开原先受限的父目录。运行 `Check-Startup.cmd` 可校验文件并查看 Windows 目录权限。 |
| 桌面仪表连续退出后暂停 | 检查本地日志，再从托盘开启「桌面副屏」。已配对的移动端可以继续使用。 |
| 在驾驶席仍只显示时钟或 `NO FRAMES` | 查看托盘连接状态，检查遥测开关与口令，再选「Reconnect」。游戏遥测地址为本机 `127.0.0.1:2942`。 |
| 扫码后网页打不开 | 选择与手机同网段的电脑网卡，避开 VPN 和虚拟网卡。检查访客网络隔离、路由器客户端隔离和防火墙专用网络权限。 |
| 仪表显示在主屏窗口 | 从「Display location」手动指定副屏。自动模式按 960 × 640 物理像素识别，找不到匹配屏幕时会回到窗口模式。 |
| 出现 `LINK HOLD` 或 `--` | 前者表示暂时没有新帧，仪表先冻结读数，约 2.5 秒后回到待机。后者表示该项数据缺失或无效。 |
| CPU 温度或功耗缺失 | CPU 温度和封装功耗缺失时，先在待机页查看托盘提示。重启电脑或换到新目录后，从当前解压目录运行一次 `Start-SensorBridge.cmd` 并确认 Windows 权限请求。若旧版桥仍在运行，先在任务管理器核对它的文件位置，仅结束自己旧版目录中的 `SensorBridge.exe`。本版不会自动结束其他进程或创建开机任务。 |

[完整使用指南](docs/START-HERE.md) · [1.5.0 更新说明](docs/releases/1.5.0.md) · [版本记录](CHANGELOG.md) · [反馈问题](https://github.com/NoctiluxM5/MERIDIAN/issues/new/choose)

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
| `Start-Fleet-Demo.cmd` | 舰影、炮手与护盾，50 秒 |
| `Start-Mobile-Fleet-Demo.cmd` | 移动端舰影演示 |
| `Start-Horizon-Demo.cmd` | 登舰和量子航行，108 秒 |
| `Start-Horizon-Screen.cmd` | 在副屏全屏播放 Horizon |
| `Start-Mobile-Horizon-Demo.cmd` | 移动端 Horizon 演示 |
| `Start-Random-Boarding.cmd` | 随机登舰与指定型号定格 |
| `Start-Random-Boarding-Screen.cmd` | 副屏全屏随机登舰 |
| `Start-Mobile-Random-Boarding.cmd` | 移动端随机登舰 |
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
& 'C:\Apps\MERIDIAN-1.5.0-LIVE-win-x64\runtime\MERIDIAN.exe' (Get-Location).Path --demo --windowed
```

如果本机已有匹配的 Electron 45.8.2 命令，也可以运行 `npm run demo` 或 `npm start`。应用版本为 `1.5.0`。[构建和校验便携包](docs/RELEASE.md)

**Linux 原生运行（源码启动）**　MERIDIAN 也可以在 Linux 上原生运行，无需通过 Wine。从源码目录启动时，请使用 `./launch/linux/meridian.sh --live`（需在 `PATH` 中提供 Linux 版 Electron 45.8.2，或设置 `MERIDIAN_ELECTRON=/path/to/electron`）。Wine / Proton 下运行的《星际公民》同样监听本机 `127.0.0.1:2942`，程序会自动扫描常见 Wine、LUG-Helper、Lutris、Bottles 和 Steam / Proton 目录中的 `attributes.xml`（也支持 `SC_TELEMETRY_PROFILE_ROOT` 与 `SC_TELEMETRY_PASSPHRASE`）。NVIDIA 显卡读数在可用时调用 `nvidia-smi`（检查 `PATH`、`/usr/bin`、`/usr/local/bin`）。保存口令需要系统密钥环，例如 KWallet 或 GNOME Keyring。未安装系统密钥环时，自动读取 `attributes.xml` 仍然可用，只是不能手动保存口令。若启动脚本提示 Chromium 沙箱无法启动，请按提示处理，或显式运行 `./launch/linux/meridian.sh --live --no-sandbox`（或设置 `MERIDIAN_NO_SANDBOX=1`）。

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
