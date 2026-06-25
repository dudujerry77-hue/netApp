const { Menu, Tray, nativeImage } = require('electron');
const path = require('path');

let tray;
let currentStats = {
  signal: 0,
  health: 0,
  dataLeft: '-- GB',
  download: '0 Mbps',
  upload: '0 Mbps',
  online: false
};

function createTray({ app, getWindow }) {
  const iconPath = path.join(__dirname, '..', '..', 'assets', 'tray.png');
  const image = nativeImage.createFromPath(iconPath);
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image.resize({ width: 16, height: 16 }));

  tray.setToolTip('D-Link Smart Monitor');
  tray.on('click', () => {
    const win = getWindow();
    if (!win) return;
    win.isVisible() ? win.hide() : win.show();
  });

  tray.setContextMenu(Menu.buildFromTemplate([
    {
      label: 'Show Dashboard',
      click: () => getWindow()?.show()
    },
    {
      label: 'Hide Dashboard',
      click: () => getWindow()?.hide()
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuiting = true;
        app.quit();
      }
    }
  ]));

  updateTray(currentStats);
}

function updateTray(stats = {}) {
  currentStats = { ...currentStats, ...stats };
  if (!tray) return;

  const label = `${currentStats.online ? 'Online' : 'Offline'} | Signal ${currentStats.signal}% | Health ${currentStats.health}% | Data Left ${currentStats.dataLeft} | Down ${currentStats.download} | Up ${currentStats.upload}`;
  tray.setToolTip(`D-Link Smart Monitor\n${label}`);

  if (process.platform === 'darwin') {
    tray.setTitle(`${currentStats.signal}%`);
  }
}

function destroyTray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}

module.exports = { createTray, updateTray, destroyTray };
