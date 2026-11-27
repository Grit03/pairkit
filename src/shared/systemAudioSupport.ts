// Shared by the main process and the preload: both can read the OS and its
// version (the sandboxed preload's process has platform and getSystemVersion).
// https://www.electronjs.org/docs/latest/tutorial/sandbox#preload-scripts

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

// Windows always has 'loopback' (WASAPI). restrictOwnAudio (see
// localTracks.ts) asks the capturer to leave out the sound PairKit itself
// plays, so the other person's voice does not go back to them.
export const canShareSystemAudio = () =>
  process.platform === 'win32' ||
  (process.platform === 'darwin' &&
    isAtLeast(process.getSystemVersion(), MAC_SYSTEM_AUDIO_MIN_VERSION));
