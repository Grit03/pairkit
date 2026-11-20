import { applySenderLimits, preferVideoCodecs } from './mediaQuality';
import type { SignalPayload } from './signaling';

// STUN finds the public address (direct P2P). TURN relays media when P2P is
// blocked (symmetric NAT, strict firewalls), so it is added only when configured.
// https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/RTCPeerConnection#iceservers
// ponytail: TURN credentials are baked into the build. Have the signaling
// server hand out short-lived credentials before shipping publicly.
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
  localStream: MediaStream;
  videoCodecs: RTCRtpCodec[];
  // Perfect negotiation needs exactly one side to yield on offer collisions.
  isPolite: boolean;
  sendSignal: (signal: PeerSignal) => void;
  onRemoteStream: (stream: MediaStream) => void;
  onStateChange: (state: RTCPeerConnectionState) => void;
};

// One media connection to the other participant, negotiated with the
// "perfect negotiation" pattern so either side may (re)offer at any time.
// https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation
export class PeerConnection {
  readonly #connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  readonly #isPolite: boolean;
  readonly #sendSignal: (signal: PeerSignal) => void;
  #isMakingOffer = false;
  #isIgnoringOffer = false;
  #isSettingRemoteAnswerPending = false;
  #outgoingVideoMaxHeight: number | null = null;

  constructor({
    localStream,
    videoCodecs,
    isPolite,
    sendSignal,
    onRemoteStream,
    onStateChange,
  }: PeerConnectionOptions) {
    this.#isPolite = isPolite;
    this.#sendSignal = sendSignal;

    const connection = this.#connection;
    connection.onnegotiationneeded = () => this.#offer();
    connection.onicecandidate = ({ candidate }) =>
      sendSignal({ type: 'candidate', candidate: candidate?.toJSON() ?? null });
    connection.ontrack = ({ streams }) => onRemoteStream(streams[0]);
    connection.onconnectionstatechange = () => {
      if (this.isConnected)
        applySenderLimits(connection, this.#outgoingVideoMaxHeight);
      onStateChange(connection.connectionState);
    };

    for (const track of localStream.getTracks())
      connection.addTrack(track, localStream);
    // Before the first offer, which onnegotiationneeded creates.
    preferVideoCodecs(connection, videoCodecs);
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
