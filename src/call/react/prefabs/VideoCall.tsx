import { Maximize2, PictureInPicture2 } from 'lucide-react';
import { useRef } from 'react';
import { CallHeader } from '../components/CallHeader';
import { CameraToggle } from '../components/CameraToggle';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { ControlButton } from '../components/ControlButton';
import { DisconnectButton } from '../components/DisconnectButton';
import { LocalVideo } from '../components/LocalVideo';
import { RemoteVideo } from '../components/RemoteVideo';
import { TrackToggle } from '../components/TrackToggle';
import { useIdle } from '../hooks/useIdle';
import { useMiniWindow } from '../hooks/useMiniWindow';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';

const HIDE_CONTROLS_AFTER_MS = 3000;

// The whole 1:1 call screen, like LiveKit's <VideoConference> prefab.
// Must be rendered inside <CallRoom>.
export function VideoCall() {
  const { isMini, toggleMini } = useMiniWindow();
  const { connectionState } = useRemoteParticipant();
  const callRef = useRef<HTMLDivElement>(null);
  const isIdle = useIdle(callRef, HIDE_CONTROLS_AFTER_MS);
  // Only tuck the controls away while the call is actually up.
  const hidesChrome = isIdle && connectionState === 'connected';

  return (
    <div
      ref={callRef}
      className="call"
      data-mini={isMini}
      data-idle={hidesChrome}
    >
      <RemoteVideo />
      <CallHeader />
      <LocalVideo />
      <ConnectionStatus />
      <div className="call-controls" role="toolbar" aria-label="통화 제어">
        <TrackToggle source="microphone" />
        {/* No room for a preview in the mini window: the camera just turns on. */}
        <CameraToggle canPreview={!isMini} />
        <ControlButton
          label={isMini ? '크게 보기' : '작게 띄우기'}
          onClick={toggleMini}
        >
          {isMini ? (
            <Maximize2 aria-hidden />
          ) : (
            <PictureInPicture2 aria-hidden />
          )}
        </ControlButton>
        <span className="call-controls-divider" aria-hidden />
        <DisconnectButton />
      </div>
    </div>
  );
}
