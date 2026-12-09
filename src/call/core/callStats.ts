import { logDiagnostic, shortId } from './diagnostics';
import {
  readPaintedFrames,
  summarizePainting,
  type PaintSnapshot,
} from './paintedFrames';

// Every few seconds, one log line that says where each video and sound stops:
// at the encoder (encoded 0), on the way (packets 0), or at the decoder
// (packets but decoded 0). Counters are the change since the last line, so a
// stall reads as 0 instead of a number that merely stops growing.
// https://www.w3.org/TR/webrtc-stats/
const STATS_INTERVAL_MS = 5_000;

// The reports this file reads, told apart by `type`. Chromium fills in a
// few fields TypeScript's DOM types leave out (marked below).
type OutboundRtpStats = RTCOutboundRtpStreamStats & {
  type: 'outbound-rtp';
  encoderImplementation?: string; // Chromium
  powerEfficientEncoder?: boolean; // Chromium
};
type InboundRtpStats = RTCInboundRtpStreamStats & {
  type: 'inbound-rtp';
  powerEfficientDecoder?: boolean; // Chromium
};
type TransportStats = RTCTransportStats & { type: 'transport' };
type DataChannelStats = RTCStats & {
  type: 'data-channel';
  state: RTCDataChannelState;
  messagesSent: number;
  messagesReceived: number;
};
type CandidatePairStats = RTCIceCandidatePairStats & {
  type: 'candidate-pair';
};
type CandidateStats = RTCStats & {
  type: 'local-candidate' | 'remote-candidate';
  candidateType?: RTCIceCandidateType;
  protocol?: string;
  relayProtocol?: string;
  networkType?: string;
};
type CodecStats = RTCStats & { type: 'codec'; mimeType: string };
type KnownStats =
  | OutboundRtpStats
  | InboundRtpStats
  | TransportStats
  | DataChannelStats
  | CandidatePairStats
  | CandidateStats
  | CodecStats;

export type StatsLabels = {
  // Which of our sources a sending line carries (camera, screen_share, ...).
  sourceOfMid: (mid: string) => string | undefined;
  // Where their track is shown (camera, screen, or not shown at all).
  labelRemoteTrack: (trackId: string) => string;
};

const isType =
  <T extends KnownStats['type']>(type: T) =>
  (entry: KnownStats): entry is Extract<KnownStats, { type: T }> =>
    entry.type === type;

// A counter's change since the previous report (its total on the first).
const changeOf = <T>(
  current: T,
  previous: T | undefined,
  read: (entry: T) => number | undefined,
) => (read(current) ?? 0) - (previous ? (read(previous) ?? 0) : 0);

const toKbps = (bytes: number) => Math.round((bytes * 8) / STATS_INTERVAL_MS);

const sizeOf = ({
  frameWidth,
  frameHeight,
}: OutboundRtpStats | InboundRtpStats) =>
  frameWidth ? `${frameWidth}x${frameHeight}` : '-';

