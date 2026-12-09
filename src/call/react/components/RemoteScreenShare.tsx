import { Maximize, Minimize, Monitor } from 'lucide-react';
import { useRef, useSyncExternalStore } from 'react';
import { useAdaptiveStream } from '../hooks/internal/useAdaptiveStream';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { ConnectionStatus } from './ConnectionStatus';
import { TileVolume } from './TileVolume';
import { VideoTrack } from './VideoTrack';

// Esc or the OS can leave fullscreen too, so read it from the document.
// https://react.dev/reference/react/useSyncExternalStore#subscribing-to-a-browser-api
// https://developer.mozilla.org/en-US/docs/Web/API/Document/fullscreenchange_event
const subscribeToFullscreen = (onChange: () => void) => {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
};
// This stage is the only element the app ever puts in fullscreen.
const getIsFullscreen = () => document.fullscreenElement !== null;

// Their shared screen, shown whole (object-fit: contain): cropping a screen
// cuts off text. Fullscreen gives it every pixel of the display, which is
// what makes small type readable; adaptive stream then asks for more pixels.
// The connection status shows here too: while their screen is on the stage,
// their camera tile sits in the strip, where the status is hidden.
export function RemoteScreenShare() {
  const { remoteParticipant, screenShareStream } = useRemoteParticipant();
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isFullscreen = useSyncExternalStore(
    subscribeToFullscreen,
    getIsFullscreen,
  );
  const fullscreenLabel = isFullscreen
    ? '전체 화면 끝내기'
    : '전체 화면으로 보기';
  useAdaptiveStream(videoRef, remoteParticipant, 'screen_share');
  // Their computer's sound comes only when they chose to share it.
  const hasSound = (screenShareStream?.getAudioTracks().length ?? 0) > 0;

  const toggleFullscreen = () => {
    const request = isFullscreen
      ? document.exitFullscreen()
      : stageRef.current?.requestFullscreen();
    request?.catch(console.error);
  };

  return (
    <div
      ref={stageRef}
      className="screen-stage"
      onDoubleClick={(event) => {
        if (event.target === videoRef.current) toggleFullscreen();
      }}
    >
      {/* Muted: the sound plays in RemoteScreenShareAudio, which stays
          mounted while this tile moves around. */}
      <VideoTrack
        stream={screenShareStream}
        className="screen-video"
        videoRef={videoRef}
        muted
        watchLabel="their screen"
      />
      <ConnectionStatus />
      <button
        type="button"
        className="screen-stage-fullscreen"
        onClick={toggleFullscreen}
        aria-label={fullscreenLabel}
        title={fullscreenLabel}
      >
        {isFullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
      </button>
      {hasSound ? <TileVolume source="screenShare" /> : null}
      <span className="tile-label">
        <Monitor aria-hidden />
        상대방의 화면
      </span>
    </div>
  );
}
