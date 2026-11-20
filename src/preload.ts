import { contextBridge, ipcRenderer } from 'electron';

// Expose a wrapped call, never raw ipcRenderer (security checklist #20).
// https://www.electronjs.org/docs/latest/tutorial/ipc
const desktopApi = {
  setMiniMode: (isMini: boolean): Promise<{ width: number; height: number }> =>
    ipcRenderer.invoke('set-mini-mode', isMini),
  openMediaSettings: () => ipcRenderer.send('open-media-settings'),
};

contextBridge.exposeInMainWorld('desktop', desktopApi);

export type DesktopApi = typeof desktopApi;
