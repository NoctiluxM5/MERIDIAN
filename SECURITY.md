# 隐私、安全与问题反馈

程序使用本机游戏遥测流和本机硬件数据。游戏遥测口令通过设置窗口处理；手动保存时使用 Electron safeStorage，并沿用当前用户的本机配置目录（Windows DPAPI 或 Linux 系统密钥环；Linux 未启用密钥环时不保存）。应用程序本身不需要 RSI 账户密码，实时模式只连接本机 `127.0.0.1:2942`。

## 手机接入

手机和平板输出默认关闭。开启后，电脑只在所选的私有 IPv4 地址上监听，首选 TCP 42880，端口被占用时由系统选择空闲端口；只接受同一子网的设备，并校验 Host 和 WebSocket Origin。二维码与六位码共用一次邀请。二维码在本机生成，链接片段中携带随机的一次性票据，最长有效 120 秒。连接成功后使用独立的临时会话，只支持一个移动窗口；关闭手机输出后会撤销会话并关闭端口。切到后台会断开实时流，离线会话最长保留 12 小时。

该功能通过局域网明文 HTTP 与 WebSocket 传输，不提供端到端加密，仅供可信的专用网络使用。请不要把监听端口转发到互联网，也不要在公共网络上开启，或公开配对码、包含配对链接的截图及浏览器会话信息。手机端只接收显示所需的字段，可能包括船名、目标地点、任务文本、生命状态、装备数量、性能和传感器数据；合约标识会用当前会话内的编号代替。游戏密钥、账户资料、原始数据帧、个人配置和日志不会提供给手机。手机端不会向游戏发送操作指令。

移动端在浏览器本地存储中记住亮屏和主题偏好。临时凭据保存在标签页。勾选「记住此设备」后，浏览器可用 Cookie 在 30 天内重连。停止输出保留授权，使用「忘记设备」撤销。兼容模式播放内置无声短片，无需摄像头、麦克风或额外服务器。切到后台或断开后停止播放。局域网地址和端口变化后需要检查一次开关状态。

## 报告问题

报告显示问题时，请提供版本号、屏幕分辨率、缩放比例、触发步骤、驾驶状态和经过裁剪的截图。还原事件通常只需要匿名化的相对时间、字段名与数字。

请勿上传配对码、局域网地址、口令、用户配置、`attributes.xml`、完整日志、原始对局记录、角色与合约标识或整个程序目录，也请避免公开包含配对码或局域网地址的截图。涉及敏感信息的问题请使用仓库 **Security → Report a vulnerability**（GitHub Private Vulnerability Reporting）私密提交；若该入口不可用，请先只说明问题类型，不要公开细节。

请使用最新正式版复现问题，旧版本可能不再接收修复。

## Privacy and reporting · English

For live telemetry, MERIDIAN reads the local game service at `127.0.0.1:2942`. The configuration window takes the game's telemetry passphrase. Keep your RSI account password private. Manually saved passphrases use Electron safeStorage under your OS profile (Windows DPAPI or a Linux system keyring; on Linux, saving is refused when no keyring is available).

Mobile output is off by default. When enabled, one browser on the same trusted subnet can connect to the selected private IPv4 address. The preferred TCP port is 42880. One invitation shared by the QR code and the six-digit code expires after two minutes. Turning off mobile output revokes the session and closes the listener. Inactive sessions expire after at most 12 hours.

HTTP and WebSocket traffic on this link is unencrypted. Use a trusted private network, keep the port off the internet and avoid public Wi-Fi. Display fields may include your ship, destination, contract text, health, inventory and performance. The browser receives no game passphrase or raw frames. Theme and keep-awake preferences are site-local. Temporary credentials stay in the tab. Remember this device enables reconnection for up to 30 days using a cookie. Stopping output preserves this authorization. Choose Forget device to revoke it. The keep-awake fallback plays a silent local clip.

Reproduce on the latest stable release. Include steps, display resolution, scaling and a cropped screenshot. Keep QR codes, addresses, credentials, configuration, logs, raw telemetry, identifiers and `attributes.xml` private. For sensitive reports use **Security → Report a vulnerability** when available. Otherwise mention only the category until a private channel is available.
