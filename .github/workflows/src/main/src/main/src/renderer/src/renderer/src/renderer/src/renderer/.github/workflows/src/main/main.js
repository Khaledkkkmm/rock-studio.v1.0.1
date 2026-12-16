const { app, BrowserWindow, ipcMain, desktopCapturer, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;

function getDefaultRecordingsDir() {
  const dir = path.join(app.getPath('videos'), 'ROCK STUDIO Recordings');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 960,
    minHeight: 640,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

ipcMain.handle('get-sources', async () => {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 320, height: 180 }
  });
  return sources.map((source) => ({
    id: source.id,
    name: source.name,
    thumbnail: source.thumbnail.toDataURL()
  }));
});

ipcMain.handle('get-system-stats', async () => {
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMemPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);

  let idleMs = 0;
  let totalMs = 0;
  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) {
      totalMs += cpu.times[type];
    }
    idleMs += cpu.times.idle;
  }
  const cpuPercent = totalMs > 0 ? Math.max(1, Math.min(100, Math.round((1 - idleMs / totalMs) * 100))) : 0;

  return { cpu: cpuPercent, ram: usedMemPercent };
});

ipcMain.handle('select-save-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (result.canceled || !result.filePaths.length) {
    return null;
  }
  return result.filePaths[0];
});

ipcMain.handle('save-recording', async (_event, { buffer, filename, folderPath }) => {
  const targetDir = folderPath && fs.existsSync(folderPath) ? folderPath : getDefaultRecordingsDir();
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const safeName = filename || `recording-${Date.now()}.webm`;
  const fullPath = path.join(targetDir, safeName);
  fs.writeFileSync(fullPath, Buffer.from(buffer));
  return fullPath;
});

ipcMain.handle('list-recordings', async (_event, folderPath) => {
  const targetDir = folderPath && fs.existsSync(folderPath) ? folderPath : getDefaultRecordingsDir();
  if (!fs.existsSync(targetDir)) return [];
  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && /\.(webm|mp4|mkv)$/i.test(entry.name))
    .map((entry) => {
      const filePath = path.join(targetDir, entry.name);
      const stats = fs.statSync(filePath);
      return {
        name: entry.name,
        path: filePath,
        size: stats.size,
        modified: stats.mtimeMs
      };
    })
    .sort((a, b) => b.modified - a.modified);
});

ipcMain.handle('open-recording', async (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return false;
  await shell.openPath(filePath);
  return true;
});

ipcMain.handle('show-in-folder', async (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return false;
  shell.showItemInFolder(filePath);
  return true;
});

ipcMain.handle('delete-recording', async (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return false;
  fs.unlinkSync(filePath);
  return true;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
