# MERIDIAN 1.6.1 LIVE　快速开始

**独立显示**　打开仪表设置，选择「独立显示」，保持「手机与平板」开启。桌面端可选「常驻性能仪表 · 含 SC 服务器帧率」，移动端选「仅星际公民」。保存设置并配对，进入游戏即可。切回同步显示时以桌面端为准。演示仍由两端共同播放。

英文版见便携包中的 `START-HERE.en.md` 或源码中的 `docs/START-HERE.en.md`。

## Linux 说明

将 Linux 包（`MERIDIAN-*-linux-x64.tar.gz`）完整解压到要长期保留的文件夹，然后双击 `linux_start.sh`。如果文件管理器把它当作文本打开，请右键选择运行，或在属性中允许作为程序执行。也可以在终端中启动：

```sh
./linux_start.sh
```

包内已包含全部内容，无需联网、Node.js 或 root 权限。之后 MERIDIAN 会出现在应用菜单中。移动文件夹或解压新版本后，请在新位置运行一次 `linux_start.sh` 以更新菜单项。`--no-menu` 不添加菜单项，`--remove-menu` 移除菜单项。

源码包的启动方式相同。首次启动会下载约 125 MB：从官方 GitHub 发布页下载 Electron 45.8.2 到 `~/.local/share/meridian`，从 npm 下载锁定版本的依赖到 `app` 目录，两者都会核对固定的校验值。

开发时可使用 Node.js 24，运行 `npm --prefix app ci --ignore-scripts` 和 `./launch/linux/meridian.sh`。将 `MERIDIAN_ELECTRON` 设为可执行文件路径即可使用自己的 Electron。以下选项对两个脚本都有效。

