import { MicOff, VideoOff } from 'lucide-react';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { ConnectionStatus } from './ConnectionStatus';
import { RemoteVideo } from './RemoteVideo';
import { TileVolume } from './TileVolume';

// The other person's tile: their video, or the same camera-off placeholder
// as your own tile, and the connection status while there is no call.
// When the connection drops, what they last sent stays: the frozen frame or
// the placeholder, under the status.
export function RemoteCamera() {
  const { isCameraEnabled, isMicrophoneEnabled, hasDeviceState } =
    useRemoteParticipant();
  const isCameraOff = hasDeviceState && !isCameraEnabled;
  // Nothing to turn up or down while their mic is off.
  const isSpeaking = hasDeviceState && isMicrophoneEnabled;

  return (
    <div className="remote-tile" data-camera-off={isCameraOff}>
      <RemoteVideo />
      {isCameraOff ? (
        <div className="camera-placeholder">
          <VideoOff aria-hidden />
        </div>
      ) : null}
      <ConnectionStatus />
      {isSpeaking ? <TileVolume source="voice" /> : null}
      <span className="tile-label">
        {hasDeviceState && !isMicrophoneEnabled ? (
          <MicOff aria-label="음소거됨" className="tile-label-muted" />
        ) : null}
        상대방
      </span>
    </div>
  );
}
