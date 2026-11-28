import WebSocket, { WebSocketServer } from 'ws';

// Relays WebRTC signaling messages between the two peers of a room.
// Media never passes through here: peers connect directly (or via TURN).
// Client protocol: connect to ws://host:port/?room=<code>, send JSON messages
// shaped like src/call/signaling.ts SignalMessage.

const MAX_PEERS_PER_ROOM = 2;
const HEARTBEAT_INTERVAL_MS = 30_000;
const ROOM_CODE_PATTERN = /^[\w-]{1,32}$/;
export const CLOSE_CODE_INVALID_ROOM = 4000;
export const CLOSE_CODE_ROOM_FULL = 4001;

// Only what the relay needs: who sent it and that it has a type. The rest
// is passed on as it is; the peers check the shape themselves.
type RelayedMessage = { type: string; senderId: string };

const parseMessage = (text: string): RelayedMessage | null => {
  const message = parseJson(text);
  if (typeof message !== 'object' || message === null) return null;
  if (!('type' in message) || !('senderId' in message)) return null;
  const { type, senderId } = message;
  if (typeof type !== 'string' || typeof senderId !== 'string') return null;
  return { type, senderId };
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const startSignalingServer = (port: number) => {
  // maxPayload: SDP is a few KB, so anything near 64 KB is not ours.
  // https://github.com/websockets/ws/blob/master/doc/ws.md#new-websocketserveroptions-callback
  const server = new WebSocketServer({ port, maxPayload: 64 * 1024 });
  const rooms = new Map<string, Set<WebSocket>>();
  const aliveSockets = new WeakSet<WebSocket>();
  // The first senderId a socket uses becomes its identity; others are ignored.
  const senderIds = new WeakMap<WebSocket, string>();

  server.on('connection', (socket, request) => {
    socket.on('error', console.error);

    const roomCode =
      new URL(request.url ?? '/', 'http://localhost').searchParams.get(
        'room',
      ) ?? '';
    if (!ROOM_CODE_PATTERN.test(roomCode))
      return socket.close(CLOSE_CODE_INVALID_ROOM, 'invalid room');

    const room = rooms.get(roomCode) ?? new Set<WebSocket>();
    if (room.size >= MAX_PEERS_PER_ROOM)
      return socket.close(CLOSE_CODE_ROOM_FULL, 'room full');
    room.add(socket);
    rooms.set(roomCode, room);

    aliveSockets.add(socket);
    socket.on('pong', () => aliveSockets.add(socket));

    socket.on('message', (data, isBinary) => {
      if (isBinary) return;
      const text = data.toString();
      const message = parseMessage(text);
      if (!message) return;
      const senderId = senderIds.get(socket) ?? message.senderId;
      if (message.senderId !== senderId) return;
      senderIds.set(socket, senderId);

      for (const peer of room) {
        if (peer !== socket && peer.readyState === WebSocket.OPEN)
          peer.send(text);
      }
    });

    // Tell the other peer even when the app crashed or the laptop slept,
    // so it can tear down its RTCPeerConnection.
    socket.on('close', () => {
      room.delete(socket);
      if (room.size === 0) rooms.delete(roomCode);
      const senderId = senderIds.get(socket);
      if (!senderId) return;
      const leaveMessage = JSON.stringify({ type: 'leave', senderId });
      for (const peer of room)
        if (peer.readyState === WebSocket.OPEN) peer.send(leaveMessage);
    });
  });

  // Drop sockets that stopped answering pings (ws README "How to detect and
  // close broken connections").
  const heartbeat = setInterval(() => {
    for (const socket of server.clients) {
      if (!aliveSockets.has(socket)) {
        socket.terminate();
        continue;
      }
      aliveSockets.delete(socket);
      socket.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  server.on('close', () => clearInterval(heartbeat));

  return server;
};

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 8787);
  startSignalingServer(port);
  console.log(`PairKit signaling server on ws://localhost:${port}`);
}
