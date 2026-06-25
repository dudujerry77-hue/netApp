const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('smartMonitor', {
  store: {
    get: (key) => ipcRenderer.invoke('store:get', key),
    set: (key, value) => ipcRenderer.invoke('store:set', key, value),
    delete: (key) => ipcRenderer.invoke('store:delete', key)
  },
  notify: (payload) => ipcRenderer.invoke('notification:show', payload),
  updateTray: (stats) => ipcRenderer.invoke('tray:update', stats),
  printPdf: () => ipcRenderer.invoke('app:print-pdf')
});
