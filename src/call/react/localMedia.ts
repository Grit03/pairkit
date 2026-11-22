import type { DeviceSource } from '../core/LocalParticipant';
import { createLocalTrack, MediaDeviceError } from '../core/localTracks';
import type { ScreenShareMode } from '../core/mediaQuality';

// Checks the OS permission first (macOS asks here, the first time), then
// opens the device. Called when the user turns a device on, never at join.
export const acquireTrack = async (source: DeviceSource, deviceId?: string) => {
  const isAllowed = await window.desktop.requestMediaAccess(source);
  if (!isAllowed) throw new MediaDeviceError(source, 'permission-denied');
  return createLocalTrack(source, deviceId);
};

const SOURCE_NAMES: Record<DeviceSource, string> = {
  camera: '카메라',
  microphone: '마이크',
};

export const isPermissionDenied = (error: unknown) =>
  error instanceof MediaDeviceError && error.kind === 'permission-denied';

// getDisplayMedia fails mostly when macOS screen recording is off, or the
// chosen window closed between picking and capturing.
export const getScreenShareErrorMessage = (error: unknown) =>
  isPermissionDenied(error)
    ? '화면 기록 권한이 꺼져 있어요. 시스템 설정에서 PairKit을 허용해 주세요.'
    : '화면을 공유하지 못했어요. 다시 시도해 주세요.';

// macOS gives no error when system audio recording is off: the sound track
// just arrives already ended. The picture is still shared.
export const SYSTEM_AUDIO_DENIED_MESSAGE =
  '컴퓨터 소리 권한이 꺼져 있어 화면만 공유해요. 시스템 설정에서 PairKit의 시스템 오디오 녹음을 허용해 주세요.';

export const getMediaErrorMessage = (source: DeviceSource, error: unknown) => {
  const name = SOURCE_NAMES[source];
  const kind = error instanceof MediaDeviceError ? error.kind : 'unknown';
  switch (kind) {
    case 'permission-denied':
      return `${name} 권한이 꺼져 있어요. 시스템 설정에서 PairKit을 허용해 주세요.`;
    case 'device-not-found':
      return `연결된 ${name}를 찾지 못했어요.`;
    case 'device-in-use':
      return `다른 앱이 ${name}를 쓰고 있어요. 그 앱을 닫고 다시 시도해 주세요.`;
    default:
      return `${name}를 켜지 못했어요.`;
  }
};

// Per-device camera settings. Storage can be
// unavailable (blocked or cleared): then the defaults apply.
const CAMERA_DEVICE_KEY = 'pairkit:camera-device-id';
const ALWAYS_PREVIEW_KEY = 'pairkit:always-preview-camera';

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

export const loadCameraDeviceId = () =>
  readSetting(CAMERA_DEVICE_KEY) ?? undefined;

export const saveCameraDeviceId = (deviceId: string | undefined) => {
  if (deviceId) writeSetting(CAMERA_DEVICE_KEY, deviceId);
};

// On by default: the preview is the point of the camera button.
export const loadAlwaysPreviewCamera = () =>
  readSetting(ALWAYS_PREVIEW_KEY) !== 'false';

export const saveAlwaysPreviewCamera = (alwaysPreview: boolean) =>
  writeSetting(ALWAYS_PREVIEW_KEY, String(alwaysPreview));

const SCREEN_SHARE_MODE_KEY = 'pairkit:screen-share-mode';

// Text first by default: sharing code and documents is the common case.
export const loadScreenShareMode = (): ScreenShareMode =>
  readSetting(SCREEN_SHARE_MODE_KEY) === 'motion' ? 'motion' : 'text';

export const saveScreenShareMode = (mode: ScreenShareMode) =>
  writeSetting(SCREEN_SHARE_MODE_KEY, mode);

const SHARE_SYSTEM_AUDIO_KEY = 'pairkit:share-system-audio';

// Off by default: sound is shared only when the user asks for it once.
export const loadShareSystemAudio = () =>
  readSetting(SHARE_SYSTEM_AUDIO_KEY) === 'true';

export const saveShareSystemAudio = (shareSystemAudio: boolean) =>
  writeSetting(SHARE_SYSTEM_AUDIO_KEY, String(shareSystemAudio));

const MIRROR_SELF_VIEW_KEY = 'pairkit:mirror-self-view';

// On by default: seeing yourself like in a mirror feels natural.
export const loadMirrorSelfView = () =>
  readSetting(MIRROR_SELF_VIEW_KEY) !== 'false';

export const saveMirrorSelfView = (mirrored: boolean) =>
  writeSetting(MIRROR_SELF_VIEW_KEY, String(mirrored));
