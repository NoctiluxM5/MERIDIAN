# MERIDIAN 更新记录 · Changelog

## 1.6.2-dev R2 PREVIEW · Windows x64

- 两版均从源码编译 SensorBridge，申请权限前检查助手和依赖。登录自启遇到带网络下载标记的助手时，仪表提示 CHECK TRAY，核对来源后可从托盘启动。CHECK ZIP 表示传感器文件校验失败。桌面演示不再沿用手机输出设置。
- Both editions build SensorBridge from source and check its files before requesting permission. At sign-in, CHECK TRAY lets you review an Internet-marked helper before starting it. CHECK ZIP indicates a failed sensor file check. Desktop demos stay on the desktop. These preview executables are unsigned.

### Earlier 1.6.2-dev changes · 前期改动

- 两版均修复了 SensorBridge 等待 Windows 授权时仍可触发无效重启的问题。桌面与手机会分别提示授权等待、其他实例占用或助手尚无数据。右键托盘图标，打开「SensorBridge 诊断…」查看文件来源、签名状态和可用的系统错误码。
- Both editions now prevent duplicate SensorBridge requests while waiting for Windows. Desktop and mobile distinguish pending permission, another instance and a running helper with no readings. Open SensorBridge diagnostics from the tray to check file origin, signature status and any available Windows error code.

## [1.6.1 LIVE · Windows x64](https://github.com/NoctiluxM5/MERIDIAN/releases/tag/v1.6.1)

- **独立显示**　完整版可以让桌面常驻性能监控和服务器 FPS，手机或平板同时显示飞行仪表。切回同步显示时，两端跟随桌面选择。
- **量子目的地预报**　目标能唯一匹配地面站、服务器时间和 ETA 有效时，站名上方会显示量子结束时的当地时间和光照预报。新增 1,167 个地面站的名称与标识匹配表。顶栏仅在确认当前位置和时间后显示当地时间，取消 REF 参考时钟与参考时间弹页。
- **飞行仪表**　改善切屏和移动端重连后的量子进度恢复。进近时保留加力余量，优化低空校准与起降仪表的切换。修复 PULL UP 箭头停止闪动、NAV 转 SCM 动画偶发缺失及步行时低服务器帧率提示被遮挡的问题。
- **两个版本**　新增节能、均衡、高清、原生四档桌面渲染，默认均衡。改善高刷新率和混合缩放副屏的显示。修复拖动窗口时标题栏闪烁，增强登录后 CPU 温度和功耗采集的自动恢复。

- **Independent displays** in the full edition let you keep PC stats and server FPS on the desktop while a phone or tablet shows flight instruments. Switch back to Sync to mirror the desktop selection.
- **Destination forecast** shows local time and daylight at quantum exit when a surface target, server time and live ETA are available. Added name and ID matching for 1,167 surface sites. Local time appears only with a confirmed site and reliable time. Removed the REF clock and reference-time panel.
- **Flight instruments** recover quantum progress across display changes and mobile reconnects when the same journey can be identified. Boost stays visible on approach. Improved low-altitude calibration transitions, continuous PULL UP arrows, NAV to SCM cues and low server FPS warnings on foot.
- **Both editions** offer Eco, Balanced (default), High and Native desktop rendering. Improved frame pacing and mixed-DPI placement, fixed title bar flicker during dragging and improved recovery of CPU temperature and power readings after sign-in.

## 1.6.0 LIVE · Windows x64

- 完整版包含《星际公民》飞行仪表和本机性能监控。MERIDIAN Performance 专注本机性能。两版分别保存桌面、手机和开机自启动设置。
- 量子校准线圈与起跳动画连贯衔接。仪表预估续航、剩余航程耗油和抵达余量，标示加速、巡航和接近阶段。特别版舰船保留完整船名和独立驱动器参数。
- 补水、进食、回血和停泊加油时，顶部数字从原值滚至新值。服务菜单打开时仍能看到燃料变化。水分或饱食度低于 20% 时，在步行、EVA 或停泊期间短暂提醒。
- 双击 MERIDIAN.exe 打开设置，Windows 登录时静默恢复。支持独立性能仪表、手机配对、自动重连和到达动画诊断。设置窗口会跟随设备实际连接状态更新。
- 火控按实际炮组、供电和就绪状态显示。炮手和乘员可以查看量子时间，确认离席后以 EST. 标示估算。当地时间让位于重要提醒，只有天体参考时间带 REF。
- 修复重复帧引发的短时误切页与事件重播、换座时漏报导弹、炮手页严重故障和低血量提示缺失。修正整秒倒计时、换船旧目标残留和限时合约判断。修复手机竖屏设置标题与版本文字重叠。
- MERIDIAN includes flight instruments and PC monitoring. MERIDIAN Performance focuses on PC monitoring. Each edition stores its own display, pairing and sign-in settings.
- Quantum alignment rings carry through to ignition. Fuel estimates cover range, remaining burn and arrival reserves. The journey strip marks acceleration, cruise and approach. Special editions retain their full names and distinct drive profiles.
- The header rolls up as you drink, eat, heal or refuel. Landed fuel readings stay visible with the service menu open. Water or food below 20% triggers a short reminder on foot, in EVA or while parked.
- The portable launcher opens settings on demand and restores saved displays silently at sign-in. Device status now follows active sessions. The flight edition adds loadout-aware gunner displays, crew travel estimates and a local clock that yields to alerts.
- Fixes cover duplicate events, transient page resets, missing crew warnings, integer ETA animation, stale travel details after vessel changes, timed contract expiry and narrow mobile settings headers.

