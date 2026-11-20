import { useEffect, useRef, type RefObject } from 'react';

type VideoTrackProps = {
  stream: MediaStream | null;
  className: string;
  muted?: boolean;
  // Pass one when the parent also needs the element (e.g. adaptive stream).
  videoRef?: RefObject<HTMLVideoElement | null>;
};

// Attaches a MediaStream to a <video> (LiveKit does this with track.attach/detach).
export function VideoTrack({
  stream,
  className,
  muted,
  videoRef,
}: VideoTrackProps) {
  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? ownRef;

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