- 不带参数时，每次启动都会打开设置，并恢复已保存的显示输出。运行期间再次启动脚本可打开设置。直接演示用 `./launch/linux/meridian.sh --demo --full-demo --windowed`，显式传入 `--live` 会跳过设置。
- 在 Wayland 会话中，脚本默认让 Electron 使用 XWayland，因为 Wayland 应用无法指定显示器。传入 `--ozone-platform=wayland` 可改用原生 Wayland，此时仪表位置由合成器决定。显示器从主屏起编号并标注方位，例如“显示器 2（右侧）”。所选屏幕按方位和横竖方向保存，更改缩放后仍然有效。调整显示器布局后请重新选择。
- MERIDIAN 原生运行。请在 Wine 或 Proton 中的游戏里启用遥测。程序会在 Wine、Lutris、Bottles 和 Steam 常见目录中查找 `attributes.xml`。自定义安装路径可将 `SC_TELEMETRY_PROFILE_ROOT` 设为包含用户目录的游戏版本目录。遥测仅连接本机 `127.0.0.1:2942`。
- 自动检测无需密钥环。手动保存需要已解锁的 GNOME Keyring 或 KWallet。启动失败时请参阅 [Ubuntu 沙箱](#ubuntu-沙箱)。
- CPU 负载和内存由系统提供。CPU 温度来自内核驱动 `k10temp`、`zenpower` 或 `coretemp`，无需 root 权限。Linux 上读取 CPU 功耗需要 root，因此不显示该项。NVIDIA 指标依赖 `nvidia-smi`。性能页可显示游戏内最新的客户端和服务器帧率，切到后台时仍可能显示游戏读数。暂不测量其他 Linux 应用的帧率或 1% Low。开机自启和 SensorBridge 仅用于 Windows。
- 手机配对请使用可信局域网。公开反馈时请勿附上地址、配对码、日志、口令或原始遥测。

### Ubuntu 沙箱

Ubuntu 24.04 及更高版本可能会阻止 Electron 用于隔离页面的沙箱。MERIDIAN 不会自行关闭沙箱。如果无法启动，请用管理员账户为 MERIDIAN 的 Electron 设置一次许可。规则适用于解压到主目录内任意位置的 Linux 包，请保留文件夹名称。将以下内容保存为 `/etc/apparmor.d/meridian-electron`：

```
abi <abi/4.0>,
include <tunables/global>

profile meridian-electron @{HOME}/{**/MERIDIAN-*-linux-x64/runtime,.local/share/meridian/electron-*}/electron flags=(unconfined) {
  userns,
}
```

然后运行 `sudo apparmor_parser -r /etc/apparmor.d/meridian-electron`，再启动 MERIDIAN。

## Windows x64　·　桌面副屏与移动设备　·　自动切换页面

先从托盘退出旧版仪表，然后把整个 ZIP 解压到一个新的、可写的本地文件夹，例如 `C:\Apps\MERIDIAN-1.6.1-LIVE-win-x64`。请保留解压后的目录结构，不要直接在压缩软件的预览窗口中运行。双击根目录的 `MERIDIAN.exe` 打开设置。请保留同级的 `runtime` 和 `Tools` 文件夹。再次双击可唤出设置。关闭设置不会停止正在运行的仪表。开机自启动会静默恢复输出。如需重新配对，请在设置中启用手机并保存。

双击后没有窗口时，运行 `Tools/Check-Startup.cmd`。它会列出本地目录权限并逐项校验文件，不改动权限。输出中可能有用户名和路径，请勿公开。文件一致但仍无法启动时，请从原 ZIP 重新解压到另一个可写的本地文件夹，避开原先受限的父目录。桌面仪表在一分钟内多次异常退出时会暂停，查看本地日志后可从托盘重新开启，已配对的手机可以继续使用。

## HORIZON · 双主题

桌面副屏和手机、平板首次使用时均为深色。切换主题时，当前航程和动画继续播放。

- **桌面副屏**　右键单击 Windows 通知区域的 MERIDIAN 图标，在「桌面主题 / Desktop theme」中选择「深色 / Dark」或「浅色 · HORIZON / Horizon Light」。选择保存在这台电脑的显示设置中。
- **手机或平板**　点按已连接的仪表，在「Display options」的「Theme」下选择「Dark」或「Horizon Light」。选择仅保存在该浏览器的当前站点下。更换主机地址、端口或浏览器，清除站点数据或使用隐私模式后，可能需要重新选择。
- **双屏搭配**　先试桌面深色、手机浅色，再交换两端主题。观察登舰、量子抵达、四面盾和导弹提示是否清楚。旋转手机、刷新和重启电脑端仪表，确认各自仍使用上次的主题。

### 在演示中查看舰船和城市

登舰现支持 192 个型号。600i 和 F8C 行政版共用五套专属构图，其余 190 个型号沿用两套常规构图。可在托盘中按厂商选择并定格。炮手与四面护盾均可显示这 192 个型号的俯视图。Carrack Expedition、F8A Lightning、MPUV Personnel 和 Scorpius Wikelo Sneak Special 分别沿用 Carrack、F8C Lightning、MPUV Cargo 和 Scorpius 的俯视轮廓。另有 61 个特别版船名（66 条型号代码）按对应舰体显示，登舰和炮手入座保留特别版全名。

- **行政版登舰**　运行 `Tools/Start-Random-Boarding.cmd`，在电脑托盘的「登舰演示控制 → 选择舰船并定格」里选择 Origin 的 600i Executive-Edition 或 Anvil 的 F8C Lightning Executive Edition。按 V 依次切换 A Horizon、B Section、C1 Shadow、C2 Ribbon、C3 Fineline，按 R 播放当前版本。实机每次登舰独立随机抽取，两端同步，可能连续抽中同一版。紧急提醒优先。

- **新增型号**　Aegis 的 Avenger Titan Renegade、Gladius Pirate Edition、Gladius Valiant、Sabre Comet，Anvil 的 F7C Hornet Wildfire Mk I、F7C-M Super Hornet Heartseeker Mk I、F8C Lightning Executive Edition，以及 Origin 的 600i Executive-Edition。

- **起源登舰**　切换至浅色主题，运行 `Tools/Start-Random-Boarding.cmd` 或 `Tools/Start-Mobile-Random-Boarding.cmd`。在电脑托盘中打开「登舰演示控制 → 选择舰船并定格」，在 Origin 下选择 315p、125a 或 325a。桌面演示窗口按 V 切换构图，按 R 重播。
- **城市抵达**　运行 `Tools/Start-Horizon-Demo.cmd` 或 `Tools/Start-Mobile-Horizon-Demo.cmd`，约 01:01 看 Orison 的浮空平台、穿梭机和花瓣，约 01:32 看 Levski 的小飞船从矿井升空。
- **速度曲线**　运行桌面完整演示 `Tools/Start-Demo.cmd`，约 02:40 检查曲线下方的 `VELOCITY` 和 `10 s`。

## 先选一段演示

无需运行游戏。飞行数据由内置演示生成。双击一个启动脚本即可开始。

| 要看什么 | 电脑上双击 | 建议留意 |
| --- | --- | --- |
| HORIZON | `Tools/Start-Horizon-Demo.cmd` | 108 秒。第 30 秒抵达，第 40 秒跨星系，第 103.5 秒提前结束跃迁 |
| 登舰、炮手与四面护盾 | `Tools/Start-Fleet-Demo.cmd` | 50 秒。400i、Scorpius 与 Idris-M，随后从炮手入座转入火控 |
| 按厂商选船 | `Tools/Start-Random-Boarding.cmd` | 每轮随机展示 192 个型号，下一轮为同一艘船换一套构图 |
| 完整飞行 | `Tools/Start-Demo.cmd` | 220 秒。起降、战斗、量子航行、近地拉起与炮手火控 |

手机或平板使用 `Tools/Start-Mobile-Horizon-Demo.cmd`、`Tools/Start-Mobile-Fleet-Demo.cmd` 或 `Tools/Start-Mobile-Random-Boarding.cmd`。指定副屏全屏播放可选 `Tools/Start-Horizon-Screen.cmd`、`Tools/Start-Random-Boarding-Screen.cmd` 或 `Tools/Start-Demo-Screen.cmd`。

**查看自己的舰船**　打开随机登舰后，在托盘菜单选择 **Boarding controls → Find ship and hold**，按厂商查找。演示窗口中按空格定格，← / → 翻看，V 切换当前舰船可用的构图，R 重播。手机与电脑跟随同一选择。

**菜单语言**　右键单击 Windows 托盘的双峰图标，选择 **Language / 语言 → 简体中文**。默认使用英文，保存后下次启动仍然有效。语言设置只改变托盘菜单及子菜单。仪表、配对页和设置页保持英文。

**切回实时模式**　双击 `Tools/Start-Live.cmd` 或选择 **Return to live monitoring**。主菜单下看到时钟是正常现象。桌面和手机可以独立开关。各项读数与提醒可查阅便携包中的 `FEATURE-GUIDE.md`。

## 手机和平板

电脑运行 MERIDIAN，手机或平板用浏览器显示仪表，不需要安装手机应用。首次启动默认使用桌面副屏，移动输出默认关闭。托盘中的“Desktop display”和“Phone & tablet”可以分别勾选，选择会随本机设置保存。

1. 将手机与电脑接入同一可信局域网、同一 IPv4 子网。电脑可以用网线，手机连接同一台路由器的 Wi‑Fi。
2. 先在电脑上运行 `Tools/Start-Mobile-Demo.cmd`。用手机系统相机扫描电脑屏幕上的配对码，在系统浏览器中打开仪表。如果出现 Windows 防火墙提示，只允许本人信任的专用网络。
3. 网页按可用宽高自动重排。系统允许旋转时，无需设置方向。若系统锁定竖屏，轻点仪表，在「Orientation」中选「Left」或「Right」。网页实际进入横屏后自动复位。浏览器支持时也可选「Full screen」。
4. 右键单击电脑托盘中的双峰图标，选择“Return to live monitoring”，也可以直接运行 `Tools/Start-Mobile.cmd` 开始手机实时监控。如果桌面副屏已经在使用，在托盘中勾选“Phone & tablet”即可同时显示。
5. 配对码两分钟有效，使用一次后失效。扫码成功后配对窗口会自动关闭，尚未扫码就关闭窗口，会撤销当前配对码。需要重新扫码时，在托盘中打开“Connect mobile device”或“Manage mobile device”。

**亮屏设置**　轻点仪表，打开「Keep awake」。显示「Screen wake lock active」表示浏览器已获得系统亮屏锁。普通局域网 HTTP 通常只能使用兼容模式，首次需手动开启。它在页面内播放本地无声短片，可能占用音频通道。低电量、浏览器限制或系统策略仍可能让屏幕熄灭。离开页面或断开时会释放资源。返回后如有提示，请轻点「恢复亮屏」，也可从显示选项重试。

**一次只支持一台移动设备。** 在配对窗口点“Replace device”，新设备扫码成功后，旧设备才会断开。切换网卡、关闭手机输出或退出电脑端会撤销连接，主动点“Disconnect”后也需要重新扫码。临时切到后台时，可在原标签页恢复，重连凭据只保留在当前电脑进程和浏览器会话中，断开后最长 12 小时有效。如果手机系统清理了标签页、局域网地址改变或无法恢复，重新扫码即可。

**仅在可信的专用网络中使用。** 配对码是临时访问凭据，请不要转发或在直播中展示。局域网内使用明文 HTTP 和 WebSocket，不要把端口开放到公网。手机不需要输入游戏口令，游戏遥测只由电脑读取，手机端只显示仪表。电脑运行中可以切换网络适配器，请选择和手机同网段的网卡，避免误选虚拟网卡或 VPN。如果网页打不开，请检查防火墙的专用网络权限，以及路由器的访客隔离或客户端隔离设置。请不要关闭防火墙。

### 选择输出

| 入口 | 行为 |
| --- | --- |
| `Tools/Start-Live.cmd` | 新启动时读取保存的两路开关，程序已经在运行时保留当前两路选择，并切换到实时监控。 |
| `Tools/Start-Mobile.cmd` | 本次只使用手机或平板，打开实时配对页面。 |
| `Tools/Start-Desktop.cmd` | 本次只使用桌面副屏，关闭移动连接和局域网端口。 |
| `Tools/Start-Mobile-Demo.cmd` | 本次只使用移动端，循环播放约 64 秒演示：前段起飞和模式切换，约第 15 秒进入量子校准，约第 27 秒查看抵达灯，约第 33 秒进入四面护盾，末段进近和着陆。 |
| 托盘双开 | 共享一条遥测订阅，两端独立绘制，实时或演示模式随电脑端统一切换。 |
| 托盘全关 | 保留托盘供再次打开，停止游戏订阅、内置采样、仪表绘制和手机服务。要完全退出，请选择“Quit MERIDIAN”。 |

仅用手机时不会创建桌面仪表。手机切到后台后会停止动画并释放连接，电脑只保留短时恢复所需的监听和会话。没有可见仪表时，会停止游戏订阅和内置采样，任何一端需要显示时钟时才会启用硬件采样。单独启动的可选传感器桥有自己的生命周期。

## 桌面副屏与游戏遥测

1. 在 Windows 显示设置中选择“扩展这些显示器”，把桌面副屏设为横向。双击 `Tools/Start-Demo-Screen.cmd`，先看一轮完整的 220 秒演示。演示使用模拟飞行数据，画面下方标有 DEMO，待机时的硬件数据来自本机。如果只想在桌面窗口中观看，可以双击 `Tools/Start-Demo.cmd`。
2. 在游戏中开启遥测，然后双击 `Tools/Start-Live.cmd`。升级时会优先查找当前 Windows 用户已有的显示偏好和遥测设置，如果没有手动设置口令，程序会尝试读取本机已有的游戏配置。
3. 如果屏幕显示 SET PASSPHRASE 或 CHECK PASSPHRASE，请运行 `Tools/Configure-Telemetry.cmd`。遥测口令可在游戏的 Options → Comms, FOIP, VR & Head Tracking 中找到。这里只需填写遥测口令，不要输入 RSI 账户密码。
4. 在主菜单只看到时钟是正常现象。进入游戏后，画面会随步行、登舰、飞行、跃迁和着陆自动切换。临时提醒结束后会自动关闭，不需要为副屏设置按键。

## 60 秒查看起降与战斗

双击 `Tools/Start-1.1-Demo.cmd`。演示结束后会循环播放。直接运行 `Tools/Start-Live.cmd`，或从托盘选择“Return to live monitoring”，即可接入游戏。

| 秒数 | 画面内容 |
| --- | --- |
| 0–8 | 欢迎画面、停泊、起飞、收起起落架，地平线收拢成航向盘 |
| 8–24 | 左盾受击、四面护盾展开、导弹来袭、连续投放诱饵、加力余量偏低并耗尽、松开加力、再次加力、加满 |
| 24–29 | 前盾从 0 开始恢复，航向盘外圈逐格点亮，护盾加满时有一道高亮扫过 |
| 29–35 | 独立导弹页的警告与诱饵散射动画 |
| 35–41 | 加力条与单面受击同时显示，航向数值移到底部 |
| 41–60 | 空中放下起落架、进近、复飞、再次进近、确认触地、回到停泊画面 |

## 快速查看双燃料动画

从 220 秒完整演示开始时计时，约第 36、66 和 107 秒会出现氢燃料液滴，约第 98 秒会出现量子燃料四角星。提示出现时，速度数值移到左下角，另一种燃料的余量保留在百分比下方。如果 Windows 开启了“减少动态效果”，燃料提示会直接显示最终图形。

## 屏幕和连接

指定的副屏使用 Windows 原生全屏，可按显示器自身缩放定位。拔掉目标屏幕后如无其他匹配屏幕，会回到窗口。请用 `Tools/Start-Preview.cmd` 查看窗口模式。

| 现象 | 处理方法 |
| --- | --- |
| 没有在副屏上全屏显示 | 右键单击系统托盘中的 MERIDIAN，打开“Display location”，选择具体副屏或“Auto-detect 960 × 640 display”。自动模式按物理像素识别屏幕，找不到合适的屏幕时，会改为普通窗口显示。 |
| 只想在主屏上查看实时数据 | 启动 `Tools/Start-Preview.cmd`。如果当前正在演示，它会切回实时模式。 |
| 只显示时钟，或显示 NO FRAMES | 检查托盘中的连接状态、游戏遥测开关和口令，然后点击“Reconnect”。程序只连接本机的 `127.0.0.1:2942`。 |
| LINK HOLD | 最近半秒没有收到有效的新数据，数值会暂时冻结。如果持续约 2.5 秒，画面会回到待机，连接明确断开时也会回到待机。 |
| 想关闭闪烁提醒 | 在托盘中勾选“Steady warning lights”。设置会被保留。 |
| 只有航向不动 | 如果速度等读数继续刷新，游戏可能持续返回同一航向。仪表保留最后的有效角度。切换席位后再检查，避免把它当作连接中断。 |
| 数字显示为 `--` | 当前字段缺失或无效。雷达高度中的极端占位值不会当作距离显示。 |

## 可选传感器

基础监控和游戏遥测无需额外组件即可运行，显卡扩展数据依赖本机可用的 NVIDIA 工具。只有需要 CPU 温度、封装功耗等额外数据时，才需要启动沿用旧版入口的 `Tools/Start-SensorBridge.cmd`。启动时 Windows 会请求管理员权限，具体能读取哪些数据取决于本机硬件和驱动。传感器桥是独立进程，退出 MERIDIAN 后仍可能继续运行，如需停止，可在任务管理器中结束本次启动的 SensorBridge.exe。

CPU 温度和封装功耗缺失时，先在待机页查看托盘提示。重启电脑或换到新目录后，从当前解压目录运行一次 `Tools/Start-SensorBridge.cmd` 并确认 Windows 权限请求。若旧版桥仍在运行，先在任务管理器核对它的文件位置，仅结束自己旧版目录中的 `SensorBridge.exe`。本版不会自动结束其他进程或创建开机任务。

## 更新与回退

- 全新安装使用 `%APPDATA%\MERIDIAN Flight Instruments`。如果新目录尚不存在，但检测到旧目录 `%APPDATA%\StarDeck Signal v3 Portable`，程序会继续使用旧目录，两个目录都存在时使用新目录。程序不会复制或删除旧配置。同一时间只运行一个版本即可。
- 如需回到旧版，请先从托盘退出 MERIDIAN，再从原来的文件夹启动旧版。若两个版本共用旧配置目录，修改口令或显示目标也会影响旧版。
- 其他页面的触发条件与演示时间，请查看便携包中的 `FEATURE-GUIDE.md` 或源码包中的 `docs/INSTRUMENTS.md`。主程序不包含私人遥测样本，也不会播放展示视频的配乐或提示音。
