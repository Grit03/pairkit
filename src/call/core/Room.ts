import { Emitter } from './Emitter';
import {
  isScreenShareSource,
  LocalParticipant,
  type TrackSource,
} from './LocalParticipant';
import { logDiagnostic } from './diagnostics';
import { getPreferredVideoCodecs } from './mediaQuality';
import { RemoteParticipant } from './RemoteParticipant';
import {
  createSignaling,
  type Busy,
  type PeerSignal,
  type SignalingChannel,
  type SignalMessage,
} from './signaling';

export type DisconnectReason =
  | 'client-initiated'
  | 'room-full'
  | 'signaling-lost';

// What a Room tells its listeners about. MediaConnectionStateChanged is the
// state of the direct (P2P) media link, apart from signaling.
export const RoomEvent = {
  SignalingOpened: 'signalingOpened',
  Disconnected: 'disconnected',
  ParticipantConnected: 'participantConnected',
  ParticipantDisconnected: 'participantDisconnected',
  TrackSubscribed: 'trackSubscribed',
  LocalTrackPublished: 'localTrackPublished',
  LocalTrackUnpublished: 'localTrackUnpublished',
  LocalTrackUpdated: 'localTrackUpdated',
  TrackMuted: 'trackMuted',
  TrackUnmuted: 'trackUnmuted',
  MediaConnectionStateChanged: 'mediaConnectionStateChanged',
} as const;

export type RoomEventName = (typeof RoomEvent)[keyof typeof RoomEvent];

type RoomEventCallbacks = {
  [RoomEvent.SignalingOpened]: () => void;
  [RoomEvent.Disconnected]: (reason: DisconnectReason) => void;
  [RoomEvent.ParticipantConnected]: (participant: RemoteParticipant) => void;
  [RoomEvent.ParticipantDisconnected]: (participant: RemoteParticipant) => void;
  // Their camera, mic or screen came or went, or was turned on or off: the
  // participant's streams and flags say what is there now.
  [RoomEvent.TrackSubscribed]: (participant: RemoteParticipant) => void;
  [RoomEvent.LocalTrackPublished]: (source: TrackSource) => void;
  [RoomEvent.LocalTrackUnpublished]: (source: TrackSource) => void;
  // Same track, new settings (the screen share quality).
  [RoomEvent.LocalTrackUpdated]: (source: TrackSource) => void;
  [RoomEvent.TrackMuted]: (source: TrackSource) => void;
  [RoomEvent.TrackUnmuted]: (source: TrackSource) => void;
  [RoomEvent.MediaConnectionStateChanged]: (
    state: RTCPeerConnectionState,
    participant: RemoteParticipant,
  ) => void;
};

// A 1:1 call room: finds the other person through signaling and keeps one
// RemoteParticipant connected to them. Single use: create a new Room to rejoin.
export class Room extends Emitter<RoomEventCallbacks> {
  readonly localParticipant = new LocalParticipant({
    onTrackPublished: (source, track) => {
      this.#remoteParticipant?.publishTrack(source, track);
      this.emit(RoomEvent.LocalTrackPublished, source);
    },
    onTrackUnpublished: (source) => {
      this.#remoteParticipant?.unpublishTrack(source);
      this.emit(RoomEvent.LocalTrackUnpublished, source);
    },
    onTrackSettingsChanged: (source) => {
      this.#remoteParticipant?.updateTrackSettings(source);
      this.emit(RoomEvent.LocalTrackUpdated, source);
    },
    onTrackMuteChanged: (source, isMuted) => {
      if (!isScreenShareSource(source))
        this.#remoteParticipant?.sendDeviceState();
      this.emit(
        isMuted ? RoomEvent.TrackMuted : RoomEvent.TrackUnmuted,
        source,
      );
    },
  });
  #remoteParticipant: RemoteParticipant | null = null;
  // Their signaling socket closed while the call went on.
  #isPeerSocketClosed = false;
  #disconnectReason: DisconnectReason | null = null;
  #signaling: SignalingChannel | null = null;
  #name = '';

  // The room code.
  get name() {
    return this.#name;
  }

  get isSignalingOpen() {
    return this.#signaling?.isOpen ?? false;
  }

  get disconnectReason() {
    return this.#disconnectReason;
  }

  get remoteParticipant() {
    return this.#remoteParticipant;
  }

