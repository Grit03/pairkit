import {
  Columns2,
  LayoutGrid,
  Maximize2,
  PictureInPicture2,
  RectangleHorizontal,
} from 'lucide-react';
import { useRef } from 'react';
import { CallHeader } from '../components/CallHeader';
import { CameraToggle } from '../components/CameraToggle';
import { ControlButton } from '../components/ControlButton';
import { DisconnectButton } from '../components/DisconnectButton';
import { LocalVideo } from '../components/LocalVideo';
import { RemoteCamera } from '../components/RemoteCamera';
import { RemoteScreenShareAudio } from '../components/RemoteScreenShareAudio';
import { ScreenShareLayout } from '../components/ScreenShareLayout';
import { ScreenShareToggle } from '../components/ScreenShareToggle';
import { TrackToggle } from '../components/TrackToggle';
import { useFocusLayout } from '../hooks/useFocusLayout';
import { useIdle } from '../hooks/useIdle';
import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { useMiniWindow } from '../hooks/useMiniWindow';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { useViewMode, type ViewMode } from '../hooks/useViewMode';

const HIDE_CONTROLS_AFTER_MS = 3000;

type CallLayout = ViewMode | 'screen';

// Any shared screen switches to tiles. The mini window is too small for
// tiles: it shows their screen if they share, else just them.
const getCallLayout = ({
  hasTheirScreen,
  hasMyScreen,
  isMini,
  viewMode,
}: {
  hasTheirScreen: boolean;
  hasMyScreen: boolean;
  isMini: boolean;
  viewMode: ViewMode;
}): CallLayout => {
  if (hasTheirScreen || (hasMyScreen && !isMini)) return 'screen';
  if (isMini) return 'spotlight';
  return viewMode;
};

// The whole 1:1 call screen.
// Must be rendered inside <CallRoom>.
export function VideoCall() {
  const { isMini, toggleMini } = useMiniWindow();
  const { viewMode, toggleViewMode } = useViewMode();
  const { connectionState, screenShareStream } = useRemoteParticipant();
  const { isScreenShareEnabled } = useLocalParticipant();
  const hasTheirScreen = screenShareStream !== null;
  const { tiles, focused, isGrid, focus, toggleGrid } = useFocusLayout({
    hasTheirScreen,
    hasMyScreen: isScreenShareEnabled,
    isMini,
  });
  const callRef = useRef<HTMLDivElement>(null);
  const isIdle = useIdle(callRef, HIDE_CONTROLS_AFTER_MS);
  // Only tuck the controls away while the call is actually up.
  const hidesChrome = isIdle && connectionState === 'connected';
  const layout = getCallLayout({
    hasTheirScreen,
    hasMyScreen: isScreenShareEnabled,
    isMini,
    viewMode,
  });
  const isSplit = viewMode === 'split';

  return (
    <div
      ref={callRef}
      className="call"
      data-mini={isMini}
      data-idle={hidesChrome}
      data-layout={layout}
    >
      <CallHeader />
      <div className="call-stage">
        {layout === 'screen' ? (
          <ScreenShareLayout tiles={tiles} focused={focused} onFocus={focus} />
        ) : (
          <>
            <RemoteCamera />
            <LocalVideo />
          </>
        )}
        <RemoteScreenShareAudio />
        <div className="call-controls" role="toolbar" aria-label="통화 제어">
          <TrackToggle source="microphone" />
          {/* No room for a preview in the mini window: the camera just turns on. */}
          <CameraToggle canPreview={!isMini} />
          {/* No room for the picker in the mini window, but sharing can
            always be stopped from where you are. */}
          {isMini && !isScreenShareEnabled ? null : <ScreenShareToggle />}
          {isMini ? null : layout === 'screen' ? (
            <ControlButton
              label={isGrid ? '하나만 크게 보기' : '모두 같은 크기로 보기'}
              aria-pressed={isGrid}
              onClick={toggleGrid}
            >
              {isGrid ? (
                <RectangleHorizontal aria-hidden />
              ) : (
                <LayoutGrid aria-hidden />
              )}
            </ControlButton>
          ) : (
            <ControlButton
              label={isSplit ? '기본 화면으로 보기' : '분할 화면으로 보기'}
              aria-pressed={isSplit}
              onClick={toggleViewMode}
            >
              {isSplit ? (
                <RectangleHorizontal aria-hidden />
              ) : (
                <Columns2 aria-hidden />
              )}
            </ControlButton>
          )}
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
    </div>
  );
}
