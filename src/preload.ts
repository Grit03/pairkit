import { contextBridge, ipcRenderer } from 'electron';
import type { DeviceSource } from './call/core/LocalParticipant';
import type { ScreenSourceList } from './main/screenSharing';

export type { ScreenSource, ScreenSourceList } from './main/screenSharing';

// Expose a wrapped call, never raw ipcRenderer (security checklist #20).
// https://www.electronjs.org/docs/latest/tutorial/ipc
const desktopApi = {
  setMiniMode: (isMini: boolean): Promise<void> =>
    ipcRenderer.invoke('set-mini-mode', isMini),
  // Resolves false when the OS has camera/mic access turned off for the app.
  requestMediaAccess: (source: DeviceSource): Promise<boolean> =>
    ipcRenderer.invoke('request-media-access', source),
  openMediaSettings: (source: DeviceSource | 'screen') =>
    ipcRenderer.send('open-media-settings', source),
  // Screens and windows to share. Empty when macOS screen recording is off.
  getScreenSources: (): Promise<ScreenSourceList> =>
    ipcRenderer.invoke('get-screen-sources'),
  // The next getDisplayMedia call captures this source, plus the computer's
  // sound when withSystemAudio is set and the OS supports it.
  chooseScreenSource: (
    sourceId: string,
    withSystemAudio: boolean,
  ): Promise<void> =>
    ipcRenderer.invoke('choose-screen-source', sourceId, withSystemAudio),
  relaunchApp: () => ipcRenderer.send('relaunch-app'),
};

contextBridge.exposeInMainWorld('desktop', desktopApi);

export type DesktopApi = typeof desktopApi;
