import {
  isScreenShareSource,
  type PublishedTrack,
  type TrackSource,
} from './LocalParticipant';
import { startStatsSampler } from './callStats';
import { logDiagnostic, shortId } from './diagnostics';
import { applySenderLimits, preferVideoCodecs } from './mediaQuality';
import type { PeerSignal } from './signaling';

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

export type VideoSource = Extract<TrackSource, 'camera' | 'screen_share'>;

type PeerConnectionOptions = {
  localTracks: PublishedTrack[];
  videoCodecs: RTCRtpCodec[];
  // Perfect negotiation needs exactly one side to yield on offer collisions.
  isPolite: boolean;
  sendSignal: (signal: PeerSignal) => void;
  // streamId: the msid the sender put the track in (see screenStreamId).
  onRemoteTrack: (track: MediaStreamTrack, streamId: string) => void;
  // Where their track is shown, for the diagnostic log.
  labelRemoteTrack: (trackId: string) => string;
  onStateChange: (state: RTCPeerConnectionState) => void;
};

// One media connection to the other participant, negotiated with the
// "perfect negotiation" pattern so either side may (re)offer at any time.
// https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation
export class PeerConnection {
  readonly #connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  readonly dataChannel: RTCDataChannel;
  readonly #isPolite: boolean;
  readonly #sendSignal: (signal: PeerSignal) => void;
  #sendCandidate: (signal: PeerSignal) => void;
  readonly #videoCodecs: RTCRtpCodec[];
  #isMakingOffer = false;
  #isIgnoringOffer = false;
  #isSettingRemoteAnswerPending = false;
  // One sender per source, so a shared screen never takes the camera's place.
  readonly #senders = new Map<TrackSource, RTCRtpSender>();
  readonly #outgoingVideoMaxHeights = new Map<VideoSource, number | null>();
  // The screen (and its sound) is sent inside this (empty) stream so the
  // other side can tell it from the camera and mic: its id travels in the SDP
  // as the track's msid.
  // https://www.w3.org/TR/webrtc/#dom-rtcpeerconnection-addtrack
  readonly #screenStream = new MediaStream();
  readonly #stopStats: () => void;

  constructor({
    localTracks,
    videoCodecs,
    isPolite,
    sendSignal,
    onRemoteTrack,
    labelRemoteTrack,
    onStateChange,
  }: PeerConnectionOptions) {
    this.#isPolite = isPolite;
    this.#sendSignal = sendSignal;
    this.#sendCandidate = sendSignal;
    this.#videoCodecs = videoCodecs;

    const connection = this.#connection;
    connection.onnegotiationneeded = () => {
      // Rolling back our first offer can leave ICE gathering stuck with no
      // candidates (crbug.com/591772066, not yet fixed in our Electron). Both
      // sides negotiate as soon as they meet, so the polite side lets the
      // other make the first offer; what it skipped renegotiates once stable.
      if (this.#isPolite && !connection.currentRemoteDescription) return;
      this.#offer();
    };
    connection.onicecandidate = ({ candidate }) =>
      this.#sendCandidate({
        type: 'candidate',
        candidate: candidate?.toJSON() ?? null,
      });
    connection.ontrack = ({ track, streams }) =>
      onRemoteTrack(track, streams[0]?.id ?? '');
    connection.onconnectionstatechange = () => {
      logDiagnostic('connection', { state: connection.connectionState });
      if (this.isConnected) this.#applyAllSenderLimits();
      onStateChange(connection.connectionState);
    };

