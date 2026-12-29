/** Copies the built NSIS installer to an obvious root-level name. */
const { copyFileSync, existsSync, statSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const source = join(root, 'release', 'QuickBoard-1.0.0-x64.exe');
const target = join(root, 'QuickBoard-Setup.exe');

if (!existsSync(source)) {
  console.error('Installer not found at ' + source);
  process.exit(1);
}
copyFileSync(source, target);
console.log('Installer ready: ' + target + ' (' + (statSync(target).size / 1024 / 1024).toFixed(1) + ' MB)');
