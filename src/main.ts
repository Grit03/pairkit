import {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  session,
  shell,
  systemPreferences,
  type Rectangle,
} from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';

// Windows installer shortcut handling (Forge template).
if (started) app.quit();

const MINI_SIZE = { width: 360, height: 203 };
const SCREEN_MARGIN = 24;
const normalBoundsByWindow = new WeakMap<BrowserWindow, Rectangle>();

// Security checklist #5, #17: only our own pages may get camera/mic or send IPC.
// https://www.electronjs.org/docs/latest/tutorial/security
const isAppUrl = (url: string) =>
  MAIN_WINDOW_VITE_DEV_SERVER_URL
    ? url.startsWith(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    : url.startsWith('file://');

const createWindow = () => {
  const window = new BrowserWindow({
    width: 960,
    height: 600,
    minWidth: 240,
    minHeight: 135,
    backgroundColor: '#111',
    // https://www.electronjs.org/docs/latest/tutorial/custom-title-bar
    titleBarStyle: 'hidden',
    ...(process.platform !== 'darwin' ? { titleBarOverlay: true } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      // Keep decoding/painting the call while another app has focus.
      // https://www.electronjs.org/docs/latest/api/browser-window (webPreferences.backgroundThrottling)
      backgroundThrottling: false,
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    window.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
};

// "PiP": the same window shrinks and floats above other apps, so the single
// RTCPeerConnection and video decoder are reused (no second renderer process).
const setMiniMode = (window: BrowserWindow, isMini: boolean) => {
  if (isMini) {
    normalBoundsByWindow.set(window, window.getBounds());
    const { workArea } = screen.getDisplayMatching(window.getBounds());
    window.setBounds({
      x: workArea.x + workArea.width - MINI_SIZE.width - SCREEN_MARGIN,
      y: workArea.y + workArea.height - MINI_SIZE.height - SCREEN_MARGIN,
      ...MINI_SIZE,
    });
    window.setAspectRatio(16 / 9);
    // https://www.electronjs.org/docs/latest/api/browser-window#winsetalwaysontopflag-level-relativelevel
    window.setAlwaysOnTop(true, 'floating');
    // visibleOnFullScreen: macOS only, also float above fullscreen apps.
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    if (process.platform === 'darwin') window.setWindowButtonVisibility(false);
    return;
  }

  window.setAlwaysOnTop(false);
  window.setVisibleOnAllWorkspaces(false);
  window.setAspectRatio(0);
  if (process.platform === 'darwin') window.setWindowButtonVisibility(true);
  const normalBounds = normalBoundsByWindow.get(window);
  if (normalBounds) window.setBounds(normalBounds);
};

// IPC pattern 2 (renderer -> main, two-way): the renderer awaits the resize.
// https://www.electronjs.org/docs/latest/tutorial/ipc
ipcMain.handle('set-mini-mode', (event, isMini: unknown) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  const isTrustedRequest = isAppUrl(event.senderFrame?.url ?? '');
  if (!window || !isTrustedRequest || typeof isMini !== 'boolean')
    throw new Error('Rejected set-mini-mode request');
  setMiniMode(window, isMini);
});

// A denied camera/mic can only be re-enabled in OS settings.
// https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesaskformediaaccessmediatype-macos
// https://www.electronjs.org/docs/latest/api/shell#shellopenexternalurl-options
const MEDIA_SETTINGS_URLS: Partial<Record<NodeJS.Platform, string>> = {
  darwin:
    'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera',
  win32: 'ms-settings:privacy-webcam',
};

ipcMain.on('open-media-settings', (event) => {
  const settingsUrl = MEDIA_SETTINGS_URLS[process.platform];
  if (settingsUrl && isAppUrl(event.senderFrame?.url ?? ''))
    shell.openExternal(settingsUrl);
});

app.whenReady().then(async () => {
  // Deny everything except camera/mic and clipboard writes (room code copy,
  // navigator.clipboard.writeText) for our own page. Electron approves all
  // permission requests when no handler is set.
  // https://www.electronjs.org/docs/latest/api/session#sessetpermissionrequesthandlerhandler
  const ALLOWED_PERMISSIONS = new Set(['media', 'clipboard-sanitized-write']);
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback, details) => {
      callback(
        ALLOWED_PERMISSIONS.has(permission) && isAppUrl(details.requestingUrl),
      );
    },
  );

  // macOS 10.14+ needs OS-level consent before getUserMedia works.
  // https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesaskformediaaccessmediatype-macos
  if (process.platform === 'darwin') {
    await Promise.all([
      systemPreferences.askForMediaAccess('camera'),
      systemPreferences.askForMediaAccess('microphone'),
    ]);
  }

  createWindow();
  // In development a second window opens so two peers can call each other on
  // one machine over BroadcastChannel, without running the signaling server.
  if (!app.isPackaged) createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
