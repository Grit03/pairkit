import { MicOff, VideoOff } from 'lucide-react';
import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { VideoTrack } from './VideoTrack';

// Your own preview tile: always muted so you don't hear yourself.
export function LocalVideo() {
  const { stream, isCameraEnabled, isMicrophoneEnabled } =
    useLocalParticipant();

  return (
    <div className="self-view" data-camera-off={!isCameraEnabled}>
      <VideoTrack stream={stream} className="self-view-video" muted />
      {isCameraEnabled ? null : (
        <div className="self-view-placeholder">
          <VideoOff aria-hidden />
        </div>
      )}
      <span className="self-view-label">
        {isMicrophoneEnabled ? null : (
          <MicOff aria-label="음소거됨" className="self-view-muted" />
        )}
        나
      </span>
    </div>
  );
}
