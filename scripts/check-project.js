const fs = require('fs');
const path = require('path');

const required = [
  'package.json',
  'src/main/main.js',
  'src/main/preload.js',
  'src/main/tray.js',
  'src/renderer/index.html',
  'src/renderer/css/styles.css',
  'src/renderer/js/app.js',
  'src/renderer/js/services/router-service.js',
  'src/renderer/js/services/storage-service.js'
];

const root = path.resolve(__dirname, '..');
const missing = required.filter((file) => !fs.existsSync(path.join(root, file)));

if (missing.length) {
  console.error(`Missing files:\n${missing.join('\n')}`);
  process.exit(1);
}

console.log('Project structure looks good.');
