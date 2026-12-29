/** Builds the standalone one-click uninstaller next to QuickBoard-Setup.exe. */
const { copyFileSync, existsSync, readdirSync, statSync } = require('node:fs');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

const root = join(__dirname, '..');
const script = join(root, 'build', 'uninstaller.nsi');
const output = join(root, 'QuickBoard-Uninstall.exe');

function findMakensis() {
  const cache = process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache', 'nsis')
    : '';
  if (existsSync(cache)) {
    for (const dir of readdirSync(cache)) {
      const candidate = join(cache, dir, 'makensis.exe');
      if (existsSync(candidate)) return candidate;
    }
  }
  return 'makensis';
}

let makensis;
try {
  makensis = findMakensis();
  execFileSync(makensis, [script], { cwd: root, stdio: 'pipe' });
  // NSIS resolves OutFile relative to the script directory.
  copyFileSync(join(root, 'build', 'QuickBoard-Uninstall.exe'), output);
  console.log('Uninstaller ready: ' + output + ' (' + (statSync(output).size / 1024).toFixed(1) + ' KB)');
} catch (error) {
  console.error('Failed to build QuickBoard-Uninstall.exe:');
  console.error(error && error.stdout ? error.stdout.toString() : error);
  process.exitCode = 1;
}
