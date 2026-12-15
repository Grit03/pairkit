import { isChatId, isReactionList, toChatText, type Reaction } from './chat';
import { logDiagnostic } from './diagnostics';

// What the other person should show for us: whether our camera and mic are
// on and whether we share our screen. screenStreamId is the msid that marks
// our screen tracks, so they can tell the screen from the camera.
export type DeviceState = {
  isCameraEnabled: boolean;
  isMicrophoneEnabled: boolean;
  screenStreamId: string;
  isScreenSharing: boolean;
};

// Negotiation: signaling carries it until the data channel is open (the
// first connection, or recovering one), the data channel after that.
export type PeerSignal =
  | { type: 'description'; description: RTCSessionDescriptionInit }
  | { type: 'candidate'; candidate: RTCIceCandidateInit | null };

// What the peers send each other over the data channel.
export type PeerMessage =
  | PeerSignal
  // "Show me at most this tall" (null = no limit), sent by the viewer.
  | {
      type: 'video-request';
      maxHeight: number | null;
      source: 'camera' | 'screen_share';
    }
  // Always the whole state. Camera off and mute only disable the track (it
  // keeps sending black frames and silence), and a stopped screen keeps its
  // line, so the receiver cannot tell any of it from the media.
  | ({ type: 'device-state' } & DeviceState)
  // A chat message they typed, already trimmed. Builds before reactions
  // sent no id.
  | { type: 'chat'; id?: string; text: string }
  // All the reactions they now have on a message (empty: none). The whole
  // list each time, so one lost or repeated message does not leave the
  // two sides apart.
  | { type: 'reaction'; messageId: string; reactions: Reaction[] }
  // They ended the call on purpose.
  | { type: 'bye' };

// What the server tells about the room: senderId is the peer who joined, or
// whose socket closed. Only the server sends these.
export type PresenceEvent =
  | { type: 'peer-joined' }
  | { type: 'peer-socket-closed' };

// Sent only through signaling, to someone who joined while our call is up:
// they should leave instead of waiting for us.
export type Busy = { type: 'busy' };

// A round trip on signaling before creating an ICE restart offer. OPEN can
// still describe a dead socket until the browser delivers its close event.
export type RecoverySignal =
  | { type: 'ice-restart-probe' }
  | { type: 'ice-restart-ready' };

export type OutgoingSignal = (PeerSignal | Busy | RecoverySignal) & {
  senderId: string;
};
export type SignalMessage = (
  | PeerSignal
  | Busy
  | RecoverySignal
  | PresenceEvent
) & {
  senderId: string;
};

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null;

// Every RTCSdpType, so setRemoteDescription only gets types it knows.
const SDP_TYPES = {
  offer: true,
  answer: true,
  pranswer: true,
  rollback: true,
} satisfies Record<RTCSdpType, true>;

const isSessionDescription = (value: unknown) =>
  isRecord(value) &&
  typeof value.type === 'string' &&
  Object.hasOwn(SDP_TYPES, value.type) &&
  (value.sdp === undefined || typeof value.sdp === 'string');

const isPeerSignal = (message: UnknownRecord): message is PeerSignal => {
  switch (message.type) {
    case 'description':
      return isSessionDescription(message.description);
    case 'candidate':
      return message.candidate === null || isRecord(message.candidate);
    default:
      return false;
  }
};

// Fields per message type. An unknown type is not ours.
const isPeerMessage = (message: UnknownRecord): message is PeerMessage => {
  switch (message.type) {
    case 'video-request': {
      const { maxHeight, source } = message;
      return (
        (maxHeight === null || typeof maxHeight === 'number') &&
        (source === 'camera' || source === 'screen_share')
      );
    }
    case 'device-state':
      return (
        typeof message.isCameraEnabled === 'boolean' &&
        typeof message.isMicrophoneEnabled === 'boolean' &&
        typeof message.screenStreamId === 'string' &&
        typeof message.isScreenSharing === 'boolean'
      );
    case 'chat':
      return (
        (message.id === undefined || isChatId(message.id)) &&
        typeof message.text === 'string' &&
        toChatText(message.text) === message.text
      );
    case 'reaction':
      return isChatId(message.messageId) && isReactionList(message.reactions);
    case 'bye':
      return true;
    default:
      return isPeerSignal(message);
  }
};

// Anything in the room can send anything (another build, a bug, junk):
// only messages shaped like ours get through.
const isSignalMessage = (value: unknown): value is SignalMessage =>
  isRecord(value) &&
  typeof value.senderId === 'string' &&
  (value.type === 'peer-joined' ||
    value.type === 'peer-socket-closed' ||
    value.type === 'busy' ||
    value.type === 'ice-restart-probe' ||
    value.type === 'ice-restart-ready' ||
    isPeerSignal(value));

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

// A data channel message, or undefined (logged) when it is not ours.
export const readPeerMessage = (data: unknown): PeerMessage | undefined => {
  const message = typeof data === 'string' ? parseJson(data) : undefined;
  if (isRecord(message) && isPeerMessage(message)) return message;
  logDiagnostic('peer message dropped', {
    type: isRecord(message) ? String(message.type) : typeof data,
  });
};

