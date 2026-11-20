export type TrackSource = 'microphone' | 'camera';

type LocalParticipantListeners = {
  onTrackPublished: (track: MediaStreamTrack) => void;
  onTrackMuteChanged: (source: TrackSource, isMuted: boolean) => void;
};

// This user: their camera and microphone (LiveKit's LocalParticipant).
// Both start off: a device is opened only when the user turns it on.
export class LocalParticipant {
  readonly identity = crypto.randomUUID();
  readonly #listeners: LocalParticipantListeners;
  readonly #tracks = new Map<TrackSource, MediaStreamTrack>();
  #stream: MediaStream | null = null;
  #isClosed = false;

  constructor(listeners: LocalParticipantListeners) {
    this.#listeners = listeners;
  }

  // A new MediaStream whenever a track is added, so React sees the change.
  get stream() {
    return this.#stream;
  }

  get tracks() {
    return [...this.#tracks.values()];
  }

  // Read from the tracks themselves, so there is no second copy to drift.
  get isMicrophoneEnabled() {
    return this.#tracks.get('microphone')?.enabled ?? false;
  }

  get isCameraEnabled() {
    return this.#tracks.get('camera')?.enabled ?? false;
  }

  // Takes ownership of `track`: stops the track it replaces (e.g. another
  // camera), or the track itself when the room was already left.
  publishTrack(source: TrackSource, track: MediaStreamTrack) {
    if (this.#isClosed) return void track.stop();
    const previous = this.#tracks.get(source);
    if (previous !== track) previous?.stop();
    track.enabled = true;
    this.#tracks.set(source, track);
    this.#stream = new MediaStream(this.tracks);
    this.#listeners.onTrackPublished(track);
    this.#listeners.onTrackMuteChanged(source, false);
  }

  // Disabling a track sends silence/black frames: no renegotiation needed.
  // Returns false when nothing is published yet (publishTrack first).
  setTrackEnabled(source: TrackSource, enabled: boolean) {
    const track = this.#tracks.get(source);
    if (!track) return false;
    track.enabled = enabled;
    this.#listeners.onTrackMuteChanged(source, !enabled);
    return true;
  }

  // stop() is what releases the device (and its indicator light).
  // https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop
  unpublishTracks() {
    this.#isClosed = true;
    for (const track of this.#tracks.values()) track.stop();
  }
}
