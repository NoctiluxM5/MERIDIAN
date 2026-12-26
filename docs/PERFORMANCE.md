# MERIDIAN Performance @VERSION@

将压缩包完整解压到独立的可写目录，保留同级的 runtime 和 Tools 文件夹。双击 **MERIDIAN.exe**。请勿覆盖完整版。两版分别保存设置、配对记录和开机自启选项。

再次双击会唤出设置，关闭设置不会停止正在运行的仪表。开机自启动只恢复已有输出。需要配对时，打开设置，启用手机并保存。

- **空闲时显示时钟** 会根据前台帧率和本机负载自动切换仪表。**常驻仪表** 持续显示性能读数。
- 在启动设置里选桌面窗口、副屏或手机与平板。手机和电脑连接同一局域网，按配对窗口提示操作。右键托盘图标可以重新打开设置。
- CPU 温度和功耗取决于硬件及传感器权限。帧率来自本机。缺少读数时，先检查托盘状态。离线演示使用模拟数据。
- 启动失败时运行 Tools/Check-Startup.cmd。Tools/Start-System.cmd 可直接启动常驻窗口。请勿公开包含个人路径的检查输出。

## Quick start

Extract the complete ZIP into its own writable folder. Keep runtime and Tools beside **MERIDIAN.exe**, then double-click it. Use a separate folder from MERIDIAN. Preferences, paired devices and login settings are independent.

- Choose the automatic standby clock or an always-on performance dashboard.
- Select a window, a secondary screen or a phone/tablet on the same LAN. Save to pair a phone. Double-click the launcher to reopen settings. Closing settings keeps active displays running. Windows sign-in restores outputs silently.
- Temperatures, power and foreground FPS depend on available sensors and permissions. Check the tray for status. The offline demo uses simulated readings.
- For startup issues run Tools/Check-Startup.cmd or open the dashboard directly with Tools/Start-System.cmd. Keep diagnostic output private.
