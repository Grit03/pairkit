import type { LocalParticipant, TrackSource } from './LocalParticipant';
import { logDiagnostic, shortId } from './diagnostics';
import { PeerConnection, type VideoSource } from './PeerConnection';
import type { Reaction } from './chat';
import {
  readPeerMessage,
  type DeviceState,
  type PeerMessage,
  type PeerSignal,
} from './signaling';

type RemoteParticipantOptions = {
  identity: string;
  localParticipant: LocalParticipant;
  videoCodecs: RTCRtpCodec[];
  isPolite: boolean;
  // Over signaling, for negotiation while the data channel is not open.
  sendSignal: (signal: PeerSignal) => void;
  onTracksChanged: () => void;
  onChatReceived: (id: string | undefined, text: string) => void;
  onReactionReceived: (messageId: string, reactions: Reaction[]) => void;
  // They said 'bye': the call is over on their side.
  onLeft: () => void;
  onConnectionStateChanged: (state: RTCPeerConnectionState) => void;
};

type ReceivedTrack = { track: MediaStreamTrack; streamId: string };

// How long we wait for them to close after our 'bye' before closing anyway.
const BYE_TIMEOUT_MS = 500;

// The other person in the 1:1 call and the media connection to them.
export class RemoteParticipant {
  readonly identity: string;
  readonly #connection: PeerConnection;
  readonly #sendSignal: (signal: PeerSignal) => void;
  readonly #onTracksChanged: () => void;
  readonly #onChatReceived: (id: string | undefined, text: string) => void;
  readonly #onReactionReceived: (
    messageId: string,
    reactions: Reaction[],
  ) => void;
  readonly #onLeft: () => void;
  #receivedTracks: ReceivedTrack[] = [];
  readonly #local: LocalParticipant;
  // null until their first 'device-state' message. Its screenStreamId is
  // kept after they stop sharing, so the idle screen line is never mistaken
  // for a camera.
  #deviceState: DeviceState | null = null;
  #stream: MediaStream | null = null;
  #screenShareStream: MediaStream | null = null;
  #connectionState: RTCPeerConnectionState = 'new';
  // Distinguishes a dropped call from its first negotiation.
  #hasConnected = false;
  // They said 'bye': nothing to tell them or wait for when we close.
  #hasLeft = false;
  readonly #displayedVideoHeights = new Map<VideoSource, number | null>();

  constructor({
    identity,
    localParticipant,
    videoCodecs,
    isPolite,
    sendSignal,
    onTracksChanged,
    onChatReceived,
    onReactionReceived,
    onLeft,
    onConnectionStateChanged,
  }: RemoteParticipantOptions) {
    this.identity = identity;
    this.#sendSignal = sendSignal;
    this.#onTracksChanged = onTracksChanged;
    this.#onChatReceived = onChatReceived;
    this.#onReactionReceived = onReactionReceived;
    this.#onLeft = onLeft;
    this.#local = localParticipant;
    this.#connection = new PeerConnection({
      localTracks: localParticipant.tracks,
      videoCodecs,
      isPolite,
      sendSignal: (signal) => this.#send(signal),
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
        const wasDown = this.#connectionState !== 'connected';
        this.#connectionState = state;
        if (state === 'connected') {
          // Back after a drop: what we sent meanwhile may or may not have
          // arrived, so the call state goes again (it only overwrites).
          if (this.#hasConnected && wasDown) this.#sendCallState();
          this.#hasConnected = true;
        }
        onConnectionStateChanged(state);
      },
    });
    const channel = this.#connection.dataChannel;
    // Call state goes only over the channel: what they missed before it
    // opened is sent in one go.
    channel.onopen = () => {
      logDiagnostic('data channel', { event: 'opened' });
      this.#sendCallState();
    };
    channel.onclose = () => logDiagnostic('data channel', { event: 'closed' });
    channel.onerror = ({ error }) =>
      logDiagnostic('data channel', {
        event: 'error',
        detail: error.errorDetail,
      });
    channel.onmessage = ({ data }) => {
      const message = readPeerMessage(data);
      if (message) this.#handleMessage(message);
    };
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

  get isCameraEnabled() {
    return this.#deviceState?.isCameraEnabled ?? false;
  }

  get isMicrophoneEnabled() {
    return this.#deviceState?.isMicrophoneEnabled ?? false;
  }

  get connectionState() {
    return this.#connectionState;
  }

  get hasConnected() {
    return this.#hasConnected;
  }

  // Their first 'device-state' arrived: what we show for them is right.
  get hasDeviceState() {
    return this.#deviceState !== null;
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
    // Before the renegotiation on the same ordered channel, so they know
    // which incoming track is the screen.
    if (source === 'screen_share') this.sendDeviceState();
  }

  // Same track, new settings: only the sending limits follow.
  updateTrackSettings(source: TrackSource) {
    this.#connection.refreshSenderLimits(source);
  }

  // The line stays, so turning it on again needs no renegotiation. The
  // other side learns it stopped through 'device-state'.
  unpublishTrack(source: TrackSource) {
    this.#connection.removeLocalTrack(source);
    if (source === 'screen_share' || source === 'camera')
      this.sendDeviceState();
  }

  restartIce() {
    this.#connection.restartIce();
  }

  // False when the data channel is not open yet (or any more), so the
  // caller keeps the text instead of losing it. While the connection is
  // briefly down the channel stays open and delivers once it is back.
  sendChat(id: string, text: string) {
    if (this.#connection.dataChannel.readyState !== 'open') return false;
    this.#send({ type: 'chat', id, text });
    return true;
  }

  // False when the data channel is not open, as for sendChat.
  sendReactions(messageId: string, reactions: readonly Reaction[]) {
    if (this.#connection.dataChannel.readyState !== 'open') return false;
    this.#send({ type: 'reaction', messageId, reactions: [...reactions] });
    return true;
  }

  // Reply on the socket the offer arrived on. The peer may have lost P2P
  // before our browser notices it.
  receiveSignal(signal: PeerSignal) {
    void this.#connection.receiveSignal(signal, this.#sendSignal);
  }

  #handleMessage(payload: PeerMessage) {
    // What they wrote stays out of the log.
    if (payload.type === 'chat')
      logDiagnostic('peer message received', { type: 'chat' });
    else if (payload.type !== 'description' && payload.type !== 'candidate')
      logDiagnostic('peer message received', payload);
    switch (payload.type) {
      case 'description':
      case 'candidate':
        return void this.#connection.receiveSignal(payload);
      case 'video-request':
        return this.#connection.limitOutgoingVideo(
          payload.source,
          payload.maxHeight,
        );
      case 'device-state':
        this.#deviceState = {
          isCameraEnabled: payload.isCameraEnabled,
          isMicrophoneEnabled: payload.isMicrophoneEnabled,
          screenStreamId: payload.screenStreamId,
          isScreenSharing: payload.isScreenSharing,
        };
        // The screen may have started or stopped; the camera and mic flags
        // change what is shown even when no track moved.
        this.#updateStreams();
        return this.#onTracksChanged();
      case 'chat':
        return this.#onChatReceived(payload.id, payload.text);
      case 'reaction':
        return this.#onReactionReceived(payload.messageId, payload.reactions);
      case 'bye':
        this.#hasLeft = true;
        return this.#onLeft();
    }
  }

  // Says 'bye' first when the channel is open, so they leave the call at
  // once instead of waiting to notice the connection is gone.
  close() {
    const channel = this.#connection.dataChannel;
    channel.onopen = null;
    channel.onmessage = null;
    if (this.#hasLeft || channel.readyState !== 'open')
      return this.#connection.close();
    this.#send({ type: 'bye' });
    // Closing the connection right away can drop 'bye' while it is still
    // queued. They close theirs once it arrives, which closes our channel.
    const closeConnection = () => this.#connection.close();
    channel.onclose = closeConnection;
    setTimeout(closeConnection, BYE_TIMEOUT_MS);
  }

  // Whether our camera, mic and screen share are on.
  sendDeviceState() {
    this.#send({
      type: 'device-state',
      isCameraEnabled: this.#local.isCameraEnabled,
      isMicrophoneEnabled: this.#local.isMicrophoneEnabled,
      screenStreamId: this.#connection.screenStreamId,
      isScreenSharing: this.#local.isScreenShareEnabled,
    });
  }

  #sendCallState() {
    this.sendDeviceState();
    for (const source of this.#displayedVideoHeights.keys())
      this.#sendDisplayedVideoHeight(source);
  }

  // Negotiation goes over signaling unless the connection is up: a channel
  // on a dropped connection still reads 'open' for a while, but nothing it
  // sends arrives. The rest waits for #sendCallState.
  #send(message: PeerMessage) {
    const channel = this.#connection.dataChannel;
    const isNegotiation =
      message.type === 'description' || message.type === 'candidate';
    const canUseChannel =
      channel.readyState === 'open' &&
      (!isNegotiation || this.#connection.isConnected);
    if (canUseChannel) {
      channel.send(JSON.stringify(message));
      if (message.type === 'description')
        logDiagnostic('data channel', { sent: message.description.type });
      return;
    }
    if (isNegotiation) this.#sendSignal(message);
  }

  // Rebuilt only when the set of tracks changes, so React re-attaches a
  // <video> only when there is something new to show.
  // Nothing is sorted before their first 'device-state': until then a screen
  // they already share cannot be told from their camera.
  #updateStreams() {
    if (!this.#deviceState) return;
    const { screenStreamId, isScreenSharing } = this.#deviceState;
    const { deviceTracks, screenTrack, screenAudioTracks } = sortReceivedTracks(
      this.#receivedTracks,
      isScreenSharing ? screenStreamId : null,
      screenStreamId,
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
        screenStream: shortId(screenStreamId),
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

  #sendDisplayedVideoHeight(source: VideoSource) {
    this.#send({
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
  knownScreenStreamId: string,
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
