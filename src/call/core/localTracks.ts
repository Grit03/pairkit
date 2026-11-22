import type { DeviceSource, TrackSource } from './LocalParticipant';
import { SCREEN_SHARE_PRESETS, type ScreenShareMode } from './mediaQuality';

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
  source: DeviceSource,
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
    throw toMediaDeviceError(source, error);
  }
};

const toMediaDeviceError = (source: TrackSource, error: unknown) => {
  const kind =
    error instanceof DOMException
      ? (ERROR_KINDS[error.name] ?? 'unknown')
      : 'unknown';
  return new MediaDeviceError(source, kind, { cause: error });
};

// The computer's sound as it is (music, video), so none of the voice
// processing meant for a microphone. restrictOwnAudio (Screen Capture spec)
// leaves out audio this app itself plays, i.e. the other person's voice,
// which would otherwise go back to them as an echo. Not in TypeScript's DOM
// types yet; Chromium lists it in getSupportedConstraints().
// https://w3c.github.io/mediacapture-screen-share/#dom-mediatrackconstraintset-restrictownaudio
const SYSTEM_AUDIO_CONSTRAINTS: MediaTrackConstraints & {
  restrictOwnAudio: boolean;
} = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  restrictOwnAudio: true,
};

// Caps the capture itself to the mode's size and frame rate.
const getScreenShareConstraints = (mode: ScreenShareMode) => {
  const preset = SCREEN_SHARE_PRESETS[mode];
  return {
    width: { max: preset.maxWidth },
    height: { max: preset.maxHeight },
    frameRate: { max: preset.maxFramerate },
  };
};

export type ScreenShareTracks = {
  video: MediaStreamTrack;
  // null when sound was not asked for or the OS gave none.
  audio: MediaStreamTrack | null;
};

// Captures the screen or window the main process was told to hand out
// (see setDisplayMediaRequestHandler in main.ts), plus the computer's sound
// when `withSystemAudio` is set and the main process agreed to it.
// The max constraints make the capturer itself scale down a 4K/5K display,
// before any frame reaches the encoder: less memory and CPU at every step.
// The OS only delivers a new frame when something on screen changed, so a
// still document costs almost nothing.
// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia
export const createScreenShareTracks = async (
  mode: ScreenShareMode,
  withSystemAudio: boolean,
): Promise<ScreenShareTracks> => {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: getScreenShareConstraints(mode),
      audio: withSystemAudio ? SYSTEM_AUDIO_CONSTRAINTS : false,
    });
    const [video] = stream.getVideoTracks();
    const [audio = null] = stream.getAudioTracks();
    // Tells the encoder what it is looking at: 'text' turns on its screen
    // content tuning and keeps resolution over frame rate.
    // https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/contentHint
    video.contentHint = SCREEN_SHARE_PRESETS[mode].contentHint;
    return { video, audio };
  } catch (error) {
    throw toMediaDeviceError('screen_share', error);
  }
};

// Switches a running capture to another mode without picking the source
// again: same constraints and content hint as a fresh capture in that mode.
// https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/applyConstraints
export const applyScreenShareMode = async (
  track: MediaStreamTrack,
  mode: ScreenShareMode,
) => {
  await track.applyConstraints(getScreenShareConstraints(mode));
  track.contentHint = SCREEN_SHARE_PRESETS[mode].contentHint;
};

// Labels stay empty until a camera has been opened once.
export const listCameras = async () =>
  (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === 'videoinput',
  );
