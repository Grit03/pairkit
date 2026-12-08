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

export type OutgoingSignal = (PeerSignal | Busy) & { senderId: string };
export type SignalMessage = (PeerSignal | Busy | PresenceEvent) & {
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
  if (isSignalMessage(value)) return onMessage(value);
  logDiagnostic('signal dropped', {
    reason: 'unexpected shape',
    type: isRecord(value) ? String(value.type) : typeof value,
  });
};

export type SignalingCloseReason = 'room-full' | 'disconnected';

export type SignalingCallbacks = {
  // The server can now relay and will tell who is in the room.
  onOpen: () => void;
  onMessage: (message: SignalMessage) => void;
  onClose: (reason: SignalingCloseReason) => void;
};

export type SignalingChannel = {
  readonly isOpen: boolean;
  send: (message: OutgoingSignal) => void;
  subscribe: (callbacks: SignalingCallbacks) => void;
  close: () => void;
};

// Must match server/index.ts.
const CLOSE_CODE_ROOM_FULL = 4001;

// https://developer.mozilla.org/en-US/docs/Web/API/WebSocket
// No auto-reconnect: a dropped socket only matters before the peers connect
// (media is P2P), and then the user rejoins.
const createWebSocketSignaling = (
  serverUrl: string,
  roomCode: string,
  peerId: string,
): SignalingChannel => {
  const url = new URL(serverUrl);
  url.searchParams.set('room', roomCode);
  url.searchParams.set('id', peerId);
  const socket = new WebSocket(url);

  return {
    get isOpen() {
      return socket.readyState === WebSocket.OPEN;
    },
    // Nothing is sent before the server says who is there, which comes only
    // after the socket opened.
    send: (message) => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(message));
    },
    subscribe: ({ onOpen, onMessage, onClose }) => {
      socket.onopen = onOpen;
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = parseJson(event.data);
        if (message === undefined)
          logDiagnostic('signal dropped', { reason: 'invalid json' });
        else deliverSignal(message, onMessage);
      };
      socket.onclose = (event) =>
        onClose(
          event.code === CLOSE_CODE_ROOM_FULL ? 'room-full' : 'disconnected',
        );
    },
    close: () => {
      socket.onclose = null;
      socket.close();
    },
  };
};

// Without a configured server: the one `npm run server` starts.
const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL ?? 'ws://localhost:8787';

export const createSignaling = (roomCode: string, peerId: string) =>
  createWebSocketSignaling(SIGNALING_URL, roomCode, peerId);
