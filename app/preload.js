const { contextBridge, ipcRenderer: ipc } = require('electron');
contextBridge.exposeInMainWorld('br', {
  sistema: process.platform,
  pedir: (que, x) => ipc.invoke('br', que, x),
  oir: f => { ipc.on('br', (_e, m) => f(m)); }
});
