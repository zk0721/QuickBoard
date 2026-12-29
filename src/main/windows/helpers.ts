import { app, BrowserWindow, protocol } from 'electron';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

export type PageName = 'board' | 'settings' | 'library' | 'boards' | 'tutorial' | 'toolbar' | 'export';

const SCHEME = 'quickboard';
const HOST = 'app';

/** Must be called before app.ready so ES modules load from a secure standard origin. */
export function registerAppScheme(): void {
  if (!protocol) return;
  protocol.registerSchemesAsPrivileged([
    {
      scheme: SCHEME,
      privileges: {
        standard: true,
        secure: true,
        allowServiceWorkers: false,
        supportFetchAPI: true,
        bypassCSP: false,
      },
    },
  ]);
}

function resolveDistRoot(): string {
  const candidates = [
    resolve(app.getAppPath(), 'dist'),
    resolve(__dirname, '..', '..', 'dist'),
    resolve(app.getAppPath(), '..', 'dist'),
  ];
  return candidates.find((dir) => existsSync(join(dir, 'board.html'))) ?? candidates[0];
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

/**
 * Serve dist/ (including files inside app.asar) through a standard secure
 * scheme. Reading with fs + responding via protocol.handle is async-safe and
 * avoids the deprecated registerFileProtocol callback, which failed with
 * ERR_FAILED when several windows loaded at once.
 */
export function initAppProtocol(): void {
  const root = resolve(resolveDistRoot());
  protocol.handle(SCHEME, async (request) => {
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '') || 'board.html';
    } catch {
      return new Response('Bad Request', { status: 400 });
    }
    const target = resolve(root, pathname);
    if (!target.startsWith(root + sep) && target !== root) {
      return new Response('Not Found', { status: 404 });
    }
    try {
      const data = readFileSync(target);
      return new Response(new Uint8Array(data), {
        headers: { 'content-type': MIME_TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream' },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}

/**
 * Absolute path to the preload bundle. Window classes live in
 * dist-electron/main/windows, so a relative ../preload walk is wrong; always
 * resolve from the app root (works both in dev and inside app.asar).
 */
export function preloadPath(): string {
  return join(app.getAppPath(), 'dist-electron', 'preload', 'index.js');
}

export function loadPage(win: BrowserWindow, page: PageName): Promise<void> {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return win.loadURL(`${devUrl.replace(/\/$/, '')}/${page}.html`);
  }
  return win.loadURL(`${SCHEME}://${HOST}/${page}.html`);
}
