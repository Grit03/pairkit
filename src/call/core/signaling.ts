import { logDiagnostic } from './diagnostics';

// Whether our camera and mic are on, as the other person should show it.
export type DeviceState = {
  isCameraEnabled: boolean;
  isMicrophoneEnabled: boolean;
};

export type SignalPayload =
  | { type: 'join' }
  | { type: 'leave' }
  | { type: 'description'; description: RTCSessionDescriptionInit }
  | { type: 'candidate'; candidate: RTCIceCandidateInit | null }
  // "Show me at most this tall" (null = no limit), sent by the viewer.
  // No source means the camera (what older builds sent).
  | {
      type: 'video-request';
      maxHeight: number | null;
      source?: 'camera' | 'screen_share';
    }
  // Sent by the sharer. streamId is the msid that marks the screen track,
  // so the viewer can tell it from the camera.
  | { type: 'screen-share'; streamId: string; isSharing: boolean }
  // Camera off and mute only disable the track (it keeps sending black
  // frames and silence), so the receiver cannot tell from the media.
  | ({ type: 'device-state' } & DeviceState);

export type SignalMessage = SignalPayload & { senderId: string };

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

// Fields per message type. An unknown type is not ours.
const hasPayloadFields = (message: UnknownRecord) => {
  switch (message.type) {
    case 'join':
    case 'leave':
      return true;
    case 'description':
      return isSessionDescription(message.description);
    case 'candidate':
      return message.candidate === null || isRecord(message.candidate);
    case 'video-request': {
      const { maxHeight, source } = message;
      return (
        (maxHeight === null || typeof maxHeight === 'number') &&
        (source === undefined ||
          source === 'camera' ||
          source === 'screen_share')
      );
    }
    case 'screen-share':
      return (
        typeof message.streamId === 'string' &&
        typeof message.isSharing === 'boolean'
      );
    case 'device-state':
      return (
        typeof message.isCameraEnabled === 'boolean' &&
        typeof message.isMicrophoneEnabled === 'boolean'
      );
    default:
      return false;
  }
};

// Anything in the room can send anything (another build, a bug, junk):
// only messages shaped like ours get through.
const isSignalMessage = (value: unknown): value is SignalMessage =>
  isRecord(value) &&
  typeof value.senderId === 'string' &&
  hasPayloadFields(value);

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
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

export type SignalingChannel = {
  send: (message: SignalMessage) => void;
  subscribe: (
    onMessage: (message: SignalMessage) => void,
    onClose: (reason: SignalingCloseReason) => void,
  ) => void;
  close: () => void;
};

// Must match server/index.ts.
const CLOSE_CODE_ROOM_FULL = 4001;

// Same machine only: lets two dev windows call each other without the server.
const createLocalSignaling = (roomCode: string): SignalingChannel => {
  const channel = new BroadcastChannel(`pairkit:${roomCode}`);
  return {
    send: (message) => channel.postMessage(message),
    subscribe: (onMessage) => {
      channel.onmessage = ({ data }: MessageEvent<unknown>) =>
        deliverSignal(data, onMessage);
    },
    close: () => channel.close(),
  };
};

// https://developer.mozilla.org/en-US/docs/Web/API/WebSocket
// No auto-reconnect: a dropped socket only matters before the peers connect
// (media is P2P), and then the user rejoins.
const createWebSocketSignaling = (
  serverUrl: string,
  roomCode: string,
): SignalingChannel => {
  const url = new URL(serverUrl);
  url.searchParams.set('room', roomCode);
  const socket = new WebSocket(url);
  const queuedMessages: string[] = [];
  let closeReason: SignalingCloseReason | null = null;
  let handleClose: ((reason: SignalingCloseReason) => void) | null = null;

  socket.onopen = () =>
    queuedMessages.splice(0).forEach((text) => socket.send(text));
  socket.onclose = (event) => {
    closeReason =
      event.code === CLOSE_CODE_ROOM_FULL ? 'room-full' : 'disconnected';
    handleClose?.(closeReason);
  };

  return {
    send: (message) => {
      const text = JSON.stringify(message);
      if (socket.readyState === WebSocket.OPEN) socket.send(text);
      else if (socket.readyState === WebSocket.CONNECTING)
        queuedMessages.push(text);
    },
    subscribe: (onMessage, onClose) => {
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = parseJson(event.data);
        if (message === undefined)
          logDiagnostic('signal dropped', { reason: 'invalid json' });
        else deliverSignal(message, onMessage);
      };
      handleClose = onClose;
      // The server may have rejected us (room full) before we subscribed.
      if (closeReason) onClose(closeReason);
    },
    close: () => {
      handleClose = null;
      socket.close();
    },
  };
};

const SIGNALING_URL = import.meta.env.VITE_SIGNALING_URL;

export const createSignaling = (roomCode: string) =>
  SIGNALING_URL
    ? createWebSocketSignaling(SIGNALING_URL, roomCode)
    : createLocalSignaling(roomCode);
