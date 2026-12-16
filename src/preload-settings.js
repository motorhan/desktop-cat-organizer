'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('patiSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: s => ipcRenderer.invoke('settings:save', s),
  pickFolder: current => ipcRenderer.invoke('settings:pickFolder', typeof current === 'string' ? current : ''),
  preview: () => ipcRenderer.invoke('settings:preview'),
});
