const { contextBridge } = require('electron');

// Only safe, read-only information is shared with the page
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform
});
