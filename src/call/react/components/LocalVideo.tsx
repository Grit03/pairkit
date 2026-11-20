import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { VideoTrack } from './VideoTrack';

// Your own preview: always muted so you don't hear yourself.
export function LocalVideo() {
  const { stream } = useLocalParticipant();
  return <VideoTrack stream={stream} className="local-video" muted />;
}
