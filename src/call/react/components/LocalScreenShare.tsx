import { Monitor } from 'lucide-react';
import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { VideoTrack } from './VideoTrack';

// What you are sharing, as they see it.
// The capture is already running, so showing it costs no extra encoding.
export function LocalScreenShare() {
  const { screenShareStream } = useLocalParticipant();

  return (
    <div className="screen-stage">
      <VideoTrack
        stream={screenShareStream}
        className="screen-video"
        muted
        watchLabel="my screen"
      />
      <span className="tile-label">
        <Monitor aria-hidden />내 화면
      </span>
    </div>
  );
}
