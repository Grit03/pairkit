import { useRef } from 'react';
import { useAdaptiveStream } from '../hooks/internal/useAdaptiveStream';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { VideoTrack } from './VideoTrack';

// The other person's video. Its on-screen size drives how much they send.
export function RemoteVideo() {
  const { remoteParticipant, stream } = useRemoteParticipant();
  const videoRef = useRef<HTMLVideoElement>(null);
  useAdaptiveStream(videoRef, remoteParticipant, 'camera');

  return (
    <VideoTrack
      stream={stream}
      className="remote-video"
      videoRef={videoRef}
      watchLabel="their camera"
    />
  );
}
