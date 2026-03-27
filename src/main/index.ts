import { app, BrowserWindow, Menu, shell } from 'electron';
import { join } from 'path';
import { is } from '@electron-toolkit/utils';
import { registerAllHandlers, cleanupHandlers } from './ipc/index';
import { abortAllSessions } from './services/llm/session-manager';

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Nexus IDE',
    frame: false,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 12, y: 10 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });

  // Intercept Cmd+key shortcuts before Chromium consumes them
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.meta && input.type === 'keyDown') {
      if (input.key === '\\') {
        mainWindow.webContents.send('shortcut:split-right', {});
        event.preventDefault();
      } else if (input.key === 's') {
        mainWindow.webContents.send('shortcut:save-file', {});
        event.preventDefault();
      } else if (input.key === 'a' && input.shift) {
        mainWindow.webContents.send('shortcut:toggle-agent-sidebar', {});
        event.preventDefault();
      } else if (input.key === 'f' && input.shift) {
        mainWindow.webContents.send('shortcut:focus-search', {});
        event.preventDefault();
      } else if (input.key === 'g' && input.shift) {
        mainWindow.webContents.send('shortcut:focus-git', {});
        event.preventDefault();
      }
    }
  });

  // electron-vite: HMR in dev, file load in production
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.on('before-quit', () => {
  abortAllSessions();
  cleanupHandlers();
});

app.whenReady().then(() => {
  // Minimal menu — prevents default menu from swallowing Cmd+Shift+P
  const menu = Menu.buildFromTemplate([
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);

  registerAllHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
