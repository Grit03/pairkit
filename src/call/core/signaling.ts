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
      channel.onmessage = (event: MessageEvent<SignalMessage>) =>
        onMessage(event.data);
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
      socket.onmessage = (event: MessageEvent<string>) =>
        onMessage(JSON.parse(event.data));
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
