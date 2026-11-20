import { useEffect, type RefObject } from 'react';
import type { RemoteParticipant } from '../../../core/RemoteParticipant';

// Same idea as LiveKit's RemoteVideoTrack adaptiveStream: watch the <video>
// element's size, multiply by pixel density, debounce, and tell the sender.
const RESIZE_DEBOUNCE_MS = 100;
const FALLBACK_ASPECT_RATIO = 16 / 9;

// object-fit: cover scales the video until it fills the box, so a box wider
// than the video needs more video height than the box itself is tall.
const getNeededVideoHeight = (video: HTMLVideoElement) => {
  const aspectRatio = video.videoWidth
    ? video.videoWidth / video.videoHeight
    : FALLBACK_ASPECT_RATIO;
  const coverHeight = Math.max(
    video.clientHeight,
    video.clientWidth / aspectRatio,
  );
  return Math.round(coverHeight * window.devicePixelRatio);
};

export const useAdaptiveStream = (
  videoRef: RefObject<HTMLVideoElement | null>,
  participant: RemoteParticipant | null,
) => {
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !participant) return;

    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const reportSize = () =>
      participant.setDisplayedVideoHeight(getNeededVideoHeight(video));
    const observer = new ResizeObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(reportSize, RESIZE_DEBOUNCE_MS);
    });
    observer.observe(video);

    return () => {
      clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [videoRef, participant]);
};
