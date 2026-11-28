import type { DeviceSource } from '../core/LocalParticipant';
import { createLocalTrack, MediaDeviceError } from '../core/localTracks';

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
