'use strict';
// Only the tray context menu is localized. Monitor, manufacturer and ship
// names come directly from the device or the catalogue in either language.
const linux=process.platform==='linux';
function labels(chinese){
 const t=(en,zh)=>chinese?zh:en;
 return {
   paused:t('PAUSED','已暂停'),demo:t('DEMO','演示'),standby:t('STANDBY','待机'),live:t('LIVE','实时监控'),
   local:t('Local performance','本机性能监控'),systemDemo:t('Play performance demo','播放性能演示'),
   status:{
     idle:t('Starting up','正在启动'),
     // @flight
     connecting:t('Connecting to the game','正在连接游戏'),
     connected:t('Telemetry connected','遥测已连接'),
     waiting_game:t('Waiting for the game or telemetry service','等待游戏或遥测服务启动'),
     auth_error:t('Passphrase rejected','遥测口令错误'),
     waiting_auth:t('Telemetry passphrase required','请设置遥测口令'),
     error:t('Connection lost. Retrying…','连接中断，正在重试…'),
     // @endflight
     demo:t('Offline demo','离线演示')
   },
   check:t('Check the connection status','请检查连接状态'),
   waiting:t('Waiting for a device · Sampling paused','等待设备连接 · 已暂停采样'),
   outputPaused:t('Output paused','已暂停显示'),
   desktopOff:t('Desktop off','桌面显示已关闭'),window:t('Window','窗口'),
   desktop:t('Desktop display','桌面副屏'),phone:t('Phone & tablet','手机与平板'),
   connected:t(' · Connected',' · 已连接'),
   manage:t('Manage mobile device…','管理移动设备…'),connect:t('Connect mobile device…','连接移动设备…'),
   show:t('Show dashboard','显示仪表盘'),locate:t('Show or locate dashboard','显示或定位仪表盘'),
   hide:t('Hide to tray','隐藏到托盘'),location:t('Display location','显示位置'),
   auto:t('Auto-detect 960 × 640 display','自动识别 960 × 640 副屏'),
   windowed:t('Windowed','窗口模式'),display:t('Display','显示器'),
   sides:{left:t(' (left)','（左侧）'),right:t(' (right)','（右侧）'),above:t(' (above)','（上方）'),below:t(' (below)','（下方）')},
   theme:t('Desktop theme','桌面主题'),dark:t('Dark','深色'),light:t('Horizon Light','浅色 · HORIZON'),
   steady:t('Steady warning lights','警示灯常亮'),
   // @flight
   passphrase:t('Set telemetry passphrase…','设置遥测口令…'),reconnect:t('Reconnect','重新连接'),
   random:t('Random boarding','随机登舰'),controls:t('Boarding controls','登舰演示控制'),
   hold:t('Hold / resume     ·     Space','暂停 / 继续     ·     空格'),
   prev:t('Previous ship     ·     Left','上一艘     ·     ←'),next:t('Next ship     ·     Right','下一艘     ·     →'),
   swap:t('Next layout     ·     V','切换登舰动画     ·     V'),
   replay:t('Replay ship     ·     R','重播当前舰船     ·     R'),
   pick:t('Find ship and hold','选择舰船并定格'),
   horizon:t('Preview Horizon, ships and cities · 108 s','预览地平线、舰船与城市 · 108 秒'),
   fleet:t('Preview boarding, turret and shields · 50 s','预览登舰、炮塔与护盾 · 50 秒'),
   tour:t('Preview flight, quantum and shields · 64 s','预览飞行、量子航行与护盾 · 64 秒'),
   highlights:t('Preview takeoff, landing and combat · 60 s','预览起降与战斗 · 60 秒'),
   // @endflight
   returnLive:t('Return to live monitoring','返回实时监控'),play:t('Play offline demo','播放离线演示'),
   cpuConnected:linux?t('CPU sensors · Connected','CPU 传感器 · 已连接'):t('CPU sensor bridge · Connected','CPU 传感器桥接 · 已连接'),
   cpuPartial:linux?t('CPU sensors · Partial readings','CPU 传感器 · 部分读数可用'):t('CPU sensor bridge · Partial readings','CPU 传感器桥接 · 部分读数可用'),
   cpuUnavailable:linux?t('CPU readings unavailable','无法读取 CPU 数据'):t('CPU readings unavailable · Run Start-SensorBridge.cmd','无法读取 CPU 数据 · 请运行 Start-SensorBridge.cmd'),
   log:t('Open local log folder','打开本地日志文件夹'),quit:t('Quit MERIDIAN','退出 MERIDIAN')
 }
}
module.exports={en:labels(false),'zh-CN':labels(true)};