## 1.5.0 LIVE · HORIZON

- 新增 Horizon Light 浅色仪表。桌面托盘和移动端显示选项可独立切换和保存主题，默认沿用深色。
- 重绘 Levski 和 Orison 的抵达动画。Levski 的小飞船沿一条平滑弧线飞出矿井。Orison 换用分层浮空平台，保留穿梭机和飘落的花瓣。
- 调整深空飞行页速度曲线下方的文字间距，移除与文字重叠的装饰刻度。
- 修复浅色主题下 Origin 315p、125a 和 325a 登舰时末尾小写字母的圆弧错位。
- 新增 8 款登舰变体，为原名单补充 78 款俯视图，补全 26 个型号代码。调整 600i 行政版的舰名与舰体间距。
- 600i 和 F8C 行政版每次登舰从 A、B、C1、C2、C3 中等概率抽取一套动画。电脑和手机共用抽选结果，主题各自独立。演示中可按 V 轮换五版，按 R 重播。
- 定格选船时复用当前姿态，切换主题立即重绘。桌面渲染进程在一分钟内异常退出两次可自动恢复，再次退出时仅暂停桌面输出。
- 新增只读的启动检查。便携版移除开发命令，源码测试会在测试文件缺失、未执行有效用例或用例失败时返回失败。

### English

- Choose Dark or Horizon Light separately on the desktop and in each mobile browser. Changing theme keeps the current animation in progress.
- A shuttle crosses the platforms at Orison. A ship climbs out of the mine at Levski. The speed trace has more room for its labels, and lowercase letters on the 315p, 125a and 325a align correctly in the light theme.
- Eight more boarding variants bring the catalogue to 192. Another 78 existing models gain overhead views, bringing coverage to 188. The lookup table recognises 26 additional model codes. Both Executive Editions share one random selection across displays from five layouts per ship.
- Held gallery poses now reuse the current motion state. If the desktop renderer exits repeatedly, MERIDIAN retries twice in a minute before pausing only that display.
- A read-only startup check helps diagnose extraction issues. Testing belongs to the source package. Missing, empty or failing suites now produce a nonzero exit status.

## 1.4.2 LIVE · HORIZON · 2026-12-23

- 统一部分仪表用语，优化登舰、炮手入座和着陆动画。

## 1.4.1 LIVE · HORIZON · 2026-12-23

- 优化了部分动画效果。

## 1.4.0 LIVE · HORIZON · 2026-12-23

- **登舰**　17 家厂商的 184 个型号加入两套登舰动画。舰体在画面中的比例、船名排版和尾迹随型号变化。桌面和手机同步显示同一套构图，紧急事件可以打断登舰。
- **量子航行**　倒计时圆环接入目的地或星系轨道图。提前结束时，隧道收束并交还飞行仪表。末段数据不足时显示 UNCONFIRMED。修复部分航程退出后跳过抵达页、正常跃迁短暂误报推进器故障的问题。
- **炮手与护盾**　新增 102 张本舰俯视轮廓。炮手入座和四面护盾能够显示对应舰型，未匹配时保留通用图标。
- **近地飞行**　PROX 收到顶部灯带，起飞和切换耦合状态时保留主仪表。收轮离地后按高度和下降速度提示 PULL UP，放轮时解除。修正护盾回充时飞行模式标题被截断的问题。
- **显示与控制**　修正无边框副屏的窗口边缘。托盘菜单可在英语与简体中文之间切换，默认英语，仪表保持英文。新增 Horizon、舰影和随机登舰演示，支持按厂商选船、定格与重播。

## 1.3.0 LIVE · 2026-12-22

- 服务器读数在 15 FPS 及以下触发低帧提示，恢复后收回。提示独立于游戏客户端帧率。
- 近地、低空和深空自动调整仪表。拉起、导弹、四面盾及加力可并发显示。
- 新增炮手火控、合约目标轨道和医疗事件页面。合约完成只依据可见目标，生命值归零不会单独判定死亡。
- 全英文程序界面。桌面、手机、平板共用仪表和告警字形，旋转后重新布局。
- 完整离线演示延长到 220 秒，原有 60 秒与 64 秒短演示保留。详情见同版本仪表说明。

## 1.2.1 LIVE · 2026-12-22

