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
  type SignalingChannel,
  type SignalMessage,
  type SignalPayload,
} from './signaling';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected';

export type DisconnectReason =
  | 'client-initiated'
  | 'room-full'
  | 'signaling-lost';

// What a Room tells its listeners about. MediaConnectionStateChanged is the
// state of the direct (P2P) media link, apart from signaling.
export const RoomEvent = {
  ConnectionStateChanged: 'connectionStateChanged',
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
  [RoomEvent.ConnectionStateChanged]: (state: ConnectionState) => void;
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
      if (!isScreenShareSource(source)) this.#sendDeviceState();
      this.emit(
        isMuted ? RoomEvent.TrackMuted : RoomEvent.TrackUnmuted,
        source,
      );
    },
  });
  #remoteParticipant: RemoteParticipant | null = null;
  #state: ConnectionState = 'disconnected';
  #disconnectReason: DisconnectReason | null = null;
  #signaling: SignalingChannel | null = null;
  #name = '';

  // The room code.
  get name() {
    return this.#name;
  }

  get state() {
    return this.#state;
  }

  get disconnectReason() {
    return this.#disconnectReason;
  }

  get remoteParticipant() {
    return this.#remoteParticipant;
  }

  async connect(roomCode: string) {
    this.#name = roomCode;
    this.#setState('connecting');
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
    const wasDisconnectedMeanwhile = this.#state === 'disconnected';
    if (wasDisconnectedMeanwhile) return;

    this.#signaling = createSignaling(roomCode);
    this.#signaling.subscribe(
      (message) => this.#handleSignal(message, videoCodecs),
      (reason) => {
        if (reason === 'room-full') return this.#disconnect('room-full');
        // An established call keeps going: media is P2P, not via the server.
        if (!this.#remoteParticipant) this.#disconnect('signaling-lost');
      },
    );
    this.#setState('connected');
    this.#send({ type: 'join' });
  }

  disconnect() {
    this.#disconnect('client-initiated');
  }

  #disconnect(reason: DisconnectReason) {
    if (this.#disconnectReason === 'client-initiated') return;
    logDiagnostic('room', { event: 'left', reason });
    this.#send({ type: 'leave' });
    this.#signaling?.close();
    this.#signaling = null;
    this.#removeRemoteParticipant();
    this.localParticipant.unpublishTracks();
    this.#disconnectReason = reason;
    this.#setState('disconnected');
    this.emit(RoomEvent.Disconnected, reason);
  }

  #handleSignal(message: SignalMessage, videoCodecs: RTCRtpCodec[]) {
    const { senderId, ...payload } = message;
    if (senderId === this.localParticipant.identity) return;

    if (payload.type === 'join') {
      const isCurrentParticipant =
        senderId === this.#remoteParticipant?.identity;
      if (isCurrentParticipant) return;
      // 1:1 only: a newcomer replaces the current participant.
      this.#removeRemoteParticipant();
      this.#send({ type: 'join' }); // let the newcomer discover us too
      this.#addRemoteParticipant(senderId, videoCodecs);
      return;
    }

    const participant = this.#remoteParticipant;
    if (participant?.identity !== senderId) return;
    if (payload.type === 'leave') return this.#removeRemoteParticipant();
    participant.handleSignal(payload);
  }

  #addRemoteParticipant(identity: string, videoCodecs: RTCRtpCodec[]) {
    const participant: RemoteParticipant = new RemoteParticipant({
      identity,
      localTracks: this.localParticipant.tracks,
      isLocalScreenSharing: this.localParticipant.isScreenShareEnabled,
      videoCodecs,
      // Any deterministic tie-break works: both sides compute opposite results.
      isPolite: this.localParticipant.identity > identity,
      sendSignal: (payload) => this.#send(payload),
      onTracksChanged: () => this.emit(RoomEvent.TrackSubscribed, participant),
      onConnectionStateChanged: (state) =>
        this.emit(RoomEvent.MediaConnectionStateChanged, state, participant),
    });
    this.#remoteParticipant = participant;
    logDiagnostic('room', {
      event: 'peer joined',
      polite: this.localParticipant.identity > identity,
    });
    this.#sendDeviceState();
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

  // Tells the other person whether our camera and mic are on.
  #sendDeviceState() {
    if (!this.#remoteParticipant) return;
    this.#send({
      type: 'device-state',
      isCameraEnabled: this.localParticipant.isCameraEnabled,
      isMicrophoneEnabled: this.localParticipant.isMicrophoneEnabled,
    });
  }

  #setState(state: ConnectionState) {
    this.#state = state;
    this.emit(RoomEvent.ConnectionStateChanged, state);
  }

  #send(payload: SignalPayload) {
    this.#signaling?.send({
      ...payload,
      senderId: this.localParticipant.identity,
    });
  }
}
