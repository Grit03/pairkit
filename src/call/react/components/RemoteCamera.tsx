import { MicOff, VideoOff } from 'lucide-react';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { ConnectionStatus } from './ConnectionStatus';
import { RemoteVideo } from './RemoteVideo';

type RemoteCameraProps = {
  // Name tag in the corner, for layouts with more than one tile.
  showLabel?: boolean;
};

// The other person's tile: their video, or the same camera-off placeholder
// as your own tile, and the connection status while there is no call.
export function RemoteCamera({ showLabel = false }: RemoteCameraProps) {
  const { connectionState, isCameraEnabled, isMicrophoneEnabled } =
    useRemoteParticipant();
  const isConnected = connectionState === 'connected';
  const isCameraOff = isConnected && !isCameraEnabled;

  return (
    <div className="remote-tile" data-camera-off={isCameraOff}>
      <RemoteVideo />
      {isCameraOff ? (
        <div className="camera-placeholder">
          <VideoOff aria-hidden />
        </div>
      ) : null}
      <ConnectionStatus />
      {showLabel ? (
        <span className="tile-label">
          {isConnected && !isMicrophoneEnabled ? (
            <MicOff aria-label="음소거됨" className="tile-label-muted" />
          ) : null}
          상대방
        </span>
      ) : null}
    </div>
  );
}
