// Whether a <video> actually shows frames: the last step after capture,
// network and decoder, which WebRTC's own stats cannot see. The call stats
// line reports, per watched video, how many frames it showed since the line
// before (0 while a camera is on and the window is visible means a painting
// problem, not a network one).
// https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/getVideoPlaybackQuality

// The watched elements and the name they go by in the log.
const watchedVideos = new Map<HTMLVideoElement, string>();

// Call when the element mounts; call the returned function when it unmounts.
export const watchPainting = (video: HTMLVideoElement, label: string) => {
  watchedVideos.set(video, label);
  return () => {
    watchedVideos.delete(video);
  };
};

// Keyed by element, so a <video> that was replaced starts again from 0
// instead of being compared with the old one's total.
export type PaintSnapshot = ReadonlyMap<
  HTMLVideoElement,
  { label: string; frames: number }
>;

export const readPaintedFrames = (): PaintSnapshot =>
  new Map(
    [...watchedVideos].map(([video, label]) => [
      video,
      { label, frames: video.getVideoPlaybackQuality().totalVideoFrames },
    ]),
  );

// Frames shown since the previous snapshot, by label.
export const summarizePainting = (
  current: PaintSnapshot,
  previous: PaintSnapshot | null,
) =>
  Object.fromEntries(
    [...current].map(([video, { label, frames }]) => [
      label,
      frames - (previous?.get(video)?.frames ?? 0),
    ]),
  );
