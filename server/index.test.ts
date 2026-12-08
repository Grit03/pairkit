import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import {
  CLOSE_CODE_INVALID_ROOM,
  CLOSE_CODE_ROOM_FULL,
  startSignalingServer,
} from './index.ts';

const tick = () => new Promise((resolve) => setTimeout(resolve, 50));

const startServer = async () => {
  const server = startSignalingServer(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const urlFor = (id?: string) =>
    `ws://localhost:${port}/?room=test${id ? `&id=${id}` : ''}`;
  const connect = async (id?: string) => {
    const socket = new WebSocket(urlFor(id));
    const received: unknown[] = [];
    socket.onmessage = (event) => received.push(JSON.parse(event.data));
    await once(socket, 'open');
    return { socket, received };
  };
  return { server, connect, urlFor };
};

test('tells peers who joins and leaves, relays within a room, rejects a third peer', async () => {
  const { server, connect, urlFor } = await startServer();

  const alice = await connect('alice');
  await tick();
  assert.deepEqual(alice.received, [], 'nobody to announce yet');

  const bob = await connect('bob');
  await tick();
  assert.deepEqual(alice.received, [{ type: 'peer-joined', senderId: 'bob' }]);
  assert.deepEqual(bob.received, [{ type: 'peer-joined', senderId: 'alice' }]);

  alice.socket.send(
    JSON.stringify({ type: 'device-state', senderId: 'alice' }),
  );
  bob.socket.send(JSON.stringify({ type: 'device-state', senderId: 'alice' })); // spoof
  bob.socket.send(
    JSON.stringify({ type: 'peer-socket-closed', senderId: 'bob' }),
  );
  bob.socket.send('not json');
  await tick();
  assert.deepEqual(bob.received.at(-1), {
    type: 'device-state',
    senderId: 'alice',
  });
  assert.equal(
    alice.received.length,
    1,
    'spoofed id, presence news from a peer and junk are dropped',
  );

  const carol = new WebSocket(urlFor('carol'));
  const [closeEvent] = await once(carol, 'close');
  assert.equal(closeEvent.code, CLOSE_CODE_ROOM_FULL);

  alice.socket.close();
  await tick();
  assert.deepEqual(
    bob.received.at(-1),
    { type: 'peer-socket-closed', senderId: 'alice' },
    'announced once, by the server',
  );
  assert.equal(bob.received.length, 3);

  bob.socket.close();
  server.close();
});

test('lets a peer reconnect in place of its old socket', async () => {
  const { server, connect } = await startServer();
  const alice = await connect('alice');
  const bob = await connect('bob');
  await tick();

  // Bob's old socket still looks open, so without the swap the room is full.
  const oldClosed = once(bob.socket, 'close');
  const rejoined = await connect('bob');
  await oldClosed;
  await tick();

  assert.deepEqual(rejoined.received, [
    { type: 'peer-joined', senderId: 'alice' },
  ]);
  assert.deepEqual(
    alice.received,
    [
      { type: 'peer-joined', senderId: 'bob' },
      { type: 'peer-joined', senderId: 'bob' },
    ],
    'no peer-socket-closed for the replaced socket',
  );

  alice.socket.send(
    JSON.stringify({ type: 'device-state', senderId: 'alice' }),
  );
  await tick();
  assert.deepEqual(rejoined.received.at(-1), {
    type: 'device-state',
    senderId: 'alice',
  });

  alice.socket.close();
  rejoined.socket.close();
  server.close();
});

test('rejects a connection without an id', async () => {
  const { server, urlFor } = await startServer();
  const socket = new WebSocket(urlFor());
  const [closeEvent] = await once(socket, 'close');
  assert.equal(closeEvent.code, CLOSE_CODE_INVALID_ROOM);
  server.close();
});
