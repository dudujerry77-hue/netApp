const { app, BrowserWindow, ipcMain, nativeTheme, Notification } = require('electron');
const fs = require('fs');
const path = require('path');
const { createTray, updateTray, destroyTray } = require('./tray');

class JsonStore {
  constructor(defaults) {
    this.defaults = defaults;
    this.filePath = null;
    this.data = { ...defaults };
  }

  init() {
    this.filePath = path.join(app.getPath('userData'), 'settings.json');
    try {
      if (fs.existsSync(this.filePath)) {
        this.data = { ...this.defaults, ...JSON.parse(fs.readFileSync(this.filePath, 'utf8')) };
      } else {
        this.flush();
      }
    } catch (error) {
      console.warn('Settings file could not be read. Defaults will be used.', error);
      this.data = { ...this.defaults };
    }
  }

  get(key) {
    return key.split('.').reduce((value, part) => value?.[part], this.data);
  }

  set(key, value) {
    const parts = key.split('.');
    let cursor = this.data;
    parts.slice(0, -1).forEach((part) => {
      cursor[part] = cursor[part] || {};
      cursor = cursor[part];
    });
    cursor[parts.at(-1)] = value;
    this.flush();
  }

  delete(key) {
    const parts = key.split('.');
    let cursor = this.data;
    parts.slice(0, -1).forEach((part) => {
      cursor = cursor?.[part];
    });
    if (cursor) {
      delete cursor[parts.at(-1)];
      this.flush();
    }
  }

  flush() {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
  }
}

const store = new JsonStore({
  settings: {
    routerUrl: 'http://192.168.0.1',
    username: 'admin',
    password: '',
    signalAlertLimit: 35,
    refreshInterval: 3000,
    autoStart: false,
    runInBackground: true,
    wifiSsid: 'D-Link_DWR-M922',
    wifiPassword: '',
    guestNetworkEnabled: false,
    guestSsid: 'D-Link Guest',
    guestPassword: '',
    dataPlanGb: 120,
    lowDataThresholdGb: 10,
    poorHealthThreshold: 45
  }
});

let mainWindow;

function createWindow() {
  nativeTheme.themeSource = 'dark';

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 760,
    backgroundColor: '#080b10',
    title: 'D-Link Smart Monitor',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    const settings = store.get('settings');
    if (!app.isQuiting && settings.runInBackground) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  createTray({
    app,
    getWindow: () => mainWindow
  });
}

function setAutoStart(enabled) {
  app.setLoginItemSettings({
    openAtLogin: Boolean(enabled),
    path: app.getPath('exe')
  });
}

app.whenReady().then(() => {
  store.init();
  createWindow();
  setAutoStart(store.get('settings.autoStart'));

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  app.isQuiting = true;
  destroyTray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('store:get', (_event, key) => store.get(key));
ipcMain.handle('store:set', (_event, key, value) => {
  store.set(key, value);
  if (key === 'settings' || key === 'settings.autoStart') {
    const settings = key === 'settings' ? value : store.get('settings');
    setAutoStart(settings.autoStart);
  }
  return store.get(key);
});

ipcMain.handle('store:delete', (_event, key) => {
  store.delete(key);
  return true;
});

ipcMain.handle('notification:show', (_event, payload) => {
  if (!Notification.isSupported()) return false;
  new Notification({
    title: payload.title || 'D-Link Smart Monitor',
    body: payload.body || '',
    silent: Boolean(payload.silent)
  }).show();
  return true;
});

ipcMain.handle('tray:update', (_event, stats) => {
  updateTray(stats);
  return true;
});

ipcMain.handle('app:print-pdf', async () => {
  if (!mainWindow) return false;
  await mainWindow.webContents.print({ silent: false, printBackground: true });
  return true;
});
