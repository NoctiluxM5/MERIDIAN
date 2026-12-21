'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('pairing',{
 listen(cb){ipcRenderer.on('pair-state',(_,s)=>cb(s))},
 act(action,value){ipcRenderer.send('pair-action',action,value)}
});
