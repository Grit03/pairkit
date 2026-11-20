import { contextBridge, ipcRenderer } from 'electron';
import type { TrackSource } from './call/core/LocalParticipant';

// Expose a wrapped call, never raw ipcRenderer (security checklist #20).
// https://www.electronjs.org/docs/latest/tutorial/ipc
const desktopApi = {
  setMiniMode: (isMini: boolean): Promise<void> =>
    ipcRenderer.invoke('set-mini-mode', isMini),
  // Resolves false when the OS has camera/mic access turned off for the app.
  requestMediaAccess: (source: TrackSource): Promise<boolean> =>
    ipcRenderer.invoke('request-media-access', source),
  openMediaSettings: (source: TrackSource) =>
    ipcRenderer.send('open-media-settings', source),
};

contextBridge.exposeInMainWorld('desktop', desktopApi);

export type DesktopApi = typeof desktopApi;
