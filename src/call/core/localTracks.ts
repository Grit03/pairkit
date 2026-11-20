import type { TrackSource } from './LocalParticipant';

// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  frameRate: { ideal: 30 },
};

export type MediaDeviceErrorKind =
  | 'permission-denied'
  | 'device-not-found'
  | 'device-in-use'
  | 'unknown';

// getUserMedia's DOMException names, grouped by what the user can do about it.
// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#exceptions
const ERROR_KINDS: Record<string, MediaDeviceErrorKind> = {
  NotAllowedError: 'permission-denied',
  SecurityError: 'permission-denied',
  NotFoundError: 'device-not-found',
  OverconstrainedError: 'device-not-found',
  NotReadableError: 'device-in-use',
  AbortError: 'device-in-use',
};

export class MediaDeviceError extends Error {
  readonly source: TrackSource;
  readonly kind: MediaDeviceErrorKind;

  constructor(
    source: TrackSource,
    kind: MediaDeviceErrorKind,
    options?: ErrorOptions,
  ) {
    super(`Could not open ${source}: ${kind}`, options);
    this.source = source;
    this.kind = kind;
  }
}

// Opens one device. `deviceId` is a preference (ideal), not a requirement:
// a camera that was unplugged since it was chosen falls back to another one.
export const createLocalTrack = async (
  source: TrackSource,
  deviceId?: string,
) => {
  const constraints: MediaStreamConstraints =
    source === 'camera'
      ? {
          video: {
            ...VIDEO_CONSTRAINTS,
            ...(deviceId ? { deviceId: { ideal: deviceId } } : {}),
          },
        }
      : { audio: AUDIO_CONSTRAINTS };
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return stream.getTracks()[0];
  } catch (error) {
    const kind =
      error instanceof DOMException
        ? (ERROR_KINDS[error.name] ?? 'unknown')
        : 'unknown';
    throw new MediaDeviceError(source, kind, { cause: error });
  }
};

// Labels stay empty until a camera has been opened once.
export const listCameras = async () =>
  (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === 'videoinput',
  );
