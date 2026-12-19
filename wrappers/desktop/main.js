/**
 * RigHub — wrapper desktop (Electron).
 * Abre a URL de produção do RigHub numa janela dark, sem menu feio, com
 * microfone/notificações liberados e links externos no navegador padrão.
 *
 * A URL vem, nesta ordem:
 *   1) config.json (gravado pelo GitHub Actions com o `app_url` informado)
 *   2) variável de ambiente RIGHUB_URL
 *   3) fallback fixo abaixo
 */
const { app, BrowserWindow, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const DEFAULT_URL = 'https://righub-ded6.vercel.app';

function resolveAppUrl() {
  try {
    const cfgPath = path.join(__dirname, 'config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg && typeof cfg.url === 'string' && cfg.url.trim()) return cfg.url.trim();
    }
  } catch {
    /* ignora config inválido e cai no próximo fallback */
  }
  if (process.env.RIGHUB_URL && process.env.RIGHUB_URL.trim()) return process.env.RIGHUB_URL.trim();
  return DEFAULT_URL;
}

const APP_URL = resolveAppUrl();

/** true quando o link aponta pra fora do domínio do RigHub. */
function isExternal(url) {
  try {
    const target = new URL(url);
    const base = new URL(APP_URL);
    return target.origin !== base.origin;
  } catch {
    return false;
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#09090B',
    title: 'RigHub',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadURL(APP_URL);

  // window.open / links com target=_blank
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternal(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // navegações para fora do domínio (notícias, Discord, Steam...) abrem no navegador
  win.webContents.on('will-navigate', (event, url) => {
    if (isExternal(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  // libera microfone (gravar áudio no Chat da Tropa), notificações e afins
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = [
      'media',
      'audioCapture',
      'videoCapture',
      'notifications',
      'clipboard-read',
      'clipboard-sanitized-write',
      'fullscreen',
    ];
    callback(allowed.includes(permission));
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
