import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { CLOSE_CODE_ROOM_FULL, startSignalingServer } from './index.ts';

test('relays within a room, rejects a third peer, announces leave on disconnect', async () => {
  const server = startSignalingServer(0);
  await once(server, 'listening');
  const url = `ws://localhost:${(server.address() as AddressInfo).port}/?room=test`;

  const connect = async () => {
    const socket = new WebSocket(url);
    const received: unknown[] = [];
    socket.onmessage = (event) => received.push(JSON.parse(event.data));
    await once(socket, 'open');
    return { socket, received };
  };
  const tick = () => new Promise((resolve) => setTimeout(resolve, 50));

  const alice = await connect();
  const bob = await connect();

  alice.socket.send(JSON.stringify({ type: 'join', senderId: 'alice' }));
  await tick();
  assert.deepEqual(bob.received, [{ type: 'join', senderId: 'alice' }]);
  assert.deepEqual(alice.received, [], 'sender does not get its own message');

  bob.socket.send(JSON.stringify({ type: 'join', senderId: 'bob' }));
  bob.socket.send(JSON.stringify({ type: 'join', senderId: 'alice' })); // spoof
  bob.socket.send('not json');
  await tick();
  assert.deepEqual(
    alice.received,
    [{ type: 'join', senderId: 'bob' }],
    'spoofed id and junk are dropped',
  );

  const carol = new WebSocket(url);
  const [closeEvent] = await once(carol, 'close');
  assert.equal(closeEvent.code, CLOSE_CODE_ROOM_FULL);

  alice.socket.close();
  await tick();
  assert.deepEqual(bob.received.at(-1), { type: 'leave', senderId: 'alice' });

  bob.socket.close();
  server.close();
});
