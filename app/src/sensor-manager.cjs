'use strict';
const path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
const {version}=require('../package.json');
const folder=path.resolve(__dirname,'../tools/sensors');
const runtime=path.join(folder,'runtime');
const positive=x=>Number.isFinite(x)&&x>0;
function usable(data,now=Date.now(),since=0){
 return data?.ok===true&&Number.isFinite(data.at)&&data.at>=since&&Math.abs(now-data.at)<=5000&&
  (positive(data.cpuTempC)||positive(data.cpuPowerW))
}
function fresh(since){
 try{return usable(JSON.parse(fs.readFileSync(path.join(runtime,'sensor-live.json'),'utf8')),Date.now(),since)}
 catch{return false}
}
function launch(force,atLogin){
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
 const key=require('node:crypto').randomUUID();
 // Keep the supervising console out of the way. Windows owns the permission prompt.
 const child=spawn(exe,['-NoLogo','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
  path.join(folder,'ensure-sensor-helper.ps1'),'-OwnerId',String(process.pid),'-ControlId',key,
  ...(force?['-Restart']:[]),...(atLogin?['-AtLogin']:[])],
  {cwd:folder,windowsHide:true,stdio:['ignore','pipe','ignore']});
 const request=path.join(runtime,'restart-'+key+'.flag');
 child.restart=()=>fs.writeFileSync(request,'restart',{flag:'wx'});
 child.clear=()=>{try{fs.unlinkSync(request)}catch{}};
 return child
}
// Accept fixed ASCII fields only. Never retain a PowerShell warning, path, URL or exception.
function listen(stream,receive){
 let line='',discard=false;
 stream.on('error',()=>{}); // A broken status pipe is not proof of helper exit.
 stream.on('data',chunk=>{
  for(const part of chunk.toString('utf8').split(/(?<=\n)/)){
   if(line.length+part.length>96)discard=true;
   if(!discard)line+=part;
   if(!part.endsWith('\n'))continue;
   const m=!discard&&/^SENSOR\/1 (preflight|requesting|started|trust (?:internet|local|unknown) (?:valid|unsigned|other|unknown)|error [0-9]{1,10})\r?\n$/.exec(line);
   if(m)receive(...m[1].split(' '));
   line='';discard=false
  }
 });
 stream.unref?.()
}
exports.usable=usable;
exports.create=({log,changed,check=fresh,start=launch,delay=setTimeout,now=Date.now,login=false,needed=()=>true})=>{
 let state='',partial=false,child=null,generation=0,checking=false,restarting=false,since=0;
 let phase='',began=now(),zone='unknown',signature='unknown',errorCode=null,received=false;
 // Invalidating a timer must not cancel a different phase of the same launch.
 let pollId=0,recoveryId=0;
 const loginUntil=login?now()+12000:0;
 function record(value){log(version+' sensor '+value+' +'+Math.max(0,Math.round(now()-began))+'ms')}
 function set(value){
  if(state===value)return;
  state=value;if(value)record(value);changed()
 }
 function later(fn,ms){delay(fn,ms)?.unref?.()}
 function ready(){
  if(!received&&child)record('first-reading');
  received=true;checking=false;recoveryId++;pollId++;
  set(child?'ready':'shared')
 }
 function recover(id,n=1){
  if(id!==generation||checking||restarting)return;
  const token=++recoveryId;
  checking=true;set('retry'+n);
  later(()=>{
   if(id!==generation||token!==recoveryId)return;
   checking=false;
   if(check(since)){ready();return}
   if(n===1)recover(id,2);else set('stale')
  },n===1?1600:3800)
 }
 function observe(ok,stamp=now(),incomplete=false){
  if(restarting||state==='integrity')return;
  if(ok&&stamp>=since){
   const changedPartial=partial!==incomplete;
   partial=incomplete;
   if(state!=='ready'&&state!=='shared'){if(!partial||state!=='busy')ready()}
   else if(changedPartial)changed()
  }else if(!checking&&['ready','shared'].includes(state))recover(generation)
 }
 function ensure(){
  if(checking||restarting||state==='integrity')return;
  if(check(since)){ready();return}
  if(['ready','shared'].includes(state)){recover(generation);return}
  if(child||state)return;
  const wait=loginUntil-now();
  if(wait>0){
   const id=++generation;began=now();set('waiting');
   later(()=>{
    if(id!==generation||state!=='waiting')return;
    if(!needed()){set('');return}
    if(check(since))ready();else begin(false)
   },wait);
   return
  }
  begin(false)
 }
 function begin(force,atLogin=login&&!force){
  const id=++generation;
  checking=restarting=partial=received=false;
  phase='launch';zone=signature='unknown';errorCode=null;began=now();since=force?began:0;
  set('pending');
  // The PowerShell process is not the bridge. Only "started" confirms ownership.
  // Stop polling after the deadline. Status events and normal hardware samples
  // still recover a late answer, even after a long Windows permission prompt.
  function watch(ticks){
   const token=++pollId;
   function poll(n){
    if(id!==generation||token!==pollId||restarting||checking)return;
    if(check(since)){ready();return}
    if(!n){
     if(phase==='started')set('nodata');
     else if(phase==='requesting')set(zone==='internet'?'marked':'consent');
     else set('launchTimeout');
     return
    }
    later(()=>poll(n-1),500)
   }
   poll(ticks)
  }
  function status(kind,a,b){
   if(id!==generation)return;
   if(kind==='trust'){
    zone=a;signature=b;record('trust '+a+' '+b);
    if(state==='consent'&&zone==='internet')set('marked');
    else changed();
    return
   }
   if(kind==='error'){errorCode=Number(a);record('error '+errorCode);return}
   if(kind==='preflight'){record('preflight');return}
   if(phase==='started'||phase===kind)return;
   phase=kind;record(kind);
   if(received||restarting){changed();return}
   if(kind==='started'){set('starting');watch(40)}
   else {set('pending');watch(16)}
  }
  try{
   const proc=child=start(force,atLogin);proc.unref();
   function finish(code){
    if(id!==generation)return;
    const requested=restarting;
    record('exit '+(Number.isInteger(code)?code:'unknown'));
    generation++;checking=restarting=false;child=null;phase='';proc.clear?.();
    if(requested&&code===7){
     const token=generation;restarting=true;set('restarting');
     later(()=>{
      if(token!==generation)return;
      if(!needed()){restarting=false;set('');return}
      begin(true)
     },650);
     return
    }
    if(code===10)set('integrity');
    else if(code===8)set('busy');
    else if(check(since))ready();
    else if(code===11)set('review');
    else if([0,2,5].includes(code))recover(generation);
    else set(({3:'missing',4:'denied',9:'blocked'})[code]||'failed')
   }
   proc.once('error',()=>finish(-1));
   // close follows the last stdout data, including a possible native error code.
   proc.once(proc.stdout?'close':'exit',finish);
   watch(24);
   if(proc.stdout)listen(proc.stdout,status)
  }catch{generation++;child=null;phase='';set('failed')}
 }
 function canRetry(){
  if(checking||restarting||['pending','starting','missing'].includes(state))return false;
  if(child&&phase!=='started')return false;
  return partial||!['ready','shared'].includes(state)
 }
 function retry(){
  if(!canRetry()||!needed())return;
  if(!child){
   if(state!=='integrity'&&!partial&&check(since)){ready();return}
   // Explicitly start a deferred helper. No restart flag and no saved consent.
   begin(state!=='review',false);return
  }
  const id=generation;
  try{child.restart()}catch{set('failed');return}
  restarting=true;pollId++;set('restarting');
  later(()=>{
   if(id!==generation||!restarting)return;
   child.clear?.();restarting=false;set('timeout')
  },12000)
 }
 function message(lang){
  const labels={
   waiting:['CPU · Waiting for Windows startup','CPU · 等待 Windows 启动完成'],
   restarting:['CPU · Restarting SensorBridge…','CPU · 正在重启 SensorBridge…'],
   timeout:['CPU · Helper did not confirm shutdown','CPU · 助手尚未确认退出'],
   busy:['CPU · Another bridge is starting or running','CPU · 其他助手正在启动或运行'],
   retry1:['CPU · Checking report again (1/2)','CPU · 正在重新读取传感器（1/2）'],
   retry2:['CPU · Checking report again (2/2)','CPU · 正在重新读取传感器（2/2）'],
   pending:['CPU · Starting SensorBridge…','CPU · 正在启动 SensorBridge…'],
   consent:['CPU · Check the Windows permission prompt','CPU · 请查看 Windows 授权提示'],
   marked:['CPU · Check Windows prompt and file source','CPU · 请检查 Windows 提示及文件来源'],
   review:['CPU · Verify file origin','CPU · 请核对文件来源'],
   launchTimeout:['CPU · No launcher response','CPU · 启动脚本未响应'],
   starting:['CPU · Waiting for the first reading','CPU · 等待首份传感器读数'],
   nodata:['CPU · Helper running, no valid readings','CPU · 助手已启动，暂无有效读数'],
   blocked:['CPU · Windows policy blocked the helper','CPU · 系统策略阻止了助手启动'],
   integrity:['CPU · Sensor file check failed','CPU · 传感器文件校验失败'],
   denied:['CPU · Permission declined','CPU · 未授权'],
   missing:['CPU · Extract the full package again','CPU · 助手缺失，请重新完整解压'],
   failed:['CPU · Check helper and folder permissions','CPU · 请检查助手和目录权限'],
   stale:['CPU · No valid readings','CPU · 暂无有效温度或功耗读数']};
  return labels[state]?.[lang==='zh-CN'?1:0]
 }
 return {ensure,message,observe,retry,get canRetry(){return canRetry()},get state(){return state},
  get diagnostics(){return {zone,signature,errorCode,owned:phase==='started'}}}
};
