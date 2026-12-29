'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('monitor', {
  initialTheme: process.argv.includes('--meridian-theme=light') ? 'light' : 'dark',
  onControl(callback) {
    const handler = (_event, message) => callback(message);
    ipcRenderer.on('control', handler);
    return () => ipcRenderer.removeListener('control', handler);
  },
  onHardware(callback) {
    const handler = (_event, sample) => callback(sample);
    ipcRenderer.on('hardware', handler);
    return () => ipcRenderer.removeListener('hardware', handler);
  },
  // @flight
  onTelemetry(callback) {
    const handler = (_event, model) => callback(model);
    ipcRenderer.on('telemetry', handler);
    return () => ipcRenderer.removeListener('telemetry', handler);
  },
  onTelemetryStatus(callback) {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('telemetry-status', handler);
    return () => ipcRenderer.removeListener('telemetry-status', handler);
  },
  // @endflight
  report(status) {
    ipcRenderer.send('renderer-status', status);
  },
});

if(process.argv.includes('--meridian-windowed'))
contextBridge.exposeInMainWorld('meridianFrame',Object.freeze({
 minimize:()=>ipcRenderer.send('meridian-window','minimize'),
 close:()=>ipcRenderer.send('meridian-window','close'),
 maximize:()=>ipcRenderer.send('meridian-window','maximize'),
 overTitle:()=>ipcRenderer.invoke('meridian-title-hover'),
 chinese:process.argv.includes('--meridian-lang=zh-CN'),
 watch:cb=>{if(typeof cb==='function')ipcRenderer.on('meridian-window-state',(_,on)=>cb(on===true))}
}));
