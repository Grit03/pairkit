import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runnerImport } from 'vite';
import type { SignalMessage } from '../src/call/core/signaling';

const {
  module: { Room },
} = await runnerImport<typeof import('../src/call/core/Room')>(
  './src/call/core/Room.ts',
  { configFile: false, envDir: false },
);

class Socket {
  static OPEN = 1;
  readyState = 0;
  sent: SignalMessage[] = [];
  onopen?: () => void;
  onclose?: (event: { code: number }) => void;
  onmessage?: (event: { data: string }) => void;

  open() {
    this.readyState = Socket.OPEN;
    this.onopen?.();
  }

  close() {
    this.readyState = 3;
  }

  drop() {
    this.close();
    this.onclose?.({ code: 1006 });
  }

  receive(type: 'peer-joined' | 'ice-restart-ready') {
    this.onmessage?.({ data: JSON.stringify({ type, senderId: 'peer' }) });
  }

  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
}

class MediaConnection {
  connectionState: RTCPeerConnectionState = 'new';
  signalingState = 'have-local-offer';
  onconnectionstatechange?: () => void;
  localDescription = { toJSON: () => ({ type: 'offer' }) };
  restarts = 0;
  restartIce() {
    this.restarts++;
  }
  setLocalDescription = async () => {};
  createDataChannel = () => ({ readyState: 'closed' });
  getStats = async () => null;
  close() {}

  changeState(state: RTCPeerConnectionState) {
    this.connectionState = state;
    this.onconnectionstatechange?.();
  }
}

for (const timing of ['before', 'after']) {
  test(`a socket lost ${timing} the probe keeps its pending reconnect`, async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const sockets: Socket[] = [];
    const media = new MediaConnection();
    // Node runs each test file in its own process.
    Object.assign(globalThis, {
      window: new EventTarget(),
      WebSocket: class extends Socket {
        constructor() {
          super();
          sockets.push(this);
        }
      },
      RTCRtpReceiver: { getCapabilities: () => ({ codecs: [] }) },
      MediaStream: class {},
      RTCPeerConnection: function () {
        return media;
      },
    });

    const room = new Room();
    t.after(() => room.disconnect());
    await room.connect('test');
    const [first] = sockets;
    first.open();
    first.receive('peer-joined');
    media.changeState('connected');
    if (timing === 'before') first.drop();
    media.changeState('failed');
    if (timing === 'after') first.drop();

    t.mock.timers.tick(1000);
    const [, pending] = sockets;
    assert.ok(pending);
    t.mock.timers.tick(3000);
    assert.equal(sockets.length, 2);
    assert.equal(pending.readyState, 0);

    pending.open();
    pending.receive('peer-joined');
    assert.deepEqual(
      pending.sent.map(({ type }) => type),
      ['ice-restart-probe'],
    );
    assert.equal(media.restarts, 0);
    pending.receive('ice-restart-ready');
    pending.receive('ice-restart-ready');
    await Promise.resolve();
    assert.equal(media.restarts, 1);
    assert.deepEqual(pending.sent.at(-1), {
      senderId: room.localParticipant.identity,
      type: 'description',
      description: { type: 'offer' },
    });
  });
}
