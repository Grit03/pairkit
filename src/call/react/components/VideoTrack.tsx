import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { watchPainting } from '../../core/paintedFrames';

type VideoTrackProps = {
  stream: MediaStream | null;
  className: string;
  muted?: boolean;
  // 0 to 1, for a video whose sound plays (their camera, with their voice).
  volume?: number;
  // Pass one when the parent also needs the element (e.g. adaptive stream).
  videoRef?: RefObject<HTMLVideoElement | null>;
  // Names this video in the call stats' painted-frame counts.
  watchLabel?: string;
};

// Attaches a MediaStream to a <video>.
export function VideoTrack({
  stream,
  className,
  muted,
  volume,
  videoRef,
  watchLabel,
}: VideoTrackProps) {
  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? ownRef;

  // A callback ref with a cleanup (React 19): the element is watched exactly
  // while it is mounted, with no effect or timer of its own.
  // https://react.dev/reference/react-dom/components/common#ref-callback
  const attachVideo = useCallback(
    (video: HTMLVideoElement | null) => {
      if (!video) return;
      ref.current = video;
      const unwatch = watchLabel ? watchPainting(video, watchLabel) : null;
      return () => {
        ref.current = null;
        unwatch?.();
      };
    },
    [ref, watchLabel],
  );

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    return () => {
      video.srcObject = null;
    };
  }, [ref, stream]);

  useEffect(() => {
    const video = ref.current;
    if (video && volume !== undefined) video.volume = volume;
  }, [ref, volume]);

  return (
    <video
      ref={attachVideo}
      className={className}
      autoPlay
      playsInline
      muted={muted}
    />
  );
}
