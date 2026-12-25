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
 let state='',running=false;
 function set(value){
  if(state===value)return;
  state=value;log('1.6.0-dev sensor '+state);changed()
 }
 function ensure(){
  if(state==='ready'&&running&&!check()){set('stale');return}
  if(running||['denied','missing','failed','stale'].includes(state))return;
  if(check()){set('shared');return}
  running=true;set('pending');
  try{
   const child=start();child.unref();
   child.once('error',()=>{running=false;set('failed')});
   child.once('exit',code=>{
    running=false;
    set(check()?'shared':({2:'stale',3:'missing',4:'denied'})[code]||'failed')
   });
   function poll(n){
    if(!running)return;
    if(check()){set('ready');return}
    if(!n){set('stale');return}
    delay(()=>poll(n-1),500).unref?.()
   }
   poll(40)
  }catch{running=false;set('failed')}
 }
 function message(lang){
  const labels={pending:['CPU · Waiting for Windows permission / sensors','CPU · 等待系统授权或传感器响应'],
   denied:['CPU · Permission declined. Retry via Tools / Start-SensorBridge.cmd','CPU · 未授权，可用 Tools / Start-SensorBridge.cmd 重试'],
   missing:['CPU · Extract the full package again','CPU · 助手缺失，请重新完整解压'],
   failed:['CPU · Check helper and permissions in Tools','CPU · 请检查 Tools 中的助手及权限'],
   stale:['CPU · Check older helper or hardware driver','CPU · 请检查旧版助手或硬件驱动']};
  return labels[state]?.[lang==='zh-CN'?1:0]
 }
 return {ensure,message,get state(){return state}}
};
