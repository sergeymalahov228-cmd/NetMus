const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('netmus', {
  platform: process.platform,
  electronVersion: process.versions.electron
});
