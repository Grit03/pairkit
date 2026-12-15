import {
  toChatText,
  toggleReaction,
  type ChatMessage,
  type Reaction,
} from './chat';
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
  type RecoverySignal,
  type SignalingChannel,
  type SignalMessage,
} from './signaling';

export type DisconnectReason =
  | 'client-initiated'
  | 'room-full'
  | 'signaling-lost'
  | 'network-lost';

// Includes the socket reconnect backoff (31s) and time to negotiate ICE.
const CALL_RECOVERY_TIMEOUT_MS = 60_000;
// A socket on the previous network can stay OPEN without delivering the probe.
const RESTART_PROBE_TIMEOUT_MS = 4_000;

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
  ChatMessagesChanged: 'chatMessagesChanged',
  ChatReactionsChanged: 'chatReactionsChanged',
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
  // A message was sent or received: chatMessages has it at the end.
  [RoomEvent.ChatMessagesChanged]: () => void;
  // Either side put a reaction on a message or took it off. Not a new
  // message, so it does not count as unread or play the message sound.
  [RoomEvent.ChatReactionsChanged]: () => void;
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
  #awaitingRestartReply = false;
  #probeTimer: ReturnType<typeof setTimeout> | undefined;
  #recoveryTimer: ReturnType<typeof setTimeout> | undefined;
  #recoveryStartedAt: number | undefined;
  #disconnectReason: DisconnectReason | null = null;
  #signaling: SignalingChannel | null = null;
  #name = '';
  // Replaced, never changed in place, so a React read sees each update.
  #chatMessages: readonly ChatMessage[] = [];

  // The room code.
  get name() {
    return this.#name;
  }

  get isSignalingOpen() {
    return this.#signaling?.isOpen ?? false;
  }

  get isRecovering() {
    return this.#recoveryTimer !== undefined;
  }

  get disconnectReason() {
    return this.#disconnectReason;
  }

  get remoteParticipant() {
    return this.#remoteParticipant;
  }

  // Everything said in this call, oldest first. Kept for the whole Room,
  // so a reconnect does not clear it.
  get chatMessages() {
    return this.#chatMessages;
  }

  // False when nothing went out: blank or too long text, nobody to send to,
  // or the data channel to them is not open.
  sendChatMessage(input: string) {
    const text = toChatText(input);
    const id = crypto.randomUUID();
    if (!text || !this.#remoteParticipant?.sendChat(id, text)) return false;
    this.#addChatMessage(id, text, true);
    return true;
  }

  // Puts my reaction on a message, or takes it off when I had it. False
  // when it did not go out, as for sendChatMessage.
  toggleChatReaction(messageId: string, reaction: Reaction) {
    const message = this.#chatMessages.find(({ id }) => id === messageId);
    if (!message) return false;
    const myReactions = toggleReaction(message.myReactions, reaction);
    if (!this.#remoteParticipant?.sendReactions(messageId, myReactions))
      return false;
    this.#setReactions(messageId, { myReactions });
    return true;
  }

  async connect(roomCode: string) {
    this.#name = roomCode;
    window.addEventListener('beforeunload', this.#leaveOnUnload);
    window.addEventListener('online', this.#handleOnline);
    window.addEventListener('offline', this.#handleOffline);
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
      onOpen: () => {
        this.#cancelProbe();
        this.emit(RoomEvent.SignalingOpened);
      },
      onMessage: (message) => this.#handleSignal(message, videoCodecs),
      onClose: (reason) => {
        if (reason === 'room-full') return this.#disconnect('room-full');
        this.#signaling = null;
        const participant = this.#remoteParticipant;
        this.#logRecovery('signaling unavailable');
        if (!participant?.hasConnected)
          return this.#disconnect('signaling-lost');
        if (participant.connectionState !== 'connected')
          this.#disconnect('network-lost');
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

  #handleOffline = () => this.#logRecovery('browser offline');

  #handleOnline = () => {
    this.#logRecovery('browser online');
    const participant = this.#remoteParticipant;
    if (
      participant?.hasConnected &&
      participant.connectionState !== 'connected'
    )
      this.#reconnectSignaling('browser online');
  };

  #disconnect(reason: DisconnectReason) {
    if (this.#disconnectReason === 'client-initiated') return;
    this.#disconnectReason = reason;
    window.removeEventListener('beforeunload', this.#leaveOnUnload);
    window.removeEventListener('online', this.#handleOnline);
    window.removeEventListener('offline', this.#handleOffline);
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
    if (this.#disconnectReason || senderId === this.localParticipant.identity)
      return;

    if (payload.type === 'peer-joined')
      return this.#handlePeerJoined(senderId, videoCodecs);

    const participant = this.#remoteParticipant;
    if (participant?.identity !== senderId) return;
    if (payload.type === 'peer-socket-closed')
      return this.#handlePeerSocketClosed(participant);
    if (payload.type === 'ice-restart-probe')
      return this.#send({ type: 'ice-restart-ready' });
    if (payload.type === 'ice-restart-ready') {
      if (!this.#awaitingRestartReply || !this.isSignalingOpen)
        return this.#logRecovery('unexpected restart reply');
      this.#cancelProbe();
      return participant.restartIce();
    }
    if (payload.type === 'busy') return this.#disconnect('room-full');
    participant.receiveSignal(payload);
  }

  #handlePeerSocketClosed(participant: RemoteParticipant) {
    if (!participant.hasConnected) this.#removeRemoteParticipant();
  }

  #handlePeerJoined(identity: string, videoCodecs: RTCRtpCodec[]) {
    const participant = this.#remoteParticipant;
    if (participant?.hasConnected) {
      if (identity !== participant.identity)
        return this.#send({ type: 'busy' });
      // Either socket may have disappeared after the previous offer was sent.
      if (this.isRecovering) this.#probeForRestart();
      return;
    }
    // Negotiation for a first connection may have been lost. Start it over.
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
      onChatReceived: (id, text) =>
        this.#addChatMessage(id ?? crypto.randomUUID(), text, false),
      onReactionReceived: (messageId, reactions) =>
        this.#setReactions(messageId, { theirReactions: reactions }),
      onLeft: () => this.#removeRemoteParticipant(),
      onConnectionStateChanged: (state) => {
        if (this.#remoteParticipant !== participant) return;
        if (state === 'connected') {
          if (this.isRecovering) this.#logRecovery('media recovered');
          this.#clearRecovery();
        } else if (participant.hasConnected) {
          if (!this.#signaling) return this.#disconnect('network-lost');
          if (state === 'failed') this.#handleMediaFailure();
        }
        this.emit(RoomEvent.MediaConnectionStateChanged, state, participant);
      },
    });
    this.#remoteParticipant = participant;
    logDiagnostic('room', { event: 'peer joined', polite: isPolite });
    this.emit(RoomEvent.ParticipantConnected, participant);
  }

  #handleMediaFailure() {
    // ICE can fail again while an unanswered offer waits on a stale socket.
    // Keep the original deadline so a peer-joined can still resume the call.
    if (this.isRecovering) return;
    this.#recoveryStartedAt = performance.now();
    this.#logRecovery('started');
    this.#recoveryTimer = setTimeout(() => {
      this.#logRecovery('deadline reached');
      this.#disconnect('network-lost');
    }, CALL_RECOVERY_TIMEOUT_MS);
    // Wi-Fi to hotspot can leave the browser online throughout. Try a fresh
    // socket once if signaling still hasn't reached the peer on the new route.
    this.#probeTimer = setTimeout(
      () => this.#reconnectSignaling('probe timeout'),
      RESTART_PROBE_TIMEOUT_MS,
    );
    this.#probeForRestart();
  }

  #reconnectSignaling(reason: 'probe timeout' | 'browser online') {
    this.#logRecovery('reopen signaling', reason);
    this.#cancelProbe();
    this.#signaling?.reconnect();
  }

  #probeForRestart() {
    this.#awaitingRestartReply = this.isSignalingOpen;
    if (this.#awaitingRestartReply) this.#send({ type: 'ice-restart-probe' });
    else this.#logRecovery('probe deferred');
  }

  #logRecovery(event: string, reason?: string) {
    logDiagnostic('recovery', {
      event,
      reason,
      media: this.#remoteParticipant?.connectionState,
      socketOpen: this.isSignalingOpen,
      awaitingReply: this.#awaitingRestartReply,
      elapsedMs:
        this.#recoveryStartedAt === undefined
          ? undefined
          : Math.round(performance.now() - this.#recoveryStartedAt),
    });
  }

  #cancelProbe() {
    this.#awaitingRestartReply = false;
    clearTimeout(this.#probeTimer);
  }

  #clearRecovery() {
    this.#cancelProbe();
    clearTimeout(this.#recoveryTimer);
    this.#recoveryTimer = undefined;
    this.#recoveryStartedAt = undefined;
  }

  #removeRemoteParticipant() {
    const participant = this.#remoteParticipant;
    if (!participant) return;
    logDiagnostic('room', { event: 'peer left' });
    this.#clearRecovery();
    this.#remoteParticipant = null;
    participant.close();
    this.emit(RoomEvent.ParticipantDisconnected, participant);
  }

  #addChatMessage(id: string, text: string, isMine: boolean) {
    const message = {
      id,
      text,
      isMine,
      sentAt: Date.now(),
      myReactions: [],
      theirReactions: [],
    };
    this.#chatMessages = [...this.#chatMessages, message];
    this.emit(RoomEvent.ChatMessagesChanged);
  }

  // A reaction on a message we do not have (a stale or made-up id) is
  // dropped.
  #setReactions(
    messageId: string,
    change:
      | Pick<ChatMessage, 'myReactions'>
      | Pick<ChatMessage, 'theirReactions'>,
  ) {
    if (!this.#chatMessages.some(({ id }) => id === messageId)) return;
    this.#chatMessages = this.#chatMessages.map((message) =>
      message.id === messageId ? { ...message, ...change } : message,
    );
    this.emit(RoomEvent.ChatReactionsChanged);
  }

  #send(payload: PeerSignal | Busy | RecoverySignal) {
    this.#signaling?.send({
      ...payload,
      senderId: this.localParticipant.identity,
    });
  }
}