// Dropped messages are logged so a sent report shows why a signal had no
// effect. Only the type: a description carries the whole SDP.
const deliverSignal = (
  value: unknown,
  onMessage: (message: SignalMessage) => void,
) => {
  if (isSignalMessage(value)) {
    logSignal('received', value);
    return onMessage(value);
  }
  logDiagnostic('signal dropped', {
    reason: 'unexpected shape',
    type: isRecord(value) ? String(value.type) : typeof value,
  });
};

// SDP and ICE candidates can contain addresses. Log only control message
// names, once per message rather than once per gathered candidate.
const logSignal = (
  event: 'sent' | 'received' | 'skipped',
  message: SignalMessage,
) => {
  if (message.type === 'candidate') return;
  logDiagnostic('signaling', {
    event,
    message:
      message.type === 'description' ? message.description.type : message.type,
  });
};

export type SignalingCloseReason = 'room-full' | 'disconnected';

export type SignalingCallbacks = {
  // The server can now relay and will tell who is in the room. Called again
  // after each reconnect.
  onOpen: () => void;
  onMessage: (message: SignalMessage) => void;
  // For good: the first connection failed, or reconnecting gave up.
  onClose: (reason: SignalingCloseReason) => void;
};

export type SignalingChannel = {
  readonly isOpen: boolean;
  send: (message: OutgoingSignal) => void;
  subscribe: (callbacks: SignalingCallbacks) => void;
  reconnect: () => void;
  close: () => void;
};

// Must match server/index.ts.
const CLOSE_CODE_INVALID_ROOM = 4000;
const CLOSE_CODE_ROOM_FULL = 4001;

// Waits before each reconnect attempt: about half a minute in all, the
// server's heartbeat interval, before giving up.
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000];

// https://developer.mozilla.org/en-US/docs/Web/API/WebSocket
// A socket that drops after it was open reconnects with the same peer id:
// the server gives it the old socket's place and both Rooms keep the same
// RemoteParticipant, so a call on the media connection is untouched.
// Nothing is sent while the socket is down.
class WebSocketSignaling implements SignalingChannel {
  readonly #url: URL;
  #socket: WebSocket;
  #callbacks: SignalingCallbacks | null = null;
  #hasOpened = false;
  #retries = 0;
  #retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(url: URL) {
    this.#url = url;
    this.#socket = this.#open();
  }

  get isOpen() {
    return this.#socket.readyState === WebSocket.OPEN;
  }

  send(message: OutgoingSignal) {
    if (!this.isOpen) return logSignal('skipped', message);
    this.#socket.send(JSON.stringify(message));
    logSignal('sent', message);
  }

  subscribe(callbacks: SignalingCallbacks) {
    this.#callbacks = callbacks;
  }

  reconnect() {
    this.close();
    this.#socket = this.#open();
  }

  close() {
    clearTimeout(this.#retryTimer);
    this.#socket.onopen = null;
    this.#socket.onmessage = null;
    this.#socket.onclose = null;
    this.#socket.close();
  }

  #open() {
    const startedAt = performance.now();
    logDiagnostic('signaling', { event: 'opening', retry: this.#retries });
    const socket = new WebSocket(this.#url);
    socket.onopen = () => {
      logDiagnostic('signaling', {
        event: this.#hasOpened ? 'reconnected' : 'opened',
        retry: this.#retries,
        elapsedMs: Math.round(performance.now() - startedAt),
      });
      this.#hasOpened = true;
      this.#retries = 0;
      this.#callbacks?.onOpen();
    };
    socket.onmessage = (event: MessageEvent<string>) => {
      const message = parseJson(event.data);
      if (message === undefined)
        logDiagnostic('signal dropped', { reason: 'invalid json' });
      else if (this.#callbacks)
        deliverSignal(message, this.#callbacks.onMessage);
    };
    socket.onclose = ({ code }) => this.#handleClose(code);
    return socket;
  }

  // Joining is the user's to retry. Once in, a full room means someone took
  // our place while we were away: they are turned away if our call is up,
  // so it is worth trying again.
  #handleClose(code: number) {
    const delay = RECONNECT_DELAYS_MS[this.#retries];
    if (!this.#hasOpened || code === CLOSE_CODE_INVALID_ROOM || !delay) {
      logDiagnostic('signaling', {
        event: 'closed',
        code,
        retries: this.#retries,
        hadOpened: this.#hasOpened,
      });
      const isRoomFull = !this.#hasOpened && code === CLOSE_CODE_ROOM_FULL;
      return this.#callbacks?.onClose(
        isRoomFull ? 'room-full' : 'disconnected',
      );
    }
    this.#retries += 1;
    logDiagnostic('signaling', {
      event: 'reconnecting',
      code,
      delay,
      retry: this.#retries,
    });
    this.#retryTimer = setTimeout(() => {
      this.#socket = this.#open();
    }, delay);
  }
}

// Without a configured server: the one `npm run server` starts.
const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL ?? 'ws://localhost:8787';

export const createSignaling = (
  roomCode: string,
  peerId: string,
): SignalingChannel => {
  const url = new URL(SIGNALING_URL);
  url.searchParams.set('room', roomCode);
  url.searchParams.set('id', peerId);
  return new WebSocketSignaling(url);
};
