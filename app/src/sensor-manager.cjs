'use strict';
const path=require('node:path'), fs=require('node:fs'), {spawn}=require('node:child_process');
const folder=path.resolve(__dirname,'../tools/sensors');
function fresh(){
 try{
  const data=JSON.parse(fs.readFileSync(path.join(folder,'runtime/sensor-live.json'),'utf8'));
  return data.ok===true&&Number.isFinite(data.at)&&Math.abs(Date.now()-data.at)<=5000
 }catch{return false}
}
function launch(){
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
 return spawn(exe,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
  path.join(folder,'ensure-sensor-helper.ps1'),'-OwnerId',String(process.pid)],
  {cwd:folder,windowsHide:true,stdio:'ignore'})
}
exports.create=({log,changed,check=fresh,start=launch,delay=setTimeout})=>{
 let state='',running=false,owner=0,checking=false;
 function set(value){
  if(state===value)return;
  state=value;log('1.6.0-dev sensor '+state);changed()
 }
 // Recheck the report twice without launching a second privileged process.
 function recover(id,n=1){
  if(id!==owner||checking)return;
  checking=true;set('retry'+n);
  delay(()=>{
   if(id!==owner)return;
   checking=false;
   if(check()){set(running?'ready':'shared');return}
   if(n===1)recover(id,2);else set('stale')
  },n===1?1600:3800).unref?.()
 }
 function observe(ok){
  if(ok){
   if(!['shared','ready'].includes(state))set(running?'ready':'shared');
  }else if(!checking&&['ready','shared'].includes(state))recover(owner)
 }
 function ensure(){
  if(checking)return;
  if(check()){set(running?'ready':'shared');return}
  if(state==='ready'||state==='shared'){recover(owner);return}
  if(running||['denied','missing','failed','stale'].includes(state))return;
  const id=++owner;running=true;set('pending');
  try{
   const child=start();child.unref();
   child.once('error',()=>{if(id!==owner)return;owner++;running=checking=false;set('failed')});
   child.once('exit',code=>{
    if(id!==owner)return;
    owner++;running=checking=false;
    if(check())set('shared');
    else if([0,2,5].includes(code))recover(owner);
    else set(({3:'missing',4:'denied'})[code]||'failed')
   });
   function poll(n){
    if(id!==owner||!running||checking)return;
    if(check()){set('ready');return}
    if(!n){recover(id);return}
    delay(()=>poll(n-1),500).unref?.()
   }
   poll(40)
  }catch{running=false;set('failed')}
 }
 function message(lang){
  const labels={retry1:['CPU · Checking report again (1/2)','CPU · 正在重新读取传感器（1/2）'],
   retry2:['CPU · Checking report again (2/2)','CPU · 正在重新读取传感器（2/2）'],
   pending:['CPU · Waiting for Windows permission / sensors','CPU · 等待系统授权或传感器响应'],
   denied:['CPU · Permission declined. Retry via Tools / Start-SensorBridge.cmd','CPU · 未授权，可用 Tools / Start-SensorBridge.cmd 重试'],
   missing:['CPU · Extract the full package again','CPU · 助手缺失，请重新完整解压'],
   failed:['CPU · Check helper and permissions in Tools','CPU · 请检查 Tools 中的助手及权限'],
   stale:['CPU · Check older helper or hardware driver','CPU · 请检查旧版助手或硬件驱动']};
  return labels[state]?.[lang==='zh-CN'?1:0]
 }
 const mayRetry=()=>!running&&!checking&&['denied','failed','stale'].includes(state);
 function retry(){if(mayRetry()){set('');ensure()}}
 return {ensure,message,observe,retry,get canRetry(){return mayRetry()},get state(){return state}}
};
