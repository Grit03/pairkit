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
import log from 'electron-log/main';
import { updateElectronApp } from 'update-electron-app';
import { setupDiagnosticsMain } from './main/diagnostics';
import { setupScreenSharingMain } from './main/screenSharing';

// Windows installer shortcut handling (Forge template).
if (started) app.quit();

// The call screen's title bar (--titlebar-height in index.css).
const TITLEBAR_HEIGHT = 44;
// In the mini window there is no title bar. macOS hides its buttons there;
// the Windows/Linux caption buttons can't be hidden, so they shrink instead.
const MINI_TITLEBAR_HEIGHT = 28;
const MINI_SIZE = { width: 360, height: 203 };
const SCREEN_MARGIN = 24;
// Where the window was before it shrank, and whether it was fullscreen.
const normalStateByWindow = new WeakMap<
  BrowserWindow,
  { bounds: Rectangle; wasFullScreen: boolean }
>();

// Security checklist #5, #17: only our own pages may get camera/mic or send IPC.
// https://www.electronjs.org/docs/latest/tutorial/security
const isAppUrl = (url: string) =>
  MAIN_WINDOW_VITE_DEV_SERVER_URL
    ? url.startsWith(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    : url.startsWith('file://');

// First, so even a crash during startup lands in the log file.
setupDiagnosticsMain(isAppUrl);

// Checks GitHub Releases (via update.electronjs.org, found from the
// `repository` field in package.json) at launch and every 10 minutes, then
// asks to restart once an update is downloaded. Does nothing in development
// or on Linux. Logged so a failed update shows up in the diagnostics report.
// https://github.com/electron/update-electron-app
updateElectronApp({ logger: log.scope('update') });

const createWindow = () => {
  const window = new BrowserWindow({
    // 16:10, like the old 960x600, with more room for a shared screen.
    width: 1120,
    height: 700,
    minWidth: 240,
    minHeight: 135,
    backgroundColor: '#0c0e15',
    // https://www.electronjs.org/docs/latest/tutorial/custom-title-bar
    titleBarStyle: 'hidden',
    // Window controls centered in the title bar. On Windows/Linux the caption
    // buttons draw their own background: --stage, the color of both the
    // lobby and the call's title bar, so they sit on it without a seam
    // (the system default can be a light bar on this dark app).
    // https://www.electronjs.org/docs/latest/api/structures/base-window-options
    ...(process.platform === 'darwin'
      ? { trafficLightPosition: { x: 16, y: 16 } }
      : {
          titleBarOverlay: {
            color: '#0c0e15',
            symbolColor: '#edf0fc',
            height: TITLEBAR_HEIGHT,
          },
        }),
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

// A fullscreen window ignores setBounds and stays fullscreen, so it has to
// leave fullscreen first. On macOS that is an animation: wait for its end.
// https://www.electronjs.org/docs/latest/api/browser-window#event-leave-full-screen
const leaveFullScreen = (window: BrowserWindow) =>
  new Promise<void>((resolve) => {
    if (!window.isFullScreen()) return resolve();
    window.once('leave-full-screen', () => resolve());
    window.setFullScreen(false);
  });

// "PiP": the same window shrinks and floats above other apps, so the single
// RTCPeerConnection and video decoder are reused (no second renderer process).
const setMiniMode = async (window: BrowserWindow, isMini: boolean) => {
  if (isMini) {
    const wasFullScreen = window.isFullScreen();
    await leaveFullScreen(window);
    normalStateByWindow.set(window, {
      bounds: window.getBounds(),
      wasFullScreen,
    });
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
    else window.setTitleBarOverlay({ height: MINI_TITLEBAR_HEIGHT });
    return;
  }

  window.setAlwaysOnTop(false);
  window.setVisibleOnAllWorkspaces(false);
  window.setAspectRatio(0);
  if (process.platform === 'darwin') window.setWindowButtonVisibility(true);
  else window.setTitleBarOverlay({ height: TITLEBAR_HEIGHT });
  const normalState = normalStateByWindow.get(window);
  if (!normalState) return;
  window.setBounds(normalState.bounds);
  if (normalState.wasFullScreen) window.setFullScreen(true);
};

// IPC pattern 2 (renderer -> main, two-way): the renderer awaits the resize.
// https://www.electronjs.org/docs/latest/tutorial/ipc
ipcMain.handle('set-mini-mode', async (event, isMini: unknown) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  const isTrustedRequest = isAppUrl(event.senderFrame?.url ?? '');
  if (!window || !isTrustedRequest || typeof isMini !== 'boolean')
    throw new Error('Rejected set-mini-mode request');
  await setMiniMode(window, isMini);
});

type MediaSource = 'camera' | 'microphone';
const isMediaSource = (value: unknown): value is MediaSource =>
  value === 'camera' || value === 'microphone';
type SettingsSource = MediaSource | 'screen';
const isSettingsSource = (value: unknown): value is SettingsSource =>
  isMediaSource(value) || value === 'screen';

// Asked when the user turns the camera or mic on, not at launch: joining a
// room needs neither. macOS shows its consent prompt only the first time.
// Checked before getUserMedia because on macOS a denied app can still get a
// "live" camera track that never delivers a frame (a black preview).
// https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesgetmediaaccessstatusmediatype-windows-macos
// https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesaskformediaaccessmediatype-macos
ipcMain.handle('request-media-access', async (event, source: unknown) => {
  if (!isAppUrl(event.senderFrame?.url ?? '') || !isMediaSource(source))
    throw new Error('Rejected request-media-access request');
  if (process.platform === 'darwin') {
    const status = systemPreferences.getMediaAccessStatus(source);
    if (status === 'not-determined')
      return systemPreferences.askForMediaAccess(source);
    return status !== 'denied' && status !== 'restricted';
  }
  // Windows can report a denial but has no prompt; elsewhere getUserMedia decides.
  if (process.platform === 'win32')
    return systemPreferences.getMediaAccessStatus(source) !== 'denied';
  return true;
});

// A denied camera/mic can only be re-enabled in OS settings.
// https://www.electronjs.org/docs/latest/api/shell#shellopenexternalurl-options
const MEDIA_SETTINGS_URLS: Partial<
  Record<NodeJS.Platform, Partial<Record<SettingsSource, string>>>
> = {
  darwin: {
    camera:
      'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera',
    microphone:
      'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
    // "Screen & System Audio Recording" (Screen Recording before macOS 15).
    screen:
      'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
  },
  win32: {
    camera: 'ms-settings:privacy-webcam',
    microphone: 'ms-settings:privacy-microphone',
  },
};

ipcMain.on('open-media-settings', (event, source: unknown) => {
  if (!isSettingsSource(source) || !isAppUrl(event.senderFrame?.url ?? ''))
    return;
  const settingsUrl = MEDIA_SETTINGS_URLS[process.platform]?.[source];
  if (settingsUrl) shell.openExternal(settingsUrl);
});

app.whenReady().then(() => {
  // A packaged app takes its icon from the bundle (forge.config.mts); in
  // development the Dock would show the default Electron icon.
  if (!app.isPackaged && process.platform === 'darwin') {
    app.dock?.setIcon(path.join(app.getAppPath(), 'assets/icon.png'));
  }
  // Deny everything except camera/mic and clipboard writes (room code copy,
  // navigator.clipboard.writeText) for our own page. Electron approves all
  // permission requests when no handler is set.
  // https://www.electronjs.org/docs/latest/api/session#sessetpermissionrequesthandlerhandler
  // display-capture: getDisplayMedia (the source itself is still picked in
  // setDisplayMediaRequestHandler). fullscreen: viewing a shared screen.
  const ALLOWED_PERMISSIONS = new Set([
    'media',
    'clipboard-sanitized-write',
    'display-capture',
    'fullscreen',
  ]);
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback, details) => {
      callback(
        ALLOWED_PERMISSIONS.has(permission) && isAppUrl(details.requestingUrl),
      );
    },
  );

  setupScreenSharingMain(isAppUrl);

  createWindow();
  // In development a second window opens so two peers can call each other on
  // one machine (still through the signaling server).
  if (!app.isPackaged) createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
