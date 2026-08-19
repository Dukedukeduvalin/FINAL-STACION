const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', '..', 'FSP_CONTROL.html');
const destDir = path.join(__dirname, '..', 'app');
const dest = path.join(destDir, 'FSP_CONTROL.html');

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log('Copied', src, '->', dest);
