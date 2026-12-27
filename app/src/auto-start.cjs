'use strict';
// Main process only. No executable, arguments or scope come from the renderer.
// Use the existing application ID across portable builds. A second launch
// during logon can never request a second dashboard or open the setup window.
const path=require('node:path');
function createAutoStart(app,host,id){
 const exe=host.execPath;
 const available=host.platform==='win32'&&app.isPackaged===true&&typeof exe==='string'&&
   path.win32.isAbsolute(exe)&&path.win32.basename(exe).toLowerCase()==='meridian.exe'&&
   typeof app.getLoginItemSettings==='function'&&typeof app.setLoginItemSettings==='function';
 const options=()=>({path:exe,args:['--meridian-launcher','--meridian-login']});
 let cached='unavailable',checked=-Infinity;
 function read(refresh=false){
   if(!available)return 'unavailable';
   const now=Date.now();
   if(!refresh&&now>=checked&&now-checked<15000)return cached;
   checked=now;
   try{
     const query=options(),result=app.getLoginItemSettings(query);
     const own=result.launchItems?.find(v=>v.scope==='user'&&v.name===id&&
       typeof v.path==='string'&&v.path.toLowerCase()===exe.toLowerCase()&&
       Array.isArray(v.args)&&v.args.length===query.args.length&&v.args.every((a,i)=>a===query.args[i]));
     // An unrelated launch entry must never override Windows' disabled state.
     if(own)cached=own.enabled?'on':'blocked';
     else if(result.openAtLogin===true)cached=result.executableWillLaunchAtLogin===false?'blocked':'on';
     else cached=result.openAtLogin===false?'off':'unavailable'
   }catch{cached='unavailable'}
   return cached
 }
 function write(state){
   try{
     app.setLoginItemSettings({...options(),name:id,openAtLogin:state!=='off',enabled:state==='on'});
     return read(true)===state
   }catch{read(true);return false}
 }
 function change(value){
   if(typeof value!=='boolean')return null;
   const before=read(true),after=value?'on':'off';
   if(before==='unavailable')return null;
   if(before===after)return {rollback:()=>true};
   if(!write(after)){
     if(cached!==before&&cached!=='unavailable')write(before);
     return null
   }
   return {rollback:()=>write(before)}
 }
 return Object.freeze({read,change})
}
module.exports={createAutoStart};

