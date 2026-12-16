const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rockStudioAPI', {
  getSources: () => ipcRenderer.invoke('get-sources'),
  getSystemStats: () => ipcRenderer.invoke('get-system-stats'),
  selectSaveFolder: () => ipcRenderer.invoke('select-save-folder'),
  saveRecording: (payload) => ipcRenderer.invoke('save-recording', payload),
  listRecordings: (folderPath) => ipcRenderer.invoke('list-recordings', folderPath),
  openRecording: (filePath) => ipcRenderer.invoke('open-recording', filePath),
  showInFolder: (filePath) => ipcRenderer.invoke('show-in-folder', filePath),
  deleteRecording: (filePath) => ipcRenderer.invoke('delete-recording', filePath)
});
