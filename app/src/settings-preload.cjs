'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('telemetrySettings',{
 platform:process.platform,
 available:()=>ipcRenderer.invoke('v5-setting','available'),
 save:key=>ipcRenderer.invoke('v5-setting','save',key),
 clear:()=>ipcRenderer.invoke('v5-setting','clear')
});

contextBridge.exposeInMainWorld('meridianFrame',Object.freeze({
 minimize:()=>ipcRenderer.send('meridian-window','minimize'),
 close:()=>ipcRenderer.send('meridian-window','close'),
 maximize:()=>ipcRenderer.send('meridian-window','maximize'),
 chinese:process.argv.includes('--meridian-lang=zh-CN'),
 watch:cb=>{if(typeof cb==='function')ipcRenderer.on('meridian-window-state',(_,on)=>cb(on===true))}
}));
