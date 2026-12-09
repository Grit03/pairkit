import { useRef } from 'react';
import { useAdaptiveStream } from '../hooks/internal/useAdaptiveStream';
import { usePlaybackVolume } from '../hooks/usePlaybackVolume';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { VideoTrack } from './VideoTrack';

// The other person's video, with their voice. Its on-screen size drives
// how much they send.
export function RemoteVideo() {
  const { remoteParticipant, stream } = useRemoteParticipant();
  const videoRef = useRef<HTMLVideoElement>(null);
  const volume = usePlaybackVolume('voice');
  useAdaptiveStream(videoRef, remoteParticipant, 'camera');

  return (
    <VideoTrack
      stream={stream}
      className="remote-video"
      videoRef={videoRef}
      volume={volume}
      watchLabel="their camera"
    />
  );
}
