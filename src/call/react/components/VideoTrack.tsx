import { useEffect, useRef, type RefObject } from 'react';
import { useRenderWatch } from '../hooks/internal/useRenderWatch';

type VideoTrackProps = {
  stream: MediaStream | null;
  className: string;
  muted?: boolean;
  // Pass one when the parent also needs the element (e.g. adaptive stream).
  videoRef?: RefObject<HTMLVideoElement | null>;
  // Names a camera video in the diagnostic log when it stops painting.
  watchLabel?: string;
};

// Attaches a MediaStream to a <video>.
export function VideoTrack({
  stream,
  className,
  muted,
  videoRef,
  watchLabel,
}: VideoTrackProps) {
  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? ownRef;
  useRenderWatch(ref, stream, watchLabel);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    return () => {
      video.srcObject = null;
    };
  }, [ref, stream]);

  return (
    <video ref={ref} className={className} autoPlay playsInline muted={muted} />
  );
}
