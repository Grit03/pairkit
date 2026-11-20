import { PeerConnection } from './PeerConnection';
import type { SignalPayload } from './signaling';

type RemoteParticipantOptions = {
  identity: string;
  localStream: MediaStream;
  videoCodecs: RTCRtpCodec[];
  isPolite: boolean;
  sendSignal: (payload: SignalPayload) => void;
  onTrackSubscribed: (stream: MediaStream) => void;
  onConnectionStateChanged: (state: RTCPeerConnectionState) => void;
};

// The other person in the 1:1 call and the media connection to them.
export class RemoteParticipant {
  readonly identity: string;
  readonly #connection: PeerConnection;
  readonly #sendSignal: (payload: SignalPayload) => void;
  #stream: MediaStream | null = null;
  #connectionState: RTCPeerConnectionState = 'new';
  #displayedVideoHeight: number | null = null;

  constructor({
    identity,
    localStream,
    videoCodecs,
    isPolite,
    sendSignal,
    onTrackSubscribed,
    onConnectionStateChanged,
  }: RemoteParticipantOptions) {
    this.identity = identity;
    this.#sendSignal = sendSignal;
    this.#connection = new PeerConnection({
      localStream,
      videoCodecs,
      isPolite,
      sendSignal,
      onRemoteStream: (stream) => {
        this.#stream = stream;
        onTrackSubscribed(stream);
      },
      onStateChange: (state) => {
        this.#connectionState = state;
        // A fresh connection has not heard our size request yet.
        if (state === 'connected') this.#sendDisplayedVideoHeight();
        onConnectionStateChanged(state);
      },
    });
  }

  get stream() {
    return this.#stream;
  }

  get connectionState() {
    return this.#connectionState;
  }

  // Adaptive stream (like LiveKit's): tell them how tall we actually show
  // their video so they never send more pixels than we can display.
  setDisplayedVideoHeight(height: number) {
    if (height === this.#displayedVideoHeight) return;
    this.#displayedVideoHeight = height;
    this.#sendDisplayedVideoHeight();
  }

  handleSignal(payload: SignalPayload) {
    switch (payload.type) {
      case 'description':
      case 'candidate':
        return void this.#connection.receiveSignal(payload);
      case 'video-request':
        return this.#connection.limitOutgoingVideo(payload.maxHeight);
    }
  }

  close() {
    this.#connection.close();
  }

  #sendDisplayedVideoHeight() {
    if (this.#connectionState !== 'connected') return;
    this.#sendSignal({
      type: 'video-request',
      maxHeight: this.#displayedVideoHeight,
    });
  }
}
