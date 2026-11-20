import { ConnectionStatus } from '../components/ConnectionStatus';
import { DisconnectButton } from '../components/DisconnectButton';
import { LocalVideo } from '../components/LocalVideo';
import { RemoteVideo } from '../components/RemoteVideo';
import { TrackToggle } from '../components/TrackToggle';
import { useMiniWindow } from '../hooks/useMiniWindow';

// The whole 1:1 call screen, like LiveKit's <VideoConference> prefab.
// Must be rendered inside <CallRoom>.
export function VideoCall() {
  const { isMini, toggleMini } = useMiniWindow();

  return (
    <div className="call" data-mini={isMini}>
      <RemoteVideo />
      <LocalVideo />
      <ConnectionStatus />
      <div className="call-controls">
        <TrackToggle source="microphone" />
        <TrackToggle source="camera" />
        <button onClick={toggleMini}>
          {isMini ? '크게 보기' : '작게 띄우기'}
        </button>
        <DisconnectButton />
      </div>
    </div>
  );
}
