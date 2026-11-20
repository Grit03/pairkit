// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
  },
};

export type TrackSource = 'microphone' | 'camera';

type LocalParticipantListeners = {
  onTrackPublished: () => void;
  onTrackMuteChanged: (source: TrackSource, isMuted: boolean) => void;
};

// This user: their camera and microphone (LiveKit's LocalParticipant).
export class LocalParticipant {
  readonly identity = crypto.randomUUID();
  readonly #listeners: LocalParticipantListeners;
  #stream: MediaStream | null = null;

  constructor(listeners: LocalParticipantListeners) {
    this.#listeners = listeners;
  }

  get stream() {
    return this.#stream;
  }

  // Read from the tracks themselves, so there is no second copy to drift.
  get isMicrophoneEnabled() {
    return (
      this.#stream?.getAudioTracks().some((track) => track.enabled) ?? false
    );
  }

  get isCameraEnabled() {
    return (
      this.#stream?.getVideoTracks().some((track) => track.enabled) ?? false
    );
  }

  async publishCameraAndMicrophone() {
    this.#stream = await navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS);
    this.#listeners.onTrackPublished();
  }

  // Disabling a track sends silence/black frames: no renegotiation needed.
  setMicrophoneEnabled(enabled: boolean) {
    this.#setTracksEnabled(
      'microphone',
      this.#stream?.getAudioTracks() ?? [],
      enabled,
    );
  }

  setCameraEnabled(enabled: boolean) {
    this.#setTracksEnabled(
      'camera',
      this.#stream?.getVideoTracks() ?? [],
      enabled,
    );
  }

  // stop() is what releases the device (and its indicator light).
  // https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop
  unpublishTracks() {
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
  }

  #setTracksEnabled(
    source: TrackSource,
    tracks: MediaStreamTrack[],
    enabled: boolean,
  ) {
    for (const track of tracks) track.enabled = enabled;
    this.#listeners.onTrackMuteChanged(source, !enabled);
  }
}
