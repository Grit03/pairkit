import { useEffect, type RefObject } from 'react';
import { logDiagnostic, shortId } from '../../../core/diagnostics';

const CHECK_INTERVAL_MS = 5_000;

// Whether a <video> actually paints frames: the last step after capture,
// network and decoder, and the one the call stats cannot see. Logged only
// when it changes (painting -> stalled and back).
// Cameras only: a shared screen gets no new frame while nothing on it
// moves, so a still screen would read as stalled.
// https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback
export const useRenderWatch = (
  videoRef: RefObject<HTMLVideoElement | null>,
  stream: MediaStream | null,
  label: string | undefined,
) => {
  useEffect(() => {
    const video = videoRef.current;
    const track = stream?.getVideoTracks()[0];
    if (!label || !video || !track) return;

    let frames = 0;
    let isStalled = false;
    const onFrame = () => {
      frames += 1;
      callbackId = video.requestVideoFrameCallback(onFrame);
    };
    let callbackId = video.requestVideoFrameCallback(onFrame);

    const timer = setInterval(() => {
      // A turned-off camera or a hidden window is expected to paint nothing.
      const shouldPaint =
        track.readyState === 'live' &&
        track.enabled &&
        !track.muted &&
        document.visibilityState === 'visible';
      const stalled = shouldPaint && frames === 0;
      frames = 0;
      if (stalled === isStalled) return;
      isStalled = stalled;
      logDiagnostic('render', {
        video: label,
        track: shortId(track.id),
        state: stalled ? 'stalled' : 'painting',
      });
    }, CHECK_INTERVAL_MS);

    return () => {
      clearInterval(timer);
      video.cancelVideoFrameCallback(callbackId);
    };
  }, [videoRef, stream, label]);
};
