import type { PublishedTrack, TrackSource } from './LocalParticipant';
import { logDiagnostic, shortId } from './diagnostics';
import { PeerConnection, type VideoSource } from './PeerConnection';
import type { SignalPayload } from './signaling';

type RemoteParticipantOptions = {
  identity: string;
  localTracks: PublishedTrack[];
  isLocalScreenSharing: boolean;
  videoCodecs: RTCRtpCodec[];
  isPolite: boolean;
  sendSignal: (payload: SignalPayload) => void;
  onTracksChanged: () => void;
  onConnectionStateChanged: (state: RTCPeerConnectionState) => void;
};

type ReceivedTrack = { track: MediaStreamTrack; streamId: string };

type DeviceState = Omit<
  Extract<SignalPayload, { type: 'device-state' }>,
  'type'
>;

// The other person in the 1:1 call and the media connection to them.
export class RemoteParticipant {
  readonly identity: string;
  readonly #connection: PeerConnection;
  readonly #sendSignal: (payload: SignalPayload) => void;
  readonly #onTracksChanged: () => void;
  #receivedTracks: ReceivedTrack[] = [];
  // Learned from their 'screen-share' message; kept after they stop, so the
  // idle screen line is never mistaken for a camera.
  #screenStreamId: string | null = null;
  #isScreenSharing = false;
  #isLocalScreenSharing: boolean;
  // null until their first 'device-state' message.
  #deviceState: DeviceState | null = null;
  #stream: MediaStream | null = null;
  #screenShareStream: MediaStream | null = null;
  #connectionState: RTCPeerConnectionState = 'new';
  readonly #displayedVideoHeights = new Map<VideoSource, number | null>();

  constructor({
    identity,
    localTracks,
    isLocalScreenSharing,
    videoCodecs,
    isPolite,
    sendSignal,
    onTracksChanged,
    onConnectionStateChanged,
  }: RemoteParticipantOptions) {
    this.identity = identity;
    this.#sendSignal = sendSignal;
    this.#onTracksChanged = onTracksChanged;
    this.#isLocalScreenSharing = isLocalScreenSharing;
    this.#connection = new PeerConnection({
      localTracks,
      videoCodecs,
      isPolite,
      sendSignal,
      onRemoteTrack: (track, streamId) => {
        logDiagnostic('remote track', {
          kind: track.kind,
          track: shortId(track.id),
          stream: shortId(streamId),
        });
        this.#receivedTracks = [
          ...this.#receivedTracks.filter((current) => current.track !== track),
          { track, streamId },
        ];
        this.#updateStreams();
      },
      labelRemoteTrack: (trackId) => this.#labelTrack(trackId),
      onStateChange: (state) => {
        this.#connectionState = state;
        // A fresh connection has not heard our size requests yet.
        if (state === 'connected') {
          for (const source of this.#displayedVideoHeights.keys())
            this.#sendDisplayedVideoHeight(source);
        }
        onConnectionStateChanged(state);
      },
    });
    // Before the offer (sent after onnegotiationneeded, a task later) on the
    // same ordered channel, so they know which incoming track is the screen.
    if (isLocalScreenSharing) this.#sendScreenShareState();
  }

  // Their camera and microphone.
  get stream() {
    return this.#stream;
  }

  // Their shared screen (and its sound, if they share it), or null when they
  // are not sharing.
  get screenShareStream() {
    return this.#screenShareStream;
  }

  // Until they tell us, a camera that sends video counts as on.
  get isCameraEnabled() {
    return (
      this.#deviceState?.isCameraEnabled ??
      (this.#stream?.getVideoTracks().length ?? 0) > 0
    );
  }

  get isMicrophoneEnabled() {
    return (
      this.#deviceState?.isMicrophoneEnabled ??
      (this.#stream?.getAudioTracks().length ?? 0) > 0
    );
  }

  get connectionState() {
    return this.#connectionState;
  }

  // Adaptive stream: tell them how tall we actually show
  // each of their videos so they never send more pixels than we can display.
  setDisplayedVideoHeight(source: VideoSource, height: number | null) {
    if (this.#displayedVideoHeights.get(source) === height) return;
    this.#displayedVideoHeights.set(source, height);
    this.#sendDisplayedVideoHeight(source);
  }

  // A camera, mic or screen we turned on mid-call.
  publishTrack(source: TrackSource, track: MediaStreamTrack) {
    this.#connection.setLocalTrack(source, track);
    if (source !== 'screen_share') return;
    this.#isLocalScreenSharing = true;
    this.#sendScreenShareState();
  }

  // Same track, new settings: only the sending limits follow.
  updateTrackSettings(source: TrackSource) {
    this.#connection.refreshSenderLimits(source);
  }

  unpublishTrack(source: TrackSource) {
    this.#connection.removeLocalTrack(source);
    if (source !== 'screen_share') return;
    this.#isLocalScreenSharing = false;
    this.#sendScreenShareState();
  }

  handleSignal(payload: SignalPayload) {
    if (payload.type !== 'description' && payload.type !== 'candidate')
      logDiagnostic('signal received', payload);
    switch (payload.type) {
      case 'description':
      case 'candidate':
        return void this.#connection.receiveSignal(payload);
      case 'video-request':
        return this.#connection.limitOutgoingVideo(
          payload.source ?? 'camera',
          payload.maxHeight,
        );
      case 'screen-share':
        this.#screenStreamId = payload.streamId;
        this.#isScreenSharing = payload.isSharing;
        return this.#updateStreams();
      case 'device-state':
        this.#deviceState = {
          isCameraEnabled: payload.isCameraEnabled,
          isMicrophoneEnabled: payload.isMicrophoneEnabled,
        };
        return this.#onTracksChanged();
    }
  }

  close() {
    this.#connection.close();
  }

  // Rebuilt only when the set of tracks changes, so React re-attaches a
  // <video> only when there is something new to show.
  #updateStreams() {
    const { deviceTracks, screenTrack, screenAudioTracks } = sortReceivedTracks(
      this.#receivedTracks,
      this.#isScreenSharing ? this.#screenStreamId : null,
      this.#screenStreamId,
    );
    const screenTracks = screenTrack ? [screenTrack, ...screenAudioTracks] : [];
    const isDeviceChanged = !hasSameTracks(this.#stream, deviceTracks);
    const isScreenChanged = !hasSameTracks(
      this.#screenShareStream,
      screenTracks,
    );
    if (isDeviceChanged) this.#stream = toStream(deviceTracks);
    if (isScreenChanged) this.#screenShareStream = toStream(screenTracks);
    if (isDeviceChanged || isScreenChanged) {
      // How their tracks were sorted: a camera taken for the screen (or the
      // other way round) shows up here.
      logDiagnostic('remote shown', {
        camera: deviceTracks.map(describeTrack),
        screen: screenTracks.map(describeTrack),
        screenStream: this.#screenStreamId && shortId(this.#screenStreamId),
      });
      this.#onTracksChanged();
    }
  }

  #labelTrack(trackId: string) {
    const isIn = (stream: MediaStream | null) =>
      stream?.getTracks().some((track) => track.id === trackId);
    if (isIn(this.#stream)) return 'camera/mic';
    if (isIn(this.#screenShareStream)) return 'screen';
    return 'not shown';
  }

  #sendScreenShareState() {
    this.#sendSignal({
      type: 'screen-share',
      streamId: this.#connection.screenStreamId,
      isSharing: this.#isLocalScreenSharing,
    });
  }

  #sendDisplayedVideoHeight(source: VideoSource) {
    if (this.#connectionState !== 'connected') return;
    this.#sendSignal({
      type: 'video-request',
      maxHeight: this.#displayedVideoHeights.get(source) ?? null,
      source,
    });
  }
}

