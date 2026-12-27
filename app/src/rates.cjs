'use strict';
// The foreground frame meter is available independently of a game service.
function localRates(){
 let previous='',revision=0;
 return {merge(input){
  const {scForeground,focusSerial,serverFps,serverLow,...sample}=input;
  const source=(sample.frameSource||'')+'/'+(focusSerial??0);
  if(source!==previous){previous=source;revision++}
  return {...sample,rateRevision:revision}
 },reset(){previous='';revision++}}
}
function frameStatus(s,zh,platform=process.platform){
 const src=s?.frameSource;
 if(src==='SC')return zh?'SC 游戏自报':'SC telemetry'; // @flight-only
 if(src)return src;
 if(platform==='linux')return zh?'无游戏帧率数据':'No game FPS data';
 const labels={busy:['ETW session in use','ETW 同名会话占用'],separate:['Separate ETW session · waiting','使用独立 ETW 会话 · 等待提交'],
 denied:['ETW access denied','ETW 权限不足'],helper:['FPS helper · waiting','外部采集器 · 等待提交'],
 ready:['Waiting for presents','等待前台帧数据'],unavailable:['ETW unavailable','ETW 不可用']};
 return (labels[s?.frameState]||labels[s?.canTrace===false?'unavailable':'ready'])[zh?1:0]
}
module.exports={createRates:localRates,frameStatus};
