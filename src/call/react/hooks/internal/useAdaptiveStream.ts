import { useEffect, type RefObject } from 'react';
import type { VideoSource } from '../../../core/PeerConnection';
import type { RemoteParticipant } from '../../../core/RemoteParticipant';

// Same idea as LiveKit's RemoteVideoTrack adaptiveStream: watch the <video>
// element's size, multiply by pixel density, debounce, and tell the sender.
const RESIZE_DEBOUNCE_MS = 100;
const FALLBACK_ASPECT_RATIO = 16 / 9;

// object-fit: cover (camera) scales the video until it fills the box, so a
// box wider than the video needs more video height than the box is tall.
// object-fit: contain (shared screen) fits it whole, so it needs less.
const getNeededVideoHeight = (video: HTMLVideoElement, source: VideoSource) => {
  const aspectRatio = video.videoWidth
    ? video.videoWidth / video.videoHeight
    : FALLBACK_ASPECT_RATIO;
  const widthBoundHeight = video.clientWidth / aspectRatio;
  const shownHeight =
    source === 'screen_share'
      ? Math.min(video.clientHeight, widthBoundHeight)
      : Math.max(video.clientHeight, widthBoundHeight);
  return Math.round(shownHeight * window.devicePixelRatio);
};

export const useAdaptiveStream = (
  videoRef: RefObject<HTMLVideoElement | null>,
  participant: RemoteParticipant | null,
  source: VideoSource,
) => {
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !participant) return;

    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const reportSize = () =>
      participant.setDisplayedVideoHeight(
        source,
        getNeededVideoHeight(video, source),
      );
    const scheduleReport = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(reportSize, RESIZE_DEBOUNCE_MS);
    };
    const observer = new ResizeObserver(scheduleReport);
    observer.observe(video);
    // The box can stay the same while the video's own shape changes (a
    // shared window was resized, or the first frame arrived).
    // https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/resize_event
    video.addEventListener('resize', scheduleReport);

    return () => {
      clearTimeout(debounceTimer);
      observer.disconnect();
      video.removeEventListener('resize', scheduleReport);
    };
  }, [videoRef, participant, source]);
};