const hasSameTracks = (
  stream: MediaStream | null,
  tracks: MediaStreamTrack[],
) => {
  const current = stream?.getTracks() ?? [];
  return (
    current.length === tracks.length &&
    current.every((track) => tracks.includes(track))
  );
};

const describeTrack = ({ kind, id }: MediaStreamTrack) =>
  `${kind} ${shortId(id)}`;

const toStream = (tracks: MediaStreamTrack[]) =>
  tracks.length ? new MediaStream(tracks) : null;

// Splits what we received into their camera + mic and their shared screen.
// `knownScreenStreamId` marks screen tracks even while sharing is paused, so
// an idle screen line is never shown as the camera.
const sortReceivedTracks = (
  received: ReceivedTrack[],
  sharingStreamId: string | null,
  knownScreenStreamId: string | null,
) => {
  const deviceTracks = received.filter(
    ({ streamId }) => streamId !== knownScreenStreamId,
  );
  // A paused screen line is neither the camera nor the shared screen.
  const screenTracks = received.filter(
    ({ streamId }) =>
      streamId === knownScreenStreamId && streamId === sharingStreamId,
  );
  // Camera and mic may arrive at different times (each is turned on
  // separately): the latest track of each kind wins.
  const latestByKind = new Map(
    deviceTracks.map(({ track }) => [track.kind, track]),
  );
  const screenVideo = screenTracks.findLast(
    ({ track }) => track.kind === 'video',
  );
  const screenAudio = screenTracks.findLast(
    ({ track }) => track.kind === 'audio',
  );
  return {
    deviceTracks: [...latestByKind.values()],
    screenTrack: screenVideo?.track,
    // An idle sound line (they share without sound) only carries silence,
    // so it is harmless to play along with the picture.
    screenAudioTracks: screenAudio ? [screenAudio.track] : [],
  };
};
