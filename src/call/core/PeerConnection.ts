import { applySenderLimits, preferVideoCodecs } from './mediaQuality';
import type { SignalPayload } from './signaling';

// STUN finds the public address (direct P2P). TURN relays media when P2P is
// blocked (symmetric NAT, strict firewalls), so it is added only when configured.
// https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/RTCPeerConnection#iceservers
// TURN credentials are baked into the build. Have the signaling server hand
// out short-lived credentials before shipping publicly.
const { VITE_TURN_URLS, VITE_TURN_USERNAME, VITE_TURN_CREDENTIAL } = import.meta
  .env;
const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  ...(VITE_TURN_URLS
    ? [
        {
          urls: VITE_TURN_URLS.split(','),
          username: VITE_TURN_USERNAME,
          credential: VITE_TURN_CREDENTIAL,
        },
      ]
    : []),
];

export type PeerSignal = Extract<
  SignalPayload,
  { type: 'description' | 'candidate' }
>;

type PeerConnectionOptions = {
  localTracks: MediaStreamTrack[];
  videoCodecs: RTCRtpCodec[];
  // Perfect negotiation needs exactly one side to yield on offer collisions.
  isPolite: boolean;
  sendSignal: (signal: PeerSignal) => void;
  onRemoteTrack: (track: MediaStreamTrack) => void;
  onStateChange: (state: RTCPeerConnectionState) => void;
};

// One media connection to the other participant, negotiated with the
// "perfect negotiation" pattern so either side may (re)offer at any time.
// https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation
export class PeerConnection {
  readonly #connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  readonly #isPolite: boolean;
  readonly #sendSignal: (signal: PeerSignal) => void;
  readonly #videoCodecs: RTCRtpCodec[];
  #isMakingOffer = false;
  #isIgnoringOffer = false;
  #isSettingRemoteAnswerPending = false;
  #outgoingVideoMaxHeight: number | null = null;

  constructor({
    localTracks,
    videoCodecs,
    isPolite,
    sendSignal,
    onRemoteTrack,
    onStateChange,
  }: PeerConnectionOptions) {
    this.#isPolite = isPolite;
    this.#sendSignal = sendSignal;
    this.#videoCodecs = videoCodecs;

    const connection = this.#connection;
    connection.onnegotiationneeded = () => this.#offer();
    connection.onicecandidate = ({ candidate }) =>
      sendSignal({ type: 'candidate', candidate: candidate?.toJSON() ?? null });
    connection.ontrack = ({ track }) => onRemoteTrack(track);
    connection.onconnectionstatechange = () => {
      if (this.isConnected)
        applySenderLimits(connection, this.#outgoingVideoMaxHeight);
      onStateChange(connection.connectionState);
    };

    // A track turned on mid-call renegotiates; its new sender needs limits too.
    connection.onsignalingstatechange = () => {
      if (connection.signalingState === 'stable' && this.isConnected)
        applySenderLimits(connection, this.#outgoingVideoMaxHeight);
    };

    // Both sides open the same pre-agreed channel, so the connection comes up
    // (and negotiation starts) even while neither camera nor mic is on.
    // https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/createDataChannel#negotiated
    connection.createDataChannel('pairkit', { negotiated: true, id: 0 });
    for (const track of localTracks) this.setLocalTrack(track);
  }

  get isConnected() {
    return this.#connection.connectionState === 'connected';
  }

  async receiveSignal(signal: PeerSignal) {
    try {
      if (signal.type === 'description')
        await this.#receiveDescription(signal.description);
      else await this.#receiveCandidate(signal.candidate);
    } catch (error) {
      console.error(error);
    }
  }

  // Send no more pixels than the other side can show.
  limitOutgoingVideo(maxHeight: number | null) {
    this.#outgoingVideoMaxHeight = maxHeight;
    if (this.isConnected) applySenderLimits(this.#connection, maxHeight);
  }

  // A new device for an existing sender is swapped in place (no renegotiation).
  // Otherwise addTrack reuses the receive-only transceiver their track
  // created, if any, so turning a camera on never adds a second video line.
  // https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpSender/replaceTrack
  setLocalTrack(track: MediaStreamTrack) {
    const connection = this.#connection;
    const sender = connection
      .getSenders()
      .find((current) => current.track?.kind === track.kind);
    if (sender) {
      sender
        .replaceTrack(track)
        .then(() => {
          if (this.isConnected)
            applySenderLimits(connection, this.#outgoingVideoMaxHeight);
        })
        .catch(console.error);
      return;
    }
    connection.addTrack(track);
    // Before the offer that onnegotiationneeded creates for this track.
    preferVideoCodecs(connection, this.#videoCodecs);
  }

  close() {
    this.#connection.close();
  }

  async #offer() {
    try {
      this.#isMakingOffer = true;
      await this.#connection.setLocalDescription();
      this.#sendLocalDescription();
    } catch (error) {
      console.error(error);
    } finally {
      this.#isMakingOffer = false;
    }
  }

  async #receiveDescription(description: RTCSessionDescriptionInit) {
    const isReadyForOffer =
      !this.#isMakingOffer &&
      (this.#connection.signalingState === 'stable' ||
        this.#isSettingRemoteAnswerPending);
    const isOfferCollision = description.type === 'offer' && !isReadyForOffer;

    this.#isIgnoringOffer = !this.#isPolite && isOfferCollision;
    if (this.#isIgnoringOffer) return;

    this.#isSettingRemoteAnswerPending = description.type === 'answer';
    await this.#connection.setRemoteDescription(description);
    this.#isSettingRemoteAnswerPending = false;

    if (description.type === 'offer') {
      await this.#connection.setLocalDescription();
      this.#sendLocalDescription();
    }
  }

  async #receiveCandidate(candidate: RTCIceCandidateInit | null) {
    try {
      await this.#connection.addIceCandidate(candidate ?? undefined);
    } catch (error) {
      // Candidates for an offer we ignored are expected to fail.
      if (!this.#isIgnoringOffer) throw error;
    }
  }

  #sendLocalDescription() {
    this.#sendSignal({
      type: 'description',
      description: this.#connection.localDescription!.toJSON(),
    });
  }
}
