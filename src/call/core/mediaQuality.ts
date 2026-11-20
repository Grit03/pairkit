// Video quality vs. CPU/network. Measured on an M-series Mac before this file:
// VP8 in software (libvpx), capped at 2 Mbps, downscaled to 960x540.

// Ceiling only. Congestion control still lowers it on a weak network.
// https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpSender/setParameters
const VIDEO_MAX_BITRATE_BPS = 4_000_000;
const VIDEO_MAX_FRAMERATE = 30;
const VIDEO_MIN_BITRATE_BPS = 300_000;
const AUXILIARY_CODEC_PATTERN = /rtx|red|ulpfec|flexfec/;

const isHardwareEncodable = async (mimeType: string) => {
  // https://developer.mozilla.org/en-US/docs/Web/API/MediaCapabilities/encodingInfo
  const { powerEfficient } = await navigator.mediaCapabilities.encodingInfo({
    type: 'webrtc',
    video: {
      contentType: mimeType,
      width: 1920,
      height: 1080,
      bitrate: VIDEO_MAX_BITRATE_BPS,
      framerate: 30,
    },
  });
  return powerEfficient;
};

// Codecs this device encodes in hardware go first (e.g. H.265 on Apple
// silicon): better picture per bit and far less CPU. Negotiation falls back to
// the next codec both peers support, so a peer without H.265 still connects.
const detectPreferredVideoCodecs = async () => {
  const codecs = RTCRtpReceiver.getCapabilities('video')?.codecs ?? [];
  const mimeTypes = [...new Set(codecs.map((codec) => codec.mimeType))].filter(
    (mimeType) => !AUXILIARY_CODEC_PATTERN.test(mimeType),
  );
  const efficiencyResults = await Promise.all(
    mimeTypes.map(isHardwareEncodable),
  );
  const hardwareMimeTypes = new Set(
    mimeTypes.filter((_, index) => efficiencyResults[index]),
  );
  // toSorted is stable: everything else keeps the browser's default order.
  return codecs.toSorted(
    (a, b) =>
      Number(hardwareMimeTypes.has(b.mimeType)) -
      Number(hardwareMimeTypes.has(a.mimeType)),
  );
};

// Hardware support doesn't change while the app runs: detect once.
let preferredVideoCodecs: Promise<RTCRtpCodec[]> | null = null;
export const getPreferredVideoCodecs = () =>
  (preferredVideoCodecs ??= detectPreferredVideoCodecs());

// https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpTransceiver/setCodecPreferences
export const preferVideoCodecs = (
  connection: RTCPeerConnection,
  codecs: RTCRtpCodec[],
) => {
  for (const transceiver of connection.getTransceivers()) {
    // The receiver track always exists, even before we send any video.
    if (transceiver.receiver.track.kind === 'video')
      transceiver.setCodecPreferences(codecs);
  }
};

// Must run after negotiation: encodings are empty before that.
// receiverMaxHeight: how tall the peer actually shows our video (null = full).
// Sending 1080p into a 360px mini window wastes bandwidth and both CPUs.
export const applySenderLimits = async (
  connection: RTCPeerConnection,
  receiverMaxHeight: number | null,
) => {
  for (const sender of connection.getSenders()) {
    if (!sender.track) continue;
    const parameters = sender.getParameters();
    const [encoding] = parameters.encodings;
    if (!encoding) continue;
    if (sender.track.kind === 'video') {
      // Same approach as MDN's setParameters example (scaleResolutionDownBy >= 1).
      const captureHeight = sender.track.getSettings().height ?? 0;
      const scale = receiverMaxHeight
        ? Math.max(captureHeight / receiverMaxHeight, 1)
        : 1;
      encoding.scaleResolutionDownBy = scale;
      // Bitrate needs scale with pixel count (width x height).
      encoding.maxBitrate = Math.max(
        Math.round(VIDEO_MAX_BITRATE_BPS / scale ** 2),
        VIDEO_MIN_BITRATE_BPS,
      );
      encoding.maxFramerate = VIDEO_MAX_FRAMERATE;
    } else {
      // Under congestion, keep the voice: a blurry face is fine, broken audio is not.
      encoding.priority = 'high';
      encoding.networkPriority = 'high';
    }
    await sender.setParameters(parameters).catch(console.error);
  }
};
