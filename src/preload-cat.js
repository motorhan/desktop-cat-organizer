'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pati', {
  click: () => ipcRenderer.send('cat:click'),
  bubbleClick: () => ipcRenderer.send('cat:bubbleClick'),
  setInteractive: on => ipcRenderer.send('cat:interactive', on === true),
  drag: dx => ipcRenderer.send('cat:drag', Number(dx)),
  dragEnd: () => ipcRenderer.send('cat:dragEnd'),
  menu: () => ipcRenderer.send('cat:menu'),
  onSay: fn => ipcRenderer.on('cat:say', (_e, msg) => fn({ text: String(msg.text), hold: !!msg.hold })),
  onMood: fn => ipcRenderer.on('cat:mood', (_e, m) => fn(String(m))),
});