// One summary from two consecutive reports. Pure: the caller keeps the
// previous report.
export const summarizeStats = (
  stats: RTCStatsReport,
  previous: RTCStatsReport | null,
  labels: StatsLabels,
) => {
  // getStats() is typed as a map of any: these are the shapes read below.
  const entries: KnownStats[] = [...stats.values()];
  const find = <T extends KnownStats>(id: string | undefined): T | undefined =>
    id ? stats.get(id) : undefined;
  const before = <T extends KnownStats>(entry: T): T | undefined =>
    previous?.get(entry.id);
  const codecOf = (entry: OutboundRtpStats | InboundRtpStats) =>
    find<CodecStats>(entry.codecId)?.mimeType.replace(/^\w+\//, '') ?? '-';

  const outgoing = entries.filter(isType('outbound-rtp')).map((entry) => {
    const change = (read: (e: OutboundRtpStats) => number | undefined) =>
      changeOf(entry, before(entry), read);
    const line = {
      source: labels.sourceOfMid(entry.mid ?? '') ?? `mid ${entry.mid}`,
      codec: codecOf(entry),
      kbps: toKbps(change((e) => e.bytesSent)),
    };
    if (entry.kind !== 'video') return line;
    return {
      ...line,
      encoder: entry.encoderImplementation,
      hardware: entry.powerEfficientEncoder,
      encoded: change((e) => e.framesEncoded),
      size: sizeOf(entry),
      fps: entry.framesPerSecond ?? 0,
      limit: entry.qualityLimitationReason,
      active: entry.active,
    };
  });

  const incoming = entries.filter(isType('inbound-rtp')).map((entry) => {
    const change = (read: (e: InboundRtpStats) => number | undefined) =>
      changeOf(entry, before(entry), read);
    const line = {
      shownAs: labels.labelRemoteTrack(entry.trackIdentifier),
      track: shortId(entry.trackIdentifier),
      mid: entry.mid,
      codec: codecOf(entry),
      kbps: toKbps(change((e) => e.bytesReceived)),
      packets: change((e) => e.packetsReceived),
      lost: change((e) => e.packetsLost),
    };
    if (entry.kind !== 'video') return line;
    return {
      ...line,
      decoder: entry.decoderImplementation,
      hardware: entry.powerEfficientDecoder,
      decoded: change((e) => e.framesDecoded),
      dropped: change((e) => e.framesDropped),
      keyframes: change((e) => e.keyFramesDecoded),
      freezes: change((e) => e.freezeCount),
      size: sizeOf(entry),
    };
  });

  const channel = entries.find(isType('data-channel'));
  const dataChannel = channel && {
    state: channel.state,
    sent: changeOf(channel, before(channel), (e) => e.messagesSent),
    received: changeOf(channel, before(channel), (e) => e.messagesReceived),
  };
  return { path: describePath(entries, find), outgoing, incoming, dataChannel };
};

// The address pair in use. Only the kind of address is logged (host: same
// network, srflx: through NAT, relay: via TURN), never the address itself.
const describePath = (
  entries: KnownStats[],
  find: <T extends KnownStats>(id: string | undefined) => T | undefined,
) => {
  const transport = entries.find(isType('transport'));
  const pair = find<CandidatePairStats>(transport?.selectedCandidatePairId);
  if (!pair) return null;
  const local = find<CandidateStats>(pair.localCandidateId);
  const remote = find<CandidateStats>(pair.remoteCandidateId);
  return {
    local: local?.candidateType,
    remote: remote?.candidateType,
    selectedPairChanges: transport?.selectedCandidatePairChanges,
    protocol: local?.protocol,
    relay: local?.relayProtocol,
    network: local?.networkType,
    rttMs: Math.round((pair.currentRoundTripTime ?? 0) * 1000),
    sendKbps: Math.round((pair.availableOutgoingBitrate ?? 0) / 1000),
  };
};

type Sample = { stats: RTCStatsReport; painting: PaintSnapshot };

// Logs a summary every STATS_INTERVAL_MS, each one compared with the report
// before it, until the returned function is called (or the connection is
// closed, when getStats() starts to fail).
export const startStatsSampler = (
  connection: RTCPeerConnection,
  labels: StatsLabels,
) => {
  const controller = new AbortController();
  const sampleAfter = (previous: Sample | null) =>
    setTimeout(async () => {
      const stats = await connection.getStats().catch(() => null);
      if (!stats || controller.signal.aborted) return;
      const painting = readPaintedFrames();
      // Nothing to report before the first negotiation.
      if (connection.connectionState !== 'new')
        logDiagnostic('call stats', {
          state: connection.connectionState,
          ...summarizeStats(stats, previous?.stats ?? null, labels),
          painted: summarizePainting(painting, previous?.painting ?? null),
          // A hidden window paints nothing, on purpose.
          visible: document.visibilityState === 'visible',
        });
      sampleAfter({ stats, painting });
    }, STATS_INTERVAL_MS);
  sampleAfter(null);
  return () => controller.abort();
};
