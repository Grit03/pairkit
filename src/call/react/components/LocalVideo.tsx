import { MicOff, VideoOff } from 'lucide-react';
import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { useMirrorSelfView } from '../hooks/useMirrorSelfView';
import { VideoTrack } from './VideoTrack';

// Your own preview tile: always muted so you don't hear yourself.
export function LocalVideo() {
  const { stream, isCameraEnabled, isMicrophoneEnabled } =
    useLocalParticipant();
  const isMirrored = useMirrorSelfView();

  return (
    <div
      className="self-view"
      data-camera-off={!isCameraEnabled}
      data-mirrored={isMirrored}
    >
      <VideoTrack
        stream={stream}
        className="self-view-video"
        muted
        watchLabel="my camera"
      />
      {isCameraEnabled ? null : (
        <div className="camera-placeholder">
          <VideoOff aria-hidden />
        </div>
      )}
      <span className="tile-label">
        {isMicrophoneEnabled ? null : (
          <MicOff aria-label="음소거됨" className="tile-label-muted" />
        )}
        나
      </span>
    </div>
  );
}
