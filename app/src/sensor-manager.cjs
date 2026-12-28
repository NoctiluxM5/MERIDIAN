'use strict';
const path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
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
function launch(force){
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
 const key=require('node:crypto').randomUUID();
 const child=spawn(exe,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
  path.join(folder,'ensure-sensor-helper.ps1'),'-OwnerId',String(process.pid),'-ControlId',key,...(force?['-Restart']:[])],
  {cwd:folder,windowsHide:true,stdio:'ignore'});
 // Only the matching supervisor can honour this request. It owns the elevated child.
 const request=path.join(runtime,'restart-'+key+'.flag');
 child.restart=()=>fs.writeFileSync(request,'restart',{flag:'wx'});
 child.clear=()=>{try{fs.unlinkSync(request)}catch{}};
 return child
}
exports.usable=usable;
exports.create=({log,changed,check=fresh,start=launch,delay=setTimeout,now=Date.now,login=false,needed=()=>true})=>{
 let state='',partial=false,child=null,generation=0,checking=false,restarting=false,since=0;
 const loginUntil=login?now()+12000:0;
 function set(value){
  if(state===value)return;
  state=value;log('1.6.1-dev sensor '+state);changed()
 }
 function later(fn,ms){delay(fn,ms)?.unref?.()}
 function ready(){set(child?'ready':'shared')}
 function recover(id,n=1){
  if(id!==generation||checking||restarting)return;
  checking=true;set('retry'+n);
  later(()=>{
   if(id!==generation)return;
   checking=false;
   if(check(since)){ready();return}
   if(n===1)recover(id,2);else set('stale')
  },n===1?1600:3800)
 }
 function observe(ok,stamp=now(),incomplete=false){
  if(restarting)return;
  if(ok&&stamp>=since){partial=incomplete;if(!partial||state!=='busy')ready()}
  else if(!checking&&['ready','shared'].includes(state))recover(generation)
 }
 function ensure(){
  if(checking||restarting)return;
  if(check(since)){ready();return}
  if(['ready','shared'].includes(state)){recover(generation);return}
  if(child||state)return;
  const wait=loginUntil-now();
  if(wait>0){
   const id=++generation;set('waiting');
   later(()=>{
    if(id!==generation||state!=='waiting')return;
    if(!needed()){set('');return}
    if(check(since))ready();else begin(false)
   },wait);
   return
  }
  begin(false)
 }
 function begin(force){
  const id=++generation;
  checking=restarting=false;
  since=force?now():0;
  set('pending');
  try{
   const proc=child=start(force);proc.unref();
   function finish(code){
    if(id!==generation)return;
    const requested=restarting;
    generation++;checking=restarting=false;child=null;proc.clear?.();
    if(requested&&code===7){
     const token=generation;restarting=true;set('restarting');
     later(()=>{if(token===generation)begin(true)},650);
     return
    }
    if(code===8)set('busy');
    else if(check(since))ready();
    else if([0,2,5].includes(code))recover(generation);
    else set(({3:'missing',4:'denied'})[code]||'failed')
   }
   proc.once('error',()=>finish(-1));proc.once('exit',finish);
   function poll(n){
    if(id!==generation||restarting||checking)return;
    if(check(since)){ready();return}
    if(!n){recover(id);return}
    later(()=>poll(n-1),500)
   }
   poll(40)
  }catch{generation++;child=null;set('failed')}
 }
 function canRetry(){return !checking&&!restarting&&!['pending','missing'].includes(state)&&(partial||!['ready','shared'].includes(state))}
 function retry(){
  if(!canRetry())return;
  if(!child){begin(true);return}
  const id=generation;
  try{child.restart()}catch{set('failed');return}
  restarting=true;set('restarting');
  later(()=>{
   if(id!==generation||!restarting)return;
   child.clear?.();restarting=false;set('timeout')
  },12000)
 }
 function message(lang){
  const labels={
   waiting:['CPU · Waiting for Windows startup','CPU · 等待 Windows 启动完成'],
   restarting:['CPU · Restarting SensorBridge…','CPU · 正在重启 SensorBridge…'],
   timeout:['CPU · Helper not responding. Exit and reopen MERIDIAN','CPU · 助手未响应，请退出并重新打开仪表'],
   busy:['CPU · Close the other bridge first','CPU · 请先关闭其他目录的助手'],
   retry1:['CPU · Checking report again (1/2)','CPU · 正在重新读取传感器（1/2）'],
   retry2:['CPU · Checking report again (2/2)','CPU · 正在重新读取传感器（2/2）'],
   pending:['CPU · Waiting for Windows permission / sensors','CPU · 等待系统授权或传感器响应'],
   denied:['CPU · Permission declined','CPU · 未授权'],
   missing:['CPU · Extract the full package again','CPU · 助手缺失，请重新完整解压'],
   failed:['CPU · Check helper and folder permissions','CPU · 请检查助手和目录权限'],
   stale:['CPU · No valid readings','CPU · 暂无有效温度或功耗读数']};
  return labels[state]?.[lang==='zh-CN'?1:0]
 }
 return {ensure,message,observe,retry,get canRetry(){return canRetry()},get state(){return state}}
};
