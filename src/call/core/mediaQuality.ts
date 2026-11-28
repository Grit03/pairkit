// Video quality vs. CPU/network. Measured on an M-series Mac before this file:
// VP8 in software (libvpx), capped at 2 Mbps, downscaled to 960x540.

// Ceiling only. Congestion control still lowers it on a weak network.
// https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpSender/setParameters
const VIDEO_MAX_BITRATE_BPS = 4_000_000;
const VIDEO_MAX_FRAMERATE = 30;
const VIDEO_MIN_BITRATE_BPS = 300_000;
const AUXILIARY_CODEC_PATTERN = /rtx|red|ulpfec|flexfec/;
// Opus runs at about 32 kbps unless told otherwise: fine for a voice, thin
// for music or a video's soundtrack. 96 kbps is a common high-quality music
// rate for mono Opus. maxBitrate alone raises the encoder's target
// (no SDP change needed; measured in this Electron: 32 -> 129 kbps at 128k).
const SCREEN_SHARE_AUDIO_MAX_BITRATE_BPS = 96_000;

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

// What the shared screen mostly shows. The mode itself is set as the
// track's content hint (which tells the encoder what to protect) and read
// back from it, so the names are the hint's own.
// https://www.w3.org/TR/mst-content-hint/
export const SCREEN_SHARE_MODES = ['text', 'motion'] as const;
export type ScreenShareMode = (typeof SCREEN_SHARE_MODES)[number];

// Sharing code and documents is the common case.
export const DEFAULT_SCREEN_SHARE_MODE: ScreenShareMode = 'text';

export const isScreenShareMode = (value: unknown): value is ScreenShareMode =>
  SCREEN_SHARE_MODES.some((mode) => mode === value);

type ScreenSharePreset = {
  maxWidth: number;
  maxHeight: number;
  maxFramerate: number;
  maxBitrate: number;
  // What the encoder gives up first when the network or CPU can't keep up.
  // https://w3c.github.io/webrtc-pc/#dom-rtcdegradationpreference
  degradationPreference: RTCDegradationPreference;
};

// Bitrates follow common screen share presets (1080p at 15 fps: 2.5 Mbps,
// at 30 fps: 5 Mbps). 'text' goes up to 1440p so a 2560x1440 monitor is sent
// at 1:1 and small type stays sharp; documents and code change rarely, so
// 15 fps is plenty and keeps CPU low. Under pressure it drops frames, never
// pixels (maintain-resolution), so text never turns to mush.
// 'motion' (video, animations) trades the other way.
export const SCREEN_SHARE_PRESETS: Record<ScreenShareMode, ScreenSharePreset> =
  {
    text: {
      maxWidth: 2560,
      maxHeight: 1440,
      maxFramerate: 15,
      maxBitrate: 3_500_000,
      degradationPreference: 'maintain-resolution',
    },
    motion: {
      maxWidth: 1920,
      maxHeight: 1080,
      maxFramerate: 30,
      maxBitrate: 5_000_000,
      degradationPreference: 'maintain-framerate',
    },
  };

export const getScreenShareMode = ({
  contentHint,
}: MediaStreamTrack): ScreenShareMode =>
  isScreenShareMode(contentHint) ? contentHint : DEFAULT_SCREEN_SHARE_MODE;

// How much to shrink so the peer gets no more rows than it shows.
const getDownscale = (
  track: MediaStreamTrack,
  receiverMaxHeight: number | null,
) => {
  const captureHeight = track.getSettings().height ?? 0;
  return receiverMaxHeight ? Math.max(captureHeight / receiverMaxHeight, 1) : 1;
};

// Fresh parameters each call: setParameters only accepts the transactionId
// of the latest getParameters.
const buildParameters = (
  sender: RTCRtpSender,
  track: MediaStreamTrack,
  isScreenShare: boolean,
  receiverMaxHeight: number | null,
  withDegradationPreference: boolean,
) => {
  const parameters = sender.getParameters();
  const [encoding] = parameters.encodings;
  if (!encoding) return null;

  if (track.kind === 'audio') {
    // Under congestion, keep the voice: a blurry face is fine, broken audio is not.
    encoding.priority = 'high';
    encoding.networkPriority = 'high';
    if (isScreenShare) encoding.maxBitrate = SCREEN_SHARE_AUDIO_MAX_BITRATE_BPS;
    return parameters;
  }

  // Same approach as MDN's setParameters example (scaleResolutionDownBy >= 1).
  const scale = getDownscale(track, receiverMaxHeight);
  const preset = isScreenShare
    ? SCREEN_SHARE_PRESETS[getScreenShareMode(track)]
    : null;
  encoding.scaleResolutionDownBy = scale;
  // Bitrate needs scale with pixel count (width x height).
  encoding.maxBitrate = Math.max(
    Math.round((preset?.maxBitrate ?? VIDEO_MAX_BITRATE_BPS) / scale ** 2),
    VIDEO_MIN_BITRATE_BPS,
  );
  encoding.maxFramerate = preset?.maxFramerate ?? VIDEO_MAX_FRAMERATE;
  if (preset) {
    // The shared screen is what both people are looking at.
    encoding.priority = 'high';
    if (withDegradationPreference)
      parameters.degradationPreference = preset.degradationPreference;
  }
  return parameters;
};

// Must run after negotiation: encodings are empty before that.
// isScreenShare: the track is the shared screen or its sound.
// receiverMaxHeight: how tall the peer actually shows this video (null = full).
// Sending 1080p into a 360px mini window wastes bandwidth and both CPUs.
export const applySenderLimits = async (
  sender: RTCRtpSender,
  isScreenShare: boolean,
  receiverMaxHeight: number | null,
) => {
  const track = sender.track;
  if (!track) return;
  const build = (withDegradationPreference: boolean) =>
    buildParameters(
      sender,
      track,
      isScreenShare,
      receiverMaxHeight,
      withDegradationPreference,
    );
  const parameters = build(true);
  if (!parameters) return;
  try {
    await sender.setParameters(parameters);
  } catch (error) {
    // A browser that can't change degradationPreference still gets the rest;
    // the track's contentHint alone already picks the same trade-off.
    if (!parameters.degradationPreference) return console.error(error);
    const fallback = build(false);
    if (fallback) await sender.setParameters(fallback).catch(console.error);
  }
};