  async connect(roomCode: string) {
    this.#name = roomCode;
    window.addEventListener('beforeunload', this.#leaveOnUnload);
    // Camera and mic are not needed to join: they start off and are published
    // when the user turns them on (see LocalParticipant.publishTrack).
    const videoCodecs = await getPreferredVideoCodecs().catch(
      (error: unknown) => {
        console.error(error);
        return []; // the browser's default codec order
      },
    );
    // Codec order decides what both sides end up encoding with.
    logDiagnostic('room', {
      event: 'joining',
      room: roomCode,
      codecs: [...new Set(videoCodecs.map(({ mimeType }) => mimeType))],
    });
    if (this.#disconnectReason) return;

    // The server tells us who is in the room ('peer-joined'), so there is
    // nothing to announce ourselves.
    this.#signaling = createSignaling(roomCode, this.localParticipant.identity);
    this.#signaling.subscribe({
      onOpen: () => this.emit(RoomEvent.SignalingOpened),
      onMessage: (message) => this.#handleSignal(message, videoCodecs),
      onClose: (reason) => {
        if (reason === 'room-full') return this.#disconnect('room-full');
        // Reconnecting gave up. Until the media connection first comes up,
        // negotiation needs signaling, so the call can never start. After
        // that it goes on over the media connection.
        if (!this.#remoteParticipant?.hasConnected)
          this.#disconnect('signaling-lost');
      },
    });
  }

  disconnect() {
    this.#disconnect('client-initiated');
  }

  // Closing the window, quitting or reloading leaves the call like the end
  // button does, so they get 'bye' instead of waiting for the connection to
  // time out. 'beforeunload', not 'pagehide': when a window closes,
  // 'bye' sent from 'pagehide' never reaches them.
  #leaveOnUnload = () => this.disconnect();

  #disconnect(reason: DisconnectReason) {
    if (this.#disconnectReason === 'client-initiated') return;
    this.#disconnectReason = reason;
    window.removeEventListener('beforeunload', this.#leaveOnUnload);
    logDiagnostic('room', { event: 'left', reason });
    // 'bye' goes over the data channel before signaling closes.
    this.#removeRemoteParticipant();
    this.#signaling?.close();
    this.#signaling = null;
    this.localParticipant.unpublishTracks();
    this.emit(RoomEvent.Disconnected, reason);
  }

  #handleSignal(message: SignalMessage, videoCodecs: RTCRtpCodec[]) {
    const { senderId, ...payload } = message;
    if (senderId === this.localParticipant.identity) return;

    if (payload.type === 'peer-joined')
      return this.#handlePeerJoined(senderId, videoCodecs);

    const participant = this.#remoteParticipant;
    if (participant?.identity !== senderId) return;
    if (payload.type === 'peer-socket-closed')
      return this.#handlePeerSocketClosed(participant);
    if (payload.type === 'busy') return this.#disconnect('room-full');
    participant.handleMessage(payload);
  }

  // Before the media connection first comes up, signaling is all there is
  // between us, so their socket closing ends it. After that only 'bye' or a
  // failed connection does: their socket can close while the call goes on.
  // A failed one cannot be restarted without their socket either.
  #handlePeerSocketClosed(participant: RemoteParticipant) {
    const isDown =
      participant.connectionState === 'failed' || participant.isRestarting;
    if (!participant.hasConnected || isDown)
      return this.#removeRemoteParticipant();
    this.#isPeerSocketClosed = true;
  }

  #handlePeerJoined(identity: string, videoCodecs: RTCRtpCodec[]) {
    // Their socket (or ours) reconnected: from now on their socket closing is
    // news again. A call that came up goes on. One that never did starts
    // over, as it does on their side: negotiation sent while a socket was
    // down is lost. So does one that failed while they were away.
    const participant = this.#remoteParticipant;
    if (identity === participant?.identity) {
      this.#isPeerSocketClosed = false;
      const canGoOn =
        participant.hasConnected && participant.connectionState !== 'failed';
      if (canGoOn) return;
    }
    // 1:1 only. The server lets someone new in once the other person's socket
    // closes, but our call with them may still be up: then the newcomer is
    // turned away. Otherwise they replace whoever we were trying to reach.
    if (this.#remoteParticipant?.connectionState === 'connected')
      return this.#send({ type: 'busy' });
    this.#removeRemoteParticipant();
    this.#addRemoteParticipant(identity, videoCodecs);
  }

  #addRemoteParticipant(identity: string, videoCodecs: RTCRtpCodec[]) {
    // Any deterministic tie-break works: both sides compute opposite results.
    const isPolite = this.localParticipant.identity > identity;
    const participant: RemoteParticipant = new RemoteParticipant({
      identity,
      localParticipant: this.localParticipant,
      videoCodecs,
      isPolite,
      sendSignal: (payload) => this.#send(payload),
      onTracksChanged: () => this.emit(RoomEvent.TrackSubscribed, participant),
      onLeft: () => this.#removeRemoteParticipant(),
      onConnectionStateChanged: (state) => {
        this.emit(RoomEvent.MediaConnectionStateChanged, state, participant);
        // Gone from both signaling and the connection: nothing brings the
        // call back, so wait for someone new instead.
        if (state === 'failed' && this.#isPeerSocketClosed)
          this.#removeRemoteParticipant();
      },
    });
    this.#remoteParticipant = participant;
    this.#isPeerSocketClosed = false;
    logDiagnostic('room', { event: 'peer joined', polite: isPolite });
    this.emit(RoomEvent.ParticipantConnected, participant);
  }

  #removeRemoteParticipant() {
    const participant = this.#remoteParticipant;
    if (!participant) return;
    logDiagnostic('room', { event: 'peer left' });
    participant.close();
    this.#remoteParticipant = null;
    this.emit(RoomEvent.ParticipantDisconnected, participant);
  }

  #send(payload: PeerSignal | Busy) {
    this.#signaling?.send({
      ...payload,
      senderId: this.localParticipant.identity,
    });
  }
}