    // A track turned on mid-call renegotiates; its new sender needs limits too.
    connection.onsignalingstatechange = () => {
      if (connection.signalingState === 'stable') this.#logTransceivers();
      if (connection.signalingState === 'stable' && this.isConnected)
        this.#applyAllSenderLimits();
    };
    connection.oniceconnectionstatechange = () =>
      logDiagnostic('ice', { state: connection.iceConnectionState });
    connection.onicegatheringstatechange = () =>
      logDiagnostic('ice', { gathering: connection.iceGatheringState });
    connection.onicecandidateerror = ({ errorCode }) =>
      logDiagnostic('ice', { event: 'candidate error', errorCode });
    this.#stopStats = startStatsSampler(connection, {
      sourceOfMid: (mid) => this.#sourceOfMid(mid),
      labelRemoteTrack,
    });

    // Both sides open the same pre-agreed channel, so the connection comes up
    // (and negotiation starts) even while neither camera nor mic is on.
    // https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/createDataChannel#negotiated
    this.dataChannel = connection.createDataChannel('sailus', {
      negotiated: true,
      id: 0,
    });
    for (const { source, track } of localTracks)
      this.setLocalTrack(source, track);
  }

  get screenStreamId() {
    return this.#screenStream.id;
  }

  get connectionState() {
    return this.#connection.connectionState;
  }

  get isConnected() {
    return this.connectionState === 'connected';
  }

  async receiveSignal(signal: PeerSignal, reply = this.#sendSignal) {
    try {
      if (signal.type === 'description')
        await this.#receiveDescription(signal.description, reply);
      else await this.#receiveCandidate(signal.candidate);
    } catch (error) {
      logDiagnostic('negotiation', {
        event: 'receive failed',
        message:
          signal.type === 'description' ? signal.description.type : signal.type,
        signalingState: this.#connection.signalingState,
      });
      console.error(error);
    }
  }

  // The track's own settings changed (e.g. the screen share quality), so the
  // encoder limits derived from them are applied again. Nothing is renegotiated.
  refreshSenderLimits(source: TrackSource) {
    this.#applySenderLimits(source);
  }

  // Send no more pixels than the other side can show.
  limitOutgoingVideo(source: VideoSource, maxHeight: number | null) {
    this.#outgoingVideoMaxHeights.set(source, maxHeight);
    this.#applySenderLimits(source);
  }

  // A source that already has a sender is swapped in place (no renegotiation),
  // including a screen share restarted after being stopped. Otherwise addTrack
  // reuses a receive-only transceiver their track created, if any, so turning
  // a camera on never adds a needless video line.
  // https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpSender/replaceTrack
  setLocalTrack(source: TrackSource, track: MediaStreamTrack) {
    const sender = this.#senders.get(source);
    if (sender) {
      sender
        .replaceTrack(track)
        .then(() => this.#applySenderLimits(source))
        .catch(console.error);
      return;
    }
    const streams = isScreenShareSource(source) ? [this.#screenStream] : [];
    this.#senders.set(source, this.#connection.addTrack(track, ...streams));
    // Before the offer that onnegotiationneeded creates for this track.
    preferVideoCodecs(this.#connection, this.#videoCodecs);
  }

  // Sends nothing on that line but keeps it, so sharing again needs no new
  // negotiation. The other side learns it stopped through 'device-state'.
  removeLocalTrack(source: TrackSource) {
    this.#senders.get(source)?.replaceTrack(null).catch(console.error);
  }

  // New ICE credentials and candidates, so a path that changed (another
  // network, a new address) can be found. The offer it causes goes out
  // through onnegotiationneeded, which fires only once signaling is stable.
  // An earlier offer that got no answer keeps it at 'have-local-offer', so
  // the new offer is made here instead.
  // https://w3c.github.io/webrtc-pc/#dom-rtcpeerconnection-restartice
  restartIce() {
    logDiagnostic('connection', {
      event: 'restarting ice',
      signalingState: this.#connection.signalingState,
    });
    this.#connection.restartIce();
    if (this.#connection.signalingState === 'have-local-offer')
      void this.#offer();
  }

  close() {
    this.#stopStats();
    this.#connection.close();
  }

  #applySenderLimits(source: TrackSource) {
    const sender = this.#senders.get(source);
    if (!sender || !this.isConnected) return;
    const maxHeight =
      source === 'camera' || source === 'screen_share'
        ? (this.#outgoingVideoMaxHeights.get(source) ?? null)
        : null;
    void applySenderLimits(sender, isScreenShareSource(source), maxHeight);
  }

  // #senders is the one record of which source each sender carries.
  #sourceOfSender(sender: RTCRtpSender) {
    return [...this.#senders].find(
      ([, candidate]) => candidate === sender,
    )?.[0];
  }

  #sourceOfMid(mid: string) {
    const transceiver = this.#connection
      .getTransceivers()
      .find((candidate) => candidate.mid === mid);
    return transceiver && this.#sourceOfSender(transceiver.sender);
  }

  // After every negotiation: which line carries what in each direction.
  // A camera that disappears after a screen share starts shows up here as
  // a line whose direction or contents changed.
  #logTransceivers() {
    const lines = this.#connection.getTransceivers().map((transceiver) => {
      const { sender, receiver } = transceiver;
      return {
        mid: transceiver.mid,
        kind: receiver.track.kind,
        direction: transceiver.currentDirection,
        sends: this.#sourceOfSender(sender) ?? null,
        sendTrack: sender.track
          ? `${sender.track.readyState}${sender.track.muted ? ' muted' : ''}`
          : null,
        receives: shortId(receiver.track.id),
      };
    });
    logDiagnostic('negotiation', { stable: lines });
  }

  #applyAllSenderLimits() {
    for (const source of this.#senders.keys()) this.#applySenderLimits(source);
  }

  async #offer() {
    try {
      this.#isMakingOffer = true;
      await this.#setLocalDescription(this.#sendSignal);
    } catch (error) {
      logDiagnostic('negotiation', {
        event: 'offer failed',
        signalingState: this.#connection.signalingState,
      });
      console.error(error);
    } finally {
      this.#isMakingOffer = false;
    }
  }

  async #receiveDescription(
    description: RTCSessionDescriptionInit,
    reply: (signal: PeerSignal) => void,
  ) {
    const isReadyForOffer =
      !this.#isMakingOffer &&
      (this.#connection.signalingState === 'stable' ||
        this.#isSettingRemoteAnswerPending);
    const isOfferCollision = description.type === 'offer' && !isReadyForOffer;

    this.#isIgnoringOffer = !this.#isPolite && isOfferCollision;
    logDiagnostic('negotiation', {
      received: description.type,
      ignored: this.#isIgnoringOffer,
    });
    if (this.#isIgnoringOffer) return;

    this.#isSettingRemoteAnswerPending = description.type === 'answer';
    await this.#connection.setRemoteDescription(description);
    this.#isSettingRemoteAnswerPending = false;

    if (description.type === 'offer') await this.#setLocalDescription(reply);
  }

  async #receiveCandidate(candidate: RTCIceCandidateInit | null) {
    try {
      await this.#connection.addIceCandidate(candidate ?? undefined);
    } catch (error) {
      // Candidates for an offer we ignored are expected to fail.
      if (!this.#isIgnoringOffer) throw error;
    }
  }

  async #setLocalDescription(send: (signal: PeerSignal) => void) {
    this.#sendCandidate = send;
    await this.#connection.setLocalDescription();
    send({
      type: 'description',
      description: this.#connection.localDescription!.toJSON(),
    });
  }
}
