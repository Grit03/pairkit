import {
  DEFAULT_SCREEN_SHARE_MODE,
  isScreenShareMode,
  type ScreenShareMode,
} from '../core/mediaQuality';
import { isViewMode, type ViewMode } from './callLayout';

// Choices remembered across calls, one key each. Storage can be unavailable
// (blocked or cleared): then the defaults apply, and a choice still holds
// for the current call.

const readSetting = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeSetting = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered this time; the setting still applies to this call.
  }
};

const CAMERA_DEVICE_KEY = 'sailus:camera-device-id';

export const loadCameraDeviceId = () =>
  readSetting(CAMERA_DEVICE_KEY) ?? undefined;

export const saveCameraDeviceId = (deviceId: string | undefined) => {
  if (deviceId) writeSetting(CAMERA_DEVICE_KEY, deviceId);
};

const ALWAYS_PREVIEW_KEY = 'sailus:always-preview-camera';

// On by default: the preview is the point of the camera button.
export const loadAlwaysPreviewCamera = () =>
  readSetting(ALWAYS_PREVIEW_KEY) !== 'false';

export const saveAlwaysPreviewCamera = (alwaysPreview: boolean) =>
  writeSetting(ALWAYS_PREVIEW_KEY, String(alwaysPreview));

const SCREEN_SHARE_MODE_KEY = 'sailus:screen-share-mode';

export const loadScreenShareMode = (): ScreenShareMode => {
  const saved = readSetting(SCREEN_SHARE_MODE_KEY);
  return isScreenShareMode(saved) ? saved : DEFAULT_SCREEN_SHARE_MODE;
};

export const saveScreenShareMode = (mode: ScreenShareMode) =>
  writeSetting(SCREEN_SHARE_MODE_KEY, mode);

const SHARE_SYSTEM_AUDIO_KEY = 'sailus:share-system-audio';

// Off by default: sound is shared only when the user asks for it once.
export const loadShareSystemAudio = () =>
  readSetting(SHARE_SYSTEM_AUDIO_KEY) === 'true';

export const saveShareSystemAudio = (shareSystemAudio: boolean) =>
  writeSetting(SHARE_SYSTEM_AUDIO_KEY, String(shareSystemAudio));

const MIRROR_SELF_VIEW_KEY = 'sailus:mirror-self-view';

// On by default: seeing yourself like in a mirror feels natural.
export const loadMirrorSelfView = () =>
  readSetting(MIRROR_SELF_VIEW_KEY) !== 'false';

export const saveMirrorSelfView = (mirrored: boolean) =>
  writeSetting(MIRROR_SELF_VIEW_KEY, String(mirrored));

const VIEW_MODE_KEY = 'sailus:view-mode';

// Spotlight by default: the other person fills the screen.
export const loadViewMode = (): ViewMode => {
  const saved = readSetting(VIEW_MODE_KEY);
  return isViewMode(saved) ? saved : 'spotlight';
};

export const saveViewMode = (mode: ViewMode) =>
  writeSetting(VIEW_MODE_KEY, mode);

// How loud each of their sounds plays here, 0 to 1 like
// HTMLMediaElement.volume. Full by default: as they send it.
export type PlaybackSource = 'voice' | 'screenShare';

const PLAYBACK_VOLUME_KEYS: Record<PlaybackSource, string> = {
  voice: 'sailus:voice-volume',
  screenShare: 'sailus:screen-share-volume',
};

export const loadPlaybackVolume = (source: PlaybackSource) => {
  const saved = Number(readSetting(PLAYBACK_VOLUME_KEYS[source]) ?? 1);
  return Number.isFinite(saved) ? Math.min(Math.max(saved, 0), 1) : 1;
};

export const savePlaybackVolume = (source: PlaybackSource, volume: number) =>
  writeSetting(PLAYBACK_VOLUME_KEYS[source], String(volume));

// The chat's width in px, set by dragging its edge. Wide enough for a short
// sentence per line, and never so wide that the video beside it is crowded
// out of a normal window.
export const CHAT_MIN_WIDTH = 260;
export const CHAT_MAX_WIDTH = 480;
const CHAT_DEFAULT_WIDTH = 320;
const CHAT_WIDTH_KEY = 'sailus:chat-width';

export const clampChatWidth = (width: number) =>
  Math.min(Math.max(Math.round(width), CHAT_MIN_WIDTH), CHAT_MAX_WIDTH);

export const loadChatWidth = () => {
  const saved = Number(readSetting(CHAT_WIDTH_KEY) ?? CHAT_DEFAULT_WIDTH);
  return Number.isFinite(saved) ? clampChatWidth(saved) : CHAT_DEFAULT_WIDTH;
};

export const saveChatWidth = (width: number) =>
  writeSetting(CHAT_WIDTH_KEY, String(width));
