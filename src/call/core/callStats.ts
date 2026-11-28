import { logDiagnostic, shortId } from './diagnostics';

// Every few seconds, one log line that says where each video and sound stops:
// at the encoder (encoded 0), on the way (packets 0), or at the decoder
// (packets but decoded 0). Counters are the change since the last line, so a
// stall reads as 0 instead of a number that merely stops growing.
// https://www.w3.org/TR/webrtc-stats/
const STATS_INTERVAL_MS = 5_000;

type Report = Record<string, unknown> & { id: string; type: string };

export type StatsLabels = {
  // Which of our sources a sending line carries (camera, screen_share, ...).
  sourceOfMid: (mid: string) => string | undefined;
  // Where their track is shown (camera, screen, or not shown at all).
  labelRemoteTrack: (trackId: string) => string;
};

const toKbps = (bytes: number) => Math.round((bytes * 8) / STATS_INTERVAL_MS);

export const startStatsSampler = (
  connection: RTCPeerConnection,
  labels: StatsLabels,
) => {
  let previous = new Map<string, Record<string, number>>();

  const sample = async () => {
    if (connection.connectionState === 'new') return;
    const stats = await connection.getStats();
    const next = new Map<string, Record<string, number>>();
    const report = (id: unknown) =>
      typeof id === 'string'
        ? (stats.get(id) as Report | undefined)
        : undefined;
    // The change of a counter since the last sample (the value itself on
    // the first one).
    const delta = (current: Report, key: string) => {
      const value = Number(current[key] ?? 0);
      next.set(current.id, { ...next.get(current.id), [key]: value });
      return value - (previous.get(current.id)?.[key] ?? 0);
    };
    const codecOf = (current: Report) =>
      String(report(current.codecId)?.mimeType ?? '-').replace(/^\w+\//, '');
    const sizeOf = (current: Report) =>
      current.frameWidth ? `${current.frameWidth}x${current.frameHeight}` : '-';

    const outgoing: unknown[] = [];
    const incoming: unknown[] = [];
    let path: unknown = null;
    for (const current of stats.values() as Iterable<Report>) {
      const mid = String(current.mid ?? '');
      if (current.type === 'outbound-rtp') {
        const base = {
          source: labels.sourceOfMid(mid) ?? `mid ${mid}`,
          codec: codecOf(current),
          kbps: toKbps(delta(current, 'bytesSent')),
        };
        if (current.kind === 'audio') outgoing.push(base);
        else
          outgoing.push({
            ...base,
            encoder: current.encoderImplementation,
            hardware: current.powerEfficientEncoder,
            encoded: delta(current, 'framesEncoded'),
            size: sizeOf(current),
            fps: current.framesPerSecond ?? 0,
            limit: current.qualityLimitationReason,
            active: current.active,
          });
      } else if (current.type === 'inbound-rtp') {
        const base = {
          shownAs: labels.labelRemoteTrack(String(current.trackIdentifier)),
          track: shortId(String(current.trackIdentifier)),
          mid,
          codec: codecOf(current),
          kbps: toKbps(delta(current, 'bytesReceived')),
          packets: delta(current, 'packetsReceived'),
          lost: delta(current, 'packetsLost'),
        };
        if (current.kind === 'audio') incoming.push(base);
        else
          incoming.push({
            ...base,
            decoder: current.decoderImplementation,
            hardware: current.powerEfficientDecoder,
            decoded: delta(current, 'framesDecoded'),
            dropped: delta(current, 'framesDropped'),
            keyframes: delta(current, 'keyFramesDecoded'),
            freezes: delta(current, 'freezeCount'),
            size: sizeOf(current),
          });
      } else if (current.type === 'transport') {
        // The address pair in use. Only the kind of address is logged
        // (host: same network, srflx: through NAT, relay: via TURN), never
        // the address itself.
        const pair = report(current.selectedCandidatePairId);
        if (!pair) continue;
        const local = report(pair.localCandidateId);
        const remote = report(pair.remoteCandidateId);
        path = {
          local: local?.candidateType,
          remote: remote?.candidateType,
          protocol: local?.protocol,
          relay: local?.relayProtocol,
          network: local?.networkType,
          rttMs: Math.round(Number(pair.currentRoundTripTime ?? 0) * 1000),
          sendKbps: Math.round(
            Number(pair.availableOutgoingBitrate ?? 0) / 1000,
          ),
        };
      }
    }
    previous = next;
    logDiagnostic('call stats', {
      state: connection.connectionState,
      path,
      outgoing,
      incoming,
    });
  };

  const timer = setInterval(
    () => void sample().catch(console.error),
    STATS_INTERVAL_MS,
  );
  return () => clearInterval(timer);
};
