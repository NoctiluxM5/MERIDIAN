[English](README.en.md) · [dev](https://github.com/NoctiluxM5/MERIDIAN/tree/dev) · [参与开发](CONTRIBUTING.md) · [稳定版下载](https://github.com/NoctiluxM5/MERIDIAN/releases/latest)

# MERIDIAN · 1.6.0-dev

这里是 MERIDIAN 1.6 的开发源码。计划推出两个版本。**MERIDIAN** 集成《星际公民》飞行仪表和电脑性能监控，**MERIDIAN Performance** 专注于电脑性能监控。两版均保留待机时钟。Windows 实机测试正在进行。日常使用请前往 [稳定版说明](https://github.com/NoctiluxM5/MERIDIAN/blob/main/README.md)。

![MERIDIAN · Origin 400i](docs/horizon/horizon.gif)

## 这一版有什么变化

- 在性能仪表上看帧时间、1% LOW 和 CPU、GPU、内存负载。可以保持性能页常驻，也可以在进入《星际公民》后自动切换到飞行仪表。
- 在双语设置中选择屏幕和主题，拖动时间轴预览场景。Windows 便携版支持可选的登录自启动。
- 手机和平板可扫码或用网址加六位码连接，个人设备可选择记住 30 天。仅在可信专用局域网使用，传输未加密。
- 192 个舰船型号都有俯视轮廓，四款变体复用同型舰影。

## 量子航行

桌面和移动端共用同一套航程估算。当前油量取自游戏遥测，预测值会随剩余距离和驱动器识别结果更新。

| 阶段 | 仪表显示 |
| --- | --- |
| 校准 | **EST. RANGE** 显示当前油量预计可飞的距离（Gm）。此时目标距离可能还不可用。 |
| 起跳后 | 获取剩余距离后，**EST. BURN** 显示剩余航程还需消耗的满箱百分比，**ARRIVAL** 显示预计抵达余量。预计油量不足时显示 **LOW**。 |
| 航行中 | 进度条依次标出 **ACCELERATION → CRUISE → APPROACHING**。短途可能直接进入减速段。离座后，舱内顶部细条保留预计剩余时间，重新入座可接续航程。 |
| 抵达 | 倒计时结束本身不会触发抵达动画。目标名为空时，仪表会尝试用实际位置补全。驱动器冷却收至底部小条。 |

**如何看驱动器识别结果**　仪表从 59 款驱动器的参数中，按尺寸筛选，再比对航程中的时间和距离变化。以 M80 为例，`STOCK` 表示暂用原厂配置，`~ XL-1` 表示沿用历史估计，`XL-1` 表示本次航程已匹配。短途或采样不足时可能无法区分型号。换装后请留意预测值的变化。

**离线预览**　下载并解压 dev 源码后，用浏览器打开 [launch/Quantum.html](launch/Quantum.html)。预览使用模拟的 M80 航程，无需启动游戏。空格暂停或继续，`F` 切换四倍速，`→` 快进 5 秒，`T` 切换主题，`R` 重播。

## 从源码运行

先退出正在运行的 MERIDIAN。请使用 Node.js 24，桌面预览还需在 PATH 中提供 Electron 45.8.2。

```sh
cd app
npm ci --ignore-scripts
npm test
npm run demo
```

在 Windows 上运行 `npm start` 可进入启动设置或按已保存的偏好启动。源码运行与便携版共用本机偏好。原生入口源码在 [LauncherSource](launch/LauncherSource)，帧率采集在 [frames](app/tools/frames)。开发分支暂不生成正式便携包。

## Linux

Linux 原生源码启动正在 [PR #1](https://github.com/NoctiluxM5/MERIDIAN/pull/1) 中审查。当前分支可用于对照新版改动，尚未集成该 PR。

MERIDIAN 是独立的《星际公民》玩家项目，与 Cloud Imperium Games 和 Roberts Space Industries 无隶属或背书关系。仪表只读取遥测，不向游戏发送控制指令。提交反馈前请遮住配对码、局域网地址、口令和个人信息。

项目原创代码、文档与应用资源采用 [Apache License 2.0](LICENSE)。名称、双峰标志与品牌素材的使用见[商标说明](TRADEMARK.md)。[归属声明](NOTICE) · [第三方许可](THIRD_PARTY.md) · [传感器运行库](third_party/sensor-runtime/README.md)
