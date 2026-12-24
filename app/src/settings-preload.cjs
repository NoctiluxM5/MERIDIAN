'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('telemetrySettings',{
 platform:process.platform,
 save:key=>ipcRenderer.invoke('v5-setting','save',key),
 clear:()=>ipcRenderer.invoke('v5-setting','clear')
});
