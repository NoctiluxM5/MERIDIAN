'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('pairing',{
 listen(cb){ipcRenderer.on('pair-state',(_,s)=>cb(s))},
 act(action,value){ipcRenderer.send('pair-action',action,value)}
});

contextBridge.exposeInMainWorld('meridianFrame',Object.freeze({
 minimize:()=>ipcRenderer.send('meridian-window','minimize'),
 close:()=>ipcRenderer.send('meridian-window','close'),
 maximize:()=>ipcRenderer.send('meridian-window','maximize'),
 chinese:process.argv.includes('--meridian-lang=zh-CN'),
 watch:cb=>{if(typeof cb==='function')ipcRenderer.on('meridian-window-state',(_,on)=>cb(on===true))}
}));