- 手机默认跟随网页可用方向。竖握时重新排布时间、飞行、量子和护盾信息，横放时恢复宽屏。系统锁定竖屏时可在显示选项里临时左转或右转。
- 轻点仪表可开启「保持亮屏」。支持系统常亮的安全页面优先使用系统接口。普通局域网连接可选择本地无声视频兼容模式。页面退到后台、断开或关闭开关时释放资源。
- Windows 副屏先定位到目标屏幕，再进入原生全屏，修正边缘露出和对侧裁切。窗口预览仍保持窗口模式。
- 待机时托盘提示 CPU 传感器状态。可选助手会说明权限未确认、数据过期和升级后旧助手占用的情况。无有效数据时保留 `--`。
- 游戏明确处于 `ALIGNING` 时，已显示的校准页最多额外保留 1 秒，减少进入跃迁前短暂切回巡航。中断与危险提示仍有优先权。
- 移动会话过期测试等待连接两端确认断开，保留原有的 12 小时离线有效期。

## 1.2 LIVE · 2026-12-21

- **手机和平板浏览器显示。** 电脑可以把同一路只读遥测同时显示在桌面副屏和手机、平板浏览器中，不需要安装手机应用。移动输出默认关闭。
- **扫码配对。** 配对窗口在本机生成一次性二维码，手机用系统相机扫码即可打开仪表。配对码两分钟有效，使用一次后失效；一次只支持一台移动设备，并支持更换设备和断线后的页面恢复。
- **适配不同屏幕。** 超宽巡航、量子校准与抵达、四面护盾等页面会按可用视口、安全区和浏览器报告的铰链分区重新排布。手机竖握时提示横放，展开后的折叠屏和较宽的平板各有对应布局。
- **两路输出独立开关。** 桌面副屏和手机/平板可以分别开关，也可以同时使用，共用一条只读遥测连接。没有可见仪表时会暂停遥测订阅和本机采样；关闭手机输出会撤销会话并关闭监听端口。
- **新增移动端入口和演示。** 加入 `Start-Mobile.cmd`、`Start-Mobile-Demo.cmd` 和 `Start-Desktop.cmd`，并提供约 64 秒的移动端演示。1.1 的桌面布局、遥测设置、双燃料提醒、起降与战斗演示继续保留。
- **移动端数据范围。** 手机端只接收显示所需的遥测字段，合约标识会在每次会话中替换为编号；游戏密钥、账户资料、原始数据帧和日志不会发送给手机。局域网内使用明文 HTTP 和 WebSocket，仅限可信的专用网络。

## 1.1 LIVE · 2026-12-21

- **起飞和降落共用一套停泊图形。** 新增空中收起或放下起落架、进近、复飞、触地回弹和 `Landed` 转场，不再为起飞和降落分别绘制两套图形。
- **护盾与加力显示更完整。** 只有一面护盾受击时，画面突出受损方向；多面受击时展开四面护盾。护盾恢复时，航向盘外圈的弧线逐格点亮。四面护盾画面新增独立加力条，会显示余量偏低、耗尽、回充、再次加力和加满等状态；单面受击时，加力条仍可同时显示。
- **独立导弹页。** 独立导弹页和四面护盾画面使用相同的带感叹号的三角警示图标。导弹警报会保留到解除；投放诱饵时，诱饵余量与散射动画同步变化。
- **新增短演示入口。** 加入 `Start-1.1-Demo.cmd`，可循环观看一分钟的 1.1 新动效；完整演示和原有实时配置仍然保留。托盘中可以切换警示灯常亮。

## 1.0 LIVE · 2026-12-21

MERIDIAN 的首个正式版本，应用清单版本为 `1.0.0`。它沿用了原副屏项目的遥测与绘制基础；正式定名为 MERIDIAN 后，版本编号重新从 1.0 开始。

- 双峰 M 标志由两组向上伸展的细线组成。托盘、启动动画、仪表页、设置和发布文件统一使用新标志。全新安装与旧版配置目录分开处理。
- 在五英寸横屏上按 960 × 640 物理像素自动定位。156 秒离线演示与实时入口共用绘制代码；实时入口不会加载演示轨迹。
- 桌面时钟、步行、400i 登舰、长舰名、起飞、巡航、着陆、地面载具和舱外活动等状态会自动切换画面。巡航时不会因为短暂的过载峰值或武器一直开启而频繁切换页面。
- 涵盖 NAV、SCM、量子校准、就绪、跃迁、抵达和冷却等阶段。可在托盘中让抵达提示灯保持常亮。
- 氢燃料和量子燃料分别检测 75%、50%、25% 三档。航向刻度会重组为液滴或四角星，另一种燃料的余量显示在次要位置。紧急状态优先显示。
- 保留加力耗尽与回满、分面护盾受击与耗尽、导弹与反制、近距障碍、故障来源、任务、低气压、温度突变、低血氧，以及断流后的恢复提示。

配置和口令仅在用户本地使用。发行包不包含个人遥测样本、授权配置、日志或展示视频的配乐。
