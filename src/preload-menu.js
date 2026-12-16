'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('patiMenu', {
  run: (id, n) => ipcRenderer.send('menu:run', String(id), n === undefined ? undefined : Number(n)),
  close: () => ipcRenderer.send('menu:close'),
  onReset: fn => ipcRenderer.on('menu:reset', () => fn()),
});
