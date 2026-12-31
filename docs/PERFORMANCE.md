# MERIDIAN Performance @VERSION@

将压缩包完整解压到独立的可写目录，保留同级的 runtime 和 Tools 文件夹。双击 **MERIDIAN.exe**。请勿覆盖完整版。两版分别保存设置、配对记录和开机自启选项。

再次双击会唤出设置，关闭设置不会停止正在运行的仪表。开机自启动只恢复已有输出。需要配对时，打开设置，启用手机并保存。

- **空闲时显示时钟** 会根据前台帧率和本机负载自动切换仪表。**常驻仪表** 持续显示性能读数。
- 在启动设置里选桌面窗口、副屏或手机与平板。手机和电脑连接同一局域网，按配对窗口提示操作。右键托盘图标可以重新打开设置。
- CPU 温度和功耗取决于硬件及传感器权限。帧率来自本机。离线演示使用模拟数据。
- 读数缺失时，右键托盘图标，打开「SensorBridge 诊断…」。CHECK TRAY 表示登录自启时检测到下载标记。确认文件来源可信后，可在托盘选择「启动 SensorBridge…」。CHECK ZIP 表示校验未通过，请先退出并把可信的原包完整解压到新目录。CHECK UAC 提醒你查看 Windows 授权窗口，CHECK FILE 还提示核对文件来源。下载标记本身不能证明文件被拦截。等待期间无需重复启动。若显示 IN USE，先检查是否有授权请求未完成，或从托盘退出旧版，再点击「重新检测」。若显示 NO DATA，助手已启动，请检查硬件与驱动。保留系统安全防护。
- 启动失败时运行 Tools/Check-Startup.cmd。Tools/Start-System.cmd 可直接启动常驻窗口。请勿公开包含个人路径的检查输出。

## Quick start

Extract the complete ZIP into its own writable folder. Keep runtime and Tools beside **MERIDIAN.exe**, then double-click it. Use a separate folder from MERIDIAN. Preferences, paired devices and login settings are independent.

- Choose the automatic standby clock or an always-on performance dashboard.
- Select a window, a secondary screen or a phone/tablet on the same LAN. Save to pair a phone. Double-click the launcher to reopen settings. Closing settings keeps active displays running. Windows sign-in restores outputs silently.
- Temperatures, power and foreground FPS depend on available sensors and permissions. The offline demo uses simulated readings.
- Open SensorBridge diagnostics from the tray. For CHECK TRAY at sign-in, verify the download source and choose Start SensorBridge from the tray. For CHECK ZIP, quit and extract a verified archive into a fresh folder. For CHECK UAC, look for a Windows prompt. For CHECK FILE, also verify the download source. A download marker alone does not prove Windows blocked the file. Wait for the pending request. For IN USE, check for an open prompt or exit the previous copy from its tray, then select Check again. For NO DATA, check hardware and drivers. Keep Windows protections enabled.
- For startup issues run Tools/Check-Startup.cmd or open the dashboard directly with Tools/Start-System.cmd. Keep diagnostic output private.
