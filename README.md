[English](README.en.md)　·　[下载稳定版](https://github.com/NoctiluxM5/MERIDIAN/releases/latest)　·　[使用指南](docs/INSTRUMENTS.md)　·　[参与开发](CONTRIBUTING.md)

# MERIDIAN 子午线　·　1.6.1

![HORIZON · Origin 400i 掠过晨光中的地平线](docs/preview-16/horizon.webp)

## 你只管飞。

量子航行还剩几秒？落地前离地面还有多高？刚才那一炮，打在哪面盾上？

**等你看向副屏，答案已经在那里。**

MERIDIAN 是为《星际公民》设计的只读副屏仪表。飞行界面上没有按钮，不用绑键，也不用手动翻页。它从游戏遥测中判断你正在做什么，让最要紧的信息先出现，等这一刻过去，再把画面还给飞行仪表。

**[官网互动演示 · meridian.moe ↗](https://meridian.moe/)**　滚动页面或按下播放，跟着罗盘进入量子航行，再看仪表切换到 HORIZON 浅色主题。

[▶ 1.6 预告片 ↗](https://www.youtube.com/watch?v=kwl0AwXuBJo)　·　[▶ 1.6 完整教程 ↗](https://www.youtube.com/watch?v=T4w896d3gvw)<br>
[1.2 连接教程 ↗](https://youtu.be/BMVQTmeN3sg?t=114)　·　[从源码运行](#从源码运行)

<p align="center">
  <a href="https://www.youtube.com/watch?v=kwl0AwXuBJo"><img src="docs/meridian-1.6-youtube.jpg" width="640" alt="观看 MERIDIAN 1.6 预告片，封面为带有双峰标志的橙色芯片"></a><br>
  <strong><a href="https://www.youtube.com/watch?v=kwl0AwXuBJo">▶ MERIDIAN 1.6 预告片</a></strong> · YouTube · 0:46 · 4K60
</p>

> **Linux 源码预览 · 基于 1.6.1**　桌面和移动端可以独立选择显示模式。Linux 版仍待游戏实机验证。[实机验证清单](README.en.md#linux-test-checklist)

> **Windows x64 · 1.6.1**　[完整版 · 飞行与性能监控](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.6.1/MERIDIAN-1.6.1-LIVE-win-x64.zip)　·　[Performance · 纯性能监控](https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.6.1/MERIDIAN-Performance-1.6.1-LIVE-win-x64.zip)　·　[更新说明](docs/releases/1.6.1.md)

## 从坐进驾驶席的那一刻起

<p align="center"><img src="docs/preview-16/fleet.webp" width="510" alt="Fury、Carrack、Javelin、600i 行政版和 F8C 行政版的登舰动画"></p>

从一架 Fury 到一艘 Javelin，舰影和船名随船型调整。600i 和 F8C 行政版也有各自的登舰画面。192 个型号均有俯视轮廓，其中四款变体与同型舰共用轮廓。

坐进炮塔，仪表跟着换岗。切到火控，当前武器组、弹药和射击模式排到眼前。

| 炮手就位 | 火控与弹药 |
| :---: | :---: |
| ![Idris-M 炮手席](docs/horizon/gunner.png) | ![武器组与剩余弹药](docs/horizon/fire-control.png) |

## 这一跳，到了还剩多少油？

校准时，先看这一箱油还能飞多远。起跳后，一旦拿到剩余距离，原来的位置就会换成本段预计消耗和抵达余量。**当前油量来自游戏，未来的油量是估算值。**

<p align="center"><img src="docs/preview-16/jump.webp" width="510" alt="模拟 M80 航程，顶部提示灯逐渐合拢，倒计时过渡至 Crusader 抵达画面"></p>

**ACCELERATION → CRUISE → APPROACHING**　进度条标出加速、巡航和接近目的地的分界。短途可能跳过巡航。中途起身去船舱，航程缩成顶部一条细线，保留预计剩余时间。坐回来，完整仪表接着显示。

**到那边，天还亮吗？** 站名上方会预报量子航行结束时的当地时间和光照。仪表需要准确识别目标地面站，并取得实时 ETA 和可靠的服务器时间，才会显示预报。抵达后，只有确认所在站点且时间可靠时，顶栏才显示当地时间。只知道星球名称时，不再显示 REF 参考时间。

<details>
<summary>读懂燃料预测和量子驱动器识别</summary>

- **EST. RANGE** 用 Gm 表示预计续航。校准时可能还没有可靠的目标距离。
- **EST. BURN** 表示飞完剩余航程需要消耗的满箱百分比。**ARRIVAL** 是预计抵达余量，**LOW** 表示预计燃料不足。
- 仪表从 59 款驱动器中按尺寸筛选，再比对距离随时间的变化。以 M80 为例，`STOCK` 表示暂用原厂参数，`~ XL-1` 表示沿用上次估计，`XL-1` 表示本次航程已匹配。短途或采样不足时可能无法区分型号。
- 倒计时归零不会单独触发抵达动画。目标名为空时，仪表尝试用实际位置补全。驱动器冷却收至底部小条。

</details>

**离线预览**　下载并解压源码后，用浏览器打开 [launch/Quantum.html](launch/Quantum.html)。预览使用模拟的 M80 航程，无需启动游戏。空格暂停或继续，`F` 切换四倍速，`→` 快进 5 秒，`T` 切换主题，`R` 重播。

## 余光里，分得清轻重

贴地飞行时，抬头告警沿屏幕上缘展开，雷达高度和下降速度仍然可见。护盾受击时，四面的余量同时亮出来，哪一面最薄，一眼就能找到。

<p align="center"><img src="docs/horizon/pull-up.png" width="510" alt="低空飞行时的 PULL UP 告警和雷达高度"></p>

### 把手机横过来，就是一块副屏

![手机横屏显示四面护盾、来袭导弹与加力状态](docs/mobile-defense.png)

手机或平板扫码即可连接，也可以在浏览器输入地址和六位配对码。个人设备可选择记住 30 天。**局域网传输未加密，请只在可信的专用网络使用。**

**两块屏幕，各看各的。** 在完整版设置中启用「独立显示」，桌面端选「常驻性能仪表 · 含 SC 服务器帧率」，移动端选「仅星际公民」。这样，电脑上能看到帧时间曲线，手机上能看到进近时的雷达高度。切回「同步显示」后，两端都跟随桌面端的选择。

**MERIDIAN 1.2 连接教程**　[01:54 电脑设置](https://youtu.be/BMVQTmeN3sg?t=114) · [02:12 桌面副屏](https://youtu.be/BMVQTmeN3sg?t=132) · [02:30 手机和平板](https://youtu.be/BMVQTmeN3sg?t=150)

## 刚才那一下卡顿，发生了什么？

<p align="center"><img src="docs/preview-16/perf.webp" width="510" alt="性能总览切入 GPU 高负载特写，再回到帧时间曲线"></p>

帧率数字已经恢复，帧时间曲线上还留着一根尖峰。配合 1% LOW、CPU、GPU 和内存负载，可以看清当时电脑的状态。你可以让性能页常驻，也可以让它在进入《星际公民》时自动切到飞行仪表。

**MERIDIAN** 包含飞行仪表与电脑性能监控，**MERIDIAN Performance** 专注电脑性能监控。两版都保留待机时钟。

两版的「桌面渲染」默认选中「均衡」。想降低负载可选「节能」（最高 30 FPS），想在高分辨率副屏上看清更多细节可选「高清」或「原生」。均衡、高清和原生最高均为 60 FPS。

在中英文设置窗口中选好显示器和主题，拖动时间轴就能预览各个场景。手动双击根目录的 `MERIDIAN.exe` 会打开或唤回设置窗口。关闭设置后，已有仪表继续运行。开机自启动只恢复已保存的输出，不弹出设置或配对窗口。需要配对时，请在设置中启用手机并保存。

## 从连接副屏到着陆

<p align="center">
  <a href="https://www.youtube.com/watch?v=T4w896d3gvw"><img src="docs/meridian-1.6-walkthrough.jpg" width="640" alt="观看子午线 1.6 完整教程，封面为 400i 登舰画面和奥里森日落仪表"></a><br>
  <strong><a href="https://www.youtube.com/watch?v=T4w896d3gvw">▶ MERIDIAN 1.6 完整教程</a></strong><br>
  YouTube · 11:01 · 4K60 · 英语旁白及字幕
</p>

<p align="center">
  <a href="https://youtu.be/T4w896d3gvw?t=40">00:40 手机配对</a>　·　<a href="https://youtu.be/T4w896d3gvw?t=288">04:48 量子油耗</a><br>
  <a href="https://youtu.be/T4w896d3gvw?t=447">07:27 护盾受击</a>　·　<a href="https://youtu.be/T4w896d3gvw?t=586">09:46 进近着陆</a>
</p>

## 从源码运行

先退出正在运行的 MERIDIAN。请使用 Node.js 24，桌面预览还需在 PATH 中提供 Electron 45.8.2。

```sh
cd app
npm ci --ignore-scripts
npm test
npm run demo
```

在 Windows 上运行 `npm start` 会打开设置并恢复已配置的输出。源码运行与便携版共用本机偏好。原生入口源码在 [LauncherSource](launch/LauncherSource)，帧率采集在 [frames](app/tools/frames)。Windows 打包流程见[构建与验证](docs/RELEASE.md)。

## Linux · 源码预览

本分支已将 [solariz 的贡献](https://github.com/NoctiluxM5/MERIDIAN/pull/1) 适配到 MERIDIAN 1.6.1。如果发布页提供 Linux 包（`MERIDIAN-*-linux-x64.tar.gz`），下载并解压后双击 `linux_start.sh` 即可，无需联网，并会把 MERIDIAN 加入应用菜单。Ubuntu 24.04 及更高版本可能需要先由管理员完成[一次性设置](docs/START-HERE.md#ubuntu-沙箱)。从源码包启动时，同一文件会先下载并校验 Electron 45.8.2 和锁定版本的依赖。

```sh
./linux_start.sh
```

不带参数启动会打开设置。未运行游戏时可选「保存并演示」。[查看 Wine、Proton、显卡读数与使用限制](docs/START-HERE.md#linux-说明)

MERIDIAN 是独立的《星际公民》玩家项目，与 Cloud Imperium Games 和 Roberts Space Industries 无隶属或背书关系。仪表只读取遥测，不向游戏发送控制指令。提交反馈前请遮住配对码、局域网地址、口令和个人信息。

项目原创代码、文档与应用资源采用 [Apache License 2.0](LICENSE)。名称、双峰标志与品牌素材的使用见[商标说明](TRADEMARK.md)。[归属声明](NOTICE) · [第三方许可](THIRD_PARTY.md) · [传感器运行库](third_party/sensor-runtime/README.md)
