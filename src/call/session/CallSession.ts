import { getPreferredVideoCodecs } from './mediaQuality';
import { Peer } from './Peer';
import {
  createSignaling,
  type SignalMessage,
  type SignalPayload,
} from './signaling';

export type CallSessionStatus =
  | 'waiting'
  | RTCPeerConnectionState
  | 'room-full'
  | 'signaling-lost';

type CallSessionListeners = {
  onRemoteStream: (stream: MediaStream | null) => void;
  onStatusChange: (status: CallSessionStatus) => void;
};

// A 1:1 room: finds the other participant through signaling, keeps one Peer
// connected to them, and swaps it when they leave or rejoin.
export class CallSession {
  readonly #myId = crypto.randomUUID();
  readonly #signaling;
  readonly #localStream: MediaStream;
  readonly #listeners: CallSessionListeners;
  #peer: Peer | null = null;
  #remoteId: string | null = null;
  #incomingVideoMaxHeight: number | null = null;
  #isDisposed = false;

  constructor(
    roomCode: string,
    localStream: MediaStream,
    listeners: CallSessionListeners,
  ) {
    this.#signaling = createSignaling(roomCode);
    this.#localStream = localStream;
    this.#listeners = listeners;
    this.#join();
  }

  // How tall we show the other side's video (null = full size).
  requestIncomingVideoHeight(maxHeight: number | null) {
    this.#incomingVideoMaxHeight = maxHeight;
    this.#sendVideoRequest();
  }

  dispose() {
    this.#isDisposed = true;
    this.#send({ type: 'leave' });
    this.#signaling.close();
    this.#peer?.close();
  }

  async #join() {
    const videoCodecs = await getPreferredVideoCodecs();
    if (this.#isDisposed) return;

    this.#listeners.onStatusChange('waiting');
    this.#signaling.subscribe(
      (message) => this.#handleMessage(message, videoCodecs),
      (reason) => {
        if (reason === 'room-full') this.#listeners.onStatusChange('room-full');
        // An established call keeps going: media is P2P, not via the server.
        else if (!this.#peer) this.#listeners.onStatusChange('signaling-lost');
      },
    );
    this.#send({ type: 'join' });
  }

  #handleMessage(message: SignalMessage, videoCodecs: RTCRtpCodec[]) {
    if (message.senderId === this.#myId) return;

    if (message.type === 'join') {
      const isAlreadyConnectedPeer = message.senderId === this.#remoteId;
      if (isAlreadyConnectedPeer) return;
      // ponytail: 1:1 only, a newcomer replaces the current peer.
      this.#disconnectPeer();
      this.#send({ type: 'join' }); // let the newcomer discover us too
      this.#connectPeer(message.senderId, videoCodecs);
      return;
    }

    const isFromCurrentPeer = message.senderId === this.#remoteId;
    if (!this.#peer || !isFromCurrentPeer) return;

    switch (message.type) {
      case 'leave':
        return this.#disconnectPeer();
      case 'video-request':
        return this.#peer.limitOutgoingVideo(message.maxHeight);
      case 'description':
      case 'candidate':
        return void this.#peer.receiveSignal(message);
    }
  }

  #connectPeer(remoteId: string, videoCodecs: RTCRtpCodec[]) {
    this.#remoteId = remoteId;
    this.#peer = new Peer({
      localStream: this.#localStream,
      videoCodecs,
      // Any deterministic tie-break works: both sides compute opposite results.
      isPolite: this.#myId > remoteId,
      sendSignal: (signal) => this.#send(signal),
      onRemoteStream: this.#listeners.onRemoteStream,
      onStateChange: (state) => {
        this.#listeners.onStatusChange(state);
        // A fresh connection has forgotten our earlier request.
        if (state === 'connected') this.#sendVideoRequest();
      },
    });
  }

  #disconnectPeer() {
    this.#peer?.close();
    this.#peer = null;
    this.#remoteId = null;
    this.#listeners.onRemoteStream(null);
    this.#listeners.onStatusChange('waiting');
  }

  #sendVideoRequest() {
    if (this.#peer)
      this.#send({
        type: 'video-request',
        maxHeight: this.#incomingVideoMaxHeight,
      });
  }

  #send(payload: SignalPayload) {
    this.#signaling.send({ ...payload, senderId: this.#myId });
  }
}
