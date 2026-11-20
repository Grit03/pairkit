import { useCallback, useEffect, useState } from 'react';

// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
  },
};

type LocalMediaStatus = 'preparing' | 'ready' | 'unavailable';

// Muting only disables the track (sends silence/black): no renegotiation.
const setTracksEnabled = (tracks: MediaStreamTrack[], isEnabled: boolean) => {
  for (const track of tracks) track.enabled = isEnabled;
};

const stopTracks = (stream: MediaStream) => {
  for (const track of stream.getTracks()) track.stop();
};

// The user's camera and microphone for as long as the caller is mounted.
export const useLocalMedia = () => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<LocalMediaStatus>('preparing');
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);

  useEffect(() => {
    // react.dev "fetching data" pattern: ignore a result that arrives after unmount.
    let isCancelled = false;
    let acquiredStream: MediaStream | null = null;

    navigator.mediaDevices
      .getUserMedia(MEDIA_CONSTRAINTS)
      .then((mediaStream) => {
        acquiredStream = mediaStream;
        if (isCancelled) return stopTracks(mediaStream);
        setStream(mediaStream);
        setStatus('ready');
      })
      .catch((error) => {
        console.error(error);
        if (!isCancelled) setStatus('unavailable');
      });

    // stop() is what actually releases the camera (and its indicator light).
    // https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop
    return () => {
      isCancelled = true;
      if (acquiredStream) stopTracks(acquiredStream);
    };
  }, []);

  const toggleMic = useCallback(() => {
    if (stream) setTracksEnabled(stream.getAudioTracks(), !isMicOn);
    setIsMicOn(!isMicOn);
  }, [stream, isMicOn]);

  const toggleCamera = useCallback(() => {
    if (stream) setTracksEnabled(stream.getVideoTracks(), !isCameraOn);
    setIsCameraOn(!isCameraOn);
  }, [stream, isCameraOn]);

  return { stream, status, isMicOn, isCameraOn, toggleMic, toggleCamera };
};
