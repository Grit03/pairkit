import WebSocket, { WebSocketServer } from 'ws';

// Relays WebRTC signaling messages between the two peers of a room and tells
// each peer who else is there. Media never passes through here: peers connect
// directly (or via TURN).
// Client protocol: connect to ws://host:port/?room=<code>&id=<peer id>, send
// JSON messages shaped like src/call/signaling.ts SignalMessage. The server
// sends 'peer-joined' and 'peer-socket-closed' (senderId = that peer). A
// socket with an id already in the room replaces that peer's old socket. The
// server only sees sockets: a closed socket does not mean they left the call.

const MAX_PEERS_PER_ROOM = 2;
const HEARTBEAT_INTERVAL_MS = 30_000;
const ROOM_CODE_PATTERN = /^[\w-]{1,32}$/;
const PEER_ID_PATTERN = /^[\w-]{1,64}$/;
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

// Only the server tells who is in the room; a peer cannot send these.
const PRESENCE_TYPES = new Set(['peer-joined', 'peer-socket-closed']);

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
  const peerIds = new WeakMap<WebSocket, string>();
  const replacedSockets = new WeakSet<WebSocket>();

  const sendPresence = (
    socket: WebSocket,
    type: 'peer-joined' | 'peer-socket-closed',
    peerId: string,
  ) => {
    if (socket.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ type, senderId: peerId }));
  };

  server.on('connection', (socket, request) => {
    socket.on('error', console.error);

    const params = new URL(request.url ?? '/', 'http://localhost').searchParams;
    const roomCode = params.get('room') ?? '';
    if (!ROOM_CODE_PATTERN.test(roomCode))
      return socket.close(CLOSE_CODE_INVALID_ROOM, 'invalid room');
    const peerId = params.get('id') ?? '';
    if (!PEER_ID_PATTERN.test(peerId))
      return socket.close(CLOSE_CODE_INVALID_ROOM, 'invalid id');

    const room = rooms.get(roomCode) ?? new Set<WebSocket>();
    // The same peer coming back (a reconnect) takes its old socket's place.
    // That socket can look open until the heartbeat, would fill the room, and
    // closing it says nothing: the peer is right back.
    for (const peer of room) {
      if (peerIds.get(peer) !== peerId) continue;
      room.delete(peer);
      replacedSockets.add(peer);
      peer.terminate();
    }
    if (room.size >= MAX_PEERS_PER_ROOM)
      return socket.close(CLOSE_CODE_ROOM_FULL, 'room full');

    // The newcomer and everyone already there learn of each other.
    for (const peer of room) {
      sendPresence(peer, 'peer-joined', peerId);
      const otherId = peerIds.get(peer);
      if (otherId) sendPresence(socket, 'peer-joined', otherId);
    }
    room.add(socket);
    rooms.set(roomCode, room);
    peerIds.set(socket, peerId);

    aliveSockets.add(socket);
    socket.on('pong', () => aliveSockets.add(socket));

    socket.on('message', (data, isBinary) => {
      if (isBinary) return;
      const text = data.toString();
      const message = parseMessage(text);
      if (!message) return;
      if (message.senderId !== peerId) return;
      if (PRESENCE_TYPES.has(message.type)) return;

      for (const peer of room) {
        if (peer !== socket && peer.readyState === WebSocket.OPEN)
          peer.send(text);
      }
    });

    // Leaving, closing the window, a crash, a lost network or (via the
    // heartbeat) a laptop that slept all close the socket, but so does a
    // peer whose call goes on without us. The peers decide what it means.
    socket.on('close', () => {
      if (replacedSockets.has(socket)) return;
      room.delete(socket);
      if (room.size === 0) rooms.delete(roomCode);
      for (const peer of room) sendPresence(peer, 'peer-socket-closed', peerId);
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
