import {
  app,
  BrowserWindow,
  desktopCapturer,
  ipcMain,
  session,
  systemPreferences,
  webContents,
  type DesktopCapturerSource,
  type Video,
} from 'electron';

// Main-process half of screen sharing, set up in one call like Jitsi's
// setupScreenSharingMain (@jitsi/electron-sdk).
// Flow: the renderer draws a Discord-style picker from `get-screen-sources`,
// sends back the chosen id (`choose-screen-source`), then calls
// getDisplayMedia, which lands in setDisplayMediaRequestHandler with it.
// https://www.electronjs.org/docs/latest/api/desktop-capturer

export type ScreenSource = {
  id: string;
  name: string;
  kind: 'screen' | 'window';
  thumbnail: string | null; // a JPEG data URL
};

export type ScreenSourceList = {
  permission: 'granted' | 'denied';
  // Only a packaged app can restart itself (dev runs under Forge).
  canRelaunch: boolean;
  // Whether the computer's sound can be shared along with the screen.
  canShareSystemAudio: boolean;
  sources: ScreenSource[];
};

type ChosenSource = { source: Video; withSystemAudio: boolean };

// Small JPEG thumbnails, fetched once per picker: full-size PNG captures of
// every window are what makes some pickers slow and memory hungry.
const THUMBNAIL_SIZE = { width: 320, height: 180 };
const THUMBNAIL_JPEG_QUALITY = 70;

// Per renderer (webContents id). Only {id, name}: that is all getDisplayMedia
// needs, so no thumbnails stay in memory.
const listedSourcesByContents = new Map<number, Video[]>();
const chosenSourceByContents = new Map<number, ChosenSource>();

// macOS has no prompt API for screen recording: the first capture attempt
// (getSources) shows it, and the grant only applies after a relaunch.
// Windows and Linux (portal picker) need no app-level permission.
// https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesgetmediaaccessstatusmediatype-windows-macos
const getScreenPermission = (): ScreenSourceList['permission'] =>
  process.platform !== 'darwin' ||
  systemPreferences.getMediaAccessStatus('screen') === 'granted'
    ? 'granted'
    : 'denied';

// 'loopback' captures system audio "on Windows and on macOS 14.2 and later"
// (session docs; the bundled electron.d.ts still says Windows only). On macOS
// it comes from the CoreAudio tap, Chromium's default since Electron 39.
// Older macOS has no tap, so the option is hidden there.
// https://www.electronjs.org/docs/latest/api/session#sessetdisplaymediarequesthandlerhandler-opts
// https://www.electronjs.org/docs/latest/api/desktop-capturer#macos-versions-142-or-higher
const MAC_SYSTEM_AUDIO_MIN_VERSION = [14, 2];

const isAtLeast = (version: string, minimum: number[]) => {
  const parts = version.split('.').map(Number);
  for (const [index, required] of minimum.entries()) {
    const part = parts[index] ?? 0;
    if (part !== required) return part > required;
  }
  return true;
};

// macOS only for now: it is the only platform this was tested on. Echo is
// not the reason: restrictOwnAudio (see localTracks.ts) already leaves out
// the sound PairKit itself plays. Windows also supports 'loopback'; enable it
// here once sharing with sound has been checked there.
const canShareSystemAudio = () =>
  process.platform === 'darwin' &&
  isAtLeast(process.getSystemVersion(), MAC_SYSTEM_AUDIO_MIN_VERSION);

const toScreenSource = (source: DesktopCapturerSource): ScreenSource => ({
  id: source.id,
  name: source.name,
  kind: source.id.startsWith('screen:') ? 'screen' : 'window',
  thumbnail: source.thumbnail.isEmpty()
    ? null
    : `data:image/jpeg;base64,${source.thumbnail
        .toJPEG(THUMBNAIL_JPEG_QUALITY)
        .toString('base64')}`,
});

const listScreenSources = async (
  contentsId: number,
): Promise<ScreenSourceList> => {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: THUMBNAIL_SIZE,
    fetchWindowIcons: false,
  });
  // Our own windows are left out: sharing the call window shows the call
  // inside itself, frame after frame (the "infinite mirror").
  const ownSourceIds = new Set(
    BrowserWindow.getAllWindows().map((window) => window.getMediaSourceId()),
  );
  const shareable = sources.filter(
    (source) => !ownSourceIds.has(source.id) && source.name.trim() !== '',
  );
  listedSourcesByContents.set(
    contentsId,
    shareable.map(({ id, name }) => ({ id, name })),
  );
  const permission = getScreenPermission();
  return {
    permission,
    canRelaunch: app.isPackaged,
    canShareSystemAudio: canShareSystemAudio(),
    sources: permission === 'granted' ? shareable.map(toScreenSource) : [],
  };
};

// Call once the app is ready. `isAppUrl` decides which pages may share.
export const setupScreenSharingMain = (isAppUrl: (url: string) => boolean) => {
  const isTrusted = (
    event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent,
  ) => isAppUrl(event.senderFrame?.url ?? '');

  ipcMain.handle('get-screen-sources', (event) => {
    if (!isTrusted(event))
      throw new Error('Rejected get-screen-sources request');
    return listScreenSources(event.sender.id);
  });

  ipcMain.handle(
    'choose-screen-source',
    (event, sourceId: unknown, withSystemAudio: unknown) => {
      const source = listedSourcesByContents
        .get(event.sender.id)
        ?.find(({ id }) => id === sourceId);
      if (!isTrusted(event) || !source || typeof withSystemAudio !== 'boolean')
        throw new Error('Rejected choose-screen-source request');
      listedSourcesByContents.delete(event.sender.id);
      chosenSourceByContents.set(event.sender.id, {
        source,
        withSystemAudio: withSystemAudio && canShareSystemAudio(),
      });
    },
  );

  // Granting screen recording only takes effect in a new process on macOS.
  // https://www.electronjs.org/docs/latest/api/app#apprelaunchoptions
  ipcMain.on('relaunch-app', (event) => {
    if (!isTrusted(event) || !app.isPackaged) return;
    app.relaunch();
    app.exit(0);
  });

  // Hands out only the source the user picked in our picker, once, and only
  // to our own page. callback(null) refuses (getDisplayMedia rejects).
  // audio 'loopback' adds the computer's sound, only when the user asked for
  // it and the page asked for audio (getDisplayMedia({ audio: true })).
  // https://www.electronjs.org/docs/latest/api/session#sessetdisplaymediarequesthandlerhandler-opts
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const frame = request.frame;
    const contents = frame ? webContents.fromFrame(frame) : undefined;
    const chosen = contents && chosenSourceByContents.get(contents.id);
    if (contents) chosenSourceByContents.delete(contents.id);
    if (!frame || !chosen || !isAppUrl(frame.url)) return callback(null);
    // Same shape as the desktopCapturer docs example:
    // callback({ video: sources[0], audio: 'loopback' })
    const streams: Electron.Streams = { video: chosen.source };
    if (chosen.withSystemAudio && request.audioRequested)
      streams.audio = 'loopback';
    callback(streams);
  });

  // Forget a closed window's picks.
  app.on('web-contents-created', (_event, contents) => {
    const contentsId = contents.id;
    contents.once('destroyed', () => {
      listedSourcesByContents.delete(contentsId);
      chosenSourceByContents.delete(contentsId);
    });
  });
};
