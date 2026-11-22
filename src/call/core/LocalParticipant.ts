import { applyScreenShareMode, type ScreenShareTracks } from './localTracks';
import { getScreenShareMode, type ScreenShareMode } from './mediaQuality';

// Where a track comes from.
export type TrackSource =
  | 'microphone'
  | 'camera'
  | 'screen_share'
  | 'screen_share_audio';
// The sources that are a physical device the user turns on and off.
export type DeviceSource = 'microphone' | 'camera';
// What a screen share is made of: the picture and, optionally, the sound.
export type ScreenShareSource = Exclude<TrackSource, DeviceSource>;

export const isScreenShareSource = (
  source: TrackSource,
): source is ScreenShareSource =>
  source === 'screen_share' || source === 'screen_share_audio';

export type PublishedTrack = { source: TrackSource; track: MediaStreamTrack };

type LocalParticipantListeners = {
  onTrackPublished: (source: TrackSource, track: MediaStreamTrack) => void;
  onTrackUnpublished: (source: TrackSource) => void;
  onTrackMuteChanged: (source: TrackSource, isMuted: boolean) => void;
};

// This user: their camera, microphone and shared screen. All start off: a device or a screen capture is opened
// only when the user turns it on.
export class LocalParticipant {
  readonly identity = crypto.randomUUID();
  readonly #listeners: LocalParticipantListeners;
  readonly #tracks = new Map<TrackSource, MediaStreamTrack>();
  #stream: MediaStream | null = null;
  #screenShareStream: MediaStream | null = null;
  #isClosed = false;

  constructor(listeners: LocalParticipantListeners) {
    this.#listeners = listeners;
  }

  // Camera and mic only, for the self view. A new MediaStream whenever a
  // track is added, so React sees the change.
  get stream() {
    return this.#stream;
  }

  // Kept apart from `stream`: the self view never shows the shared screen.
  get screenShareStream() {
    return this.#screenShareStream;
  }

  get tracks(): PublishedTrack[] {
    return [...this.#tracks].map(([source, track]) => ({ source, track }));
  }

  // Read from the tracks themselves, so there is no second copy to drift.
  get isMicrophoneEnabled() {
    return this.#tracks.get('microphone')?.enabled ?? false;
  }

  get isCameraEnabled() {
    return this.#tracks.get('camera')?.enabled ?? false;
  }

  get isScreenShareEnabled() {
    return this.#tracks.has('screen_share');
  }

  get isScreenShareAudioEnabled() {
    return this.#tracks.has('screen_share_audio');
  }

  // null while not sharing.
  get screenShareMode(): ScreenShareMode | null {
    const track = this.#tracks.get('screen_share');
    return track ? getScreenShareMode(track) : null;
  }

  // Changes the quality of the screen being shared, in place. Announced like
  // a new publish so the sender limits follow the new mode (same track, so
  // replaceTrack is a no-op and nothing is renegotiated).
  async setScreenShareMode(mode: ScreenShareMode) {
    const track = this.#tracks.get('screen_share');
    if (!track) return;
    await applyScreenShareMode(track, mode);
    if (this.#tracks.get('screen_share') !== track) return;
    this.#listeners.onTrackPublished('screen_share', track);
  }

  // Takes ownership of `track`: stops the track it replaces (e.g. another
  // camera), or the track itself when the room was already left.
  publishTrack(source: TrackSource, track: MediaStreamTrack) {
    if (this.#isClosed) return void track.stop();
    const previous = this.#tracks.get(source);
    if (previous !== track) previous?.stop();
    track.enabled = true;
    this.#tracks.set(source, track);
    if (isScreenShareSource(source)) {
      // The OS "Stop sharing" control, or the shared window closing, ends the
      // capture without going through our button.
      // https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/ended_event
      track.addEventListener(
        'ended',
        () => this.unpublishTrack(source, track),
        {
          once: true,
        },
      );
    }
    this.#updateStreams();
    this.#listeners.onTrackPublished(source, track);
    this.#listeners.onTrackMuteChanged(source, false);
  }

  // The picture and its sound go up together and, through unpublishTrack,
  // come down together.
  // macOS without the System Audio Recording permission hands out a sound
  // track that is already ended, with no error: it is stopped, not sent.
  // Returns whether the sound is being shared.
  // https://www.electronjs.org/docs/latest/api/desktop-capturer#macos-versions-142-or-higher
  publishScreenShare({ video, audio }: ScreenShareTracks) {
    this.publishTrack('screen_share', video);
    if (audio?.readyState !== 'live') {
      audio?.stop();
      return false;
    }
    this.publishTrack('screen_share_audio', audio);
    return true;
  }

  // Stops the capture (releasing the screen recording indicator) and tells
  // the other side. `expected` guards against a late 'ended' of an old track.
  unpublishTrack(source: TrackSource, expected?: MediaStreamTrack) {
    const track = this.#tracks.get(source);
    if (!track || (expected && track !== expected)) return;
    track.stop();
    this.#tracks.delete(source);
    this.#updateStreams();
    this.#listeners.onTrackUnpublished(source);
    // The sound belongs to the shared screen: it never outlives the picture.
    if (source === 'screen_share') this.unpublishTrack('screen_share_audio');
  }

  // Disabling a track sends silence/black frames: no renegotiation needed.
  // Returns false when nothing is published yet (publishTrack first).
  setTrackEnabled(source: DeviceSource, enabled: boolean) {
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

  #updateStreams() {
    const deviceTracks = this.tracks
      .filter(({ source }) => !isScreenShareSource(source))
      .map(({ track }) => track);
    this.#stream = deviceTracks.length ? new MediaStream(deviceTracks) : null;
    const screenTrack = this.#tracks.get('screen_share');
    this.#screenShareStream = screenTrack
      ? new MediaStream([screenTrack])
      : null;
  }
}
