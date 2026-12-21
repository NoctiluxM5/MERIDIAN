'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('monitor', {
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
  report(status) {
    ipcRenderer.send('renderer-status', status);
  },
});
