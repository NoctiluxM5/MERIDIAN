'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const ask=(name,options)=>ipcRenderer.invoke('meridian-setup',name,options);
contextBridge.exposeInMainWorld('meridianSetup',Object.freeze({
 read:()=>ask('read'),
 save:options=>ask('save',options),
 demo:options=>ask('demo',options),
 telemetry:language=>ask('telemetry',language), // @flight-only
 tools:()=>ask('tools'),
 onPaired:fn=>{if(typeof fn==='function')ipcRenderer.on('meridian-paired',(_event,value)=>fn(value===true))},
 onDisplays:fn=>{ipcRenderer.on('meridian-displays',(_event,value)=>fn(value))},
 onLogin:fn=>{if(typeof fn==='function')ipcRenderer.on('meridian-login-state',(_event,value)=>fn(value))},
 onConnection:fn=>{ipcRenderer.on('meridian-connection',(_event,value)=>fn(value))} // @flight-only
}));

contextBridge.exposeInMainWorld('meridianFrame',Object.freeze({
 minimize:()=>ipcRenderer.send('meridian-window','minimize'),
 close:()=>ipcRenderer.send('meridian-window','close'),
 maximize:()=>ipcRenderer.send('meridian-window','maximize'),
 chinese:process.argv.includes('--meridian-lang=zh-CN'),
 watch:cb=>{if(typeof cb==='function')ipcRenderer.on('meridian-window-state',(_,on)=>cb(on===true))}
}));
