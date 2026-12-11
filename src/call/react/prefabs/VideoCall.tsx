import {
  Columns2,
  LayoutGrid,
  Maximize2,
  MessageCircle,
  PictureInPicture2,
  RectangleHorizontal,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { getCallLayout } from '../callLayout';
import { CallHeader } from '../components/CallHeader';
import { CameraToggle } from '../components/CameraToggle';
import { ChatPanel } from '../components/ChatPanel';
import { ControlButton } from '../components/ControlButton';
import { DisconnectButton } from '../components/DisconnectButton';
import { LocalVideo } from '../components/LocalVideo';
import { RemoteCamera } from '../components/RemoteCamera';
import { RemoteScreenShareAudio } from '../components/RemoteScreenShareAudio';
import { ScreenShareLayout } from '../components/ScreenShareLayout';
import { ScreenShareToggle } from '../components/ScreenShareToggle';
import { TrackToggle } from '../components/TrackToggle';
import { useCallStatus } from '../hooks/useCallStatus';
import { useFocusLayout } from '../hooks/useFocusLayout';
import { useIdle } from '../hooks/useIdle';
import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { useMessageSound } from '../hooks/useMessageSound';
import { useMiniWindow } from '../hooks/useMiniWindow';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { useUnreadChat } from '../hooks/useUnreadChat';
import { useViewMode } from '../hooks/useViewMode';

const HIDE_CONTROLS_AFTER_MS = 3000;

// The whole 1:1 call screen.
// Must be rendered inside <CallRoom>.
export function VideoCall() {
  const { isMini, toggleMini } = useMiniWindow();
  const { viewMode, toggleViewMode } = useViewMode();
  const { screenShareStream } = useRemoteParticipant();
  const status = useCallStatus();
  const { isScreenShareEnabled } = useLocalParticipant();
  const sharing = {
    hasTheirScreen: screenShareStream !== null,
    hasMyScreen: isScreenShareEnabled,
    isMini,
  };
  const { tiles, focused, isGrid, focus, toggleGrid } = useFocusLayout(sharing);
  const callRef = useRef<HTMLDivElement>(null);
  const isIdle = useIdle(callRef, HIDE_CONTROLS_AFTER_MS);
  // Only tuck the controls away while the call is actually up.
  const hidesChrome = isIdle && status === 'inCall';
  const layout = getCallLayout(sharing, viewMode);
  const isSplit = viewMode === 'split';
  const [isChatOpen, setIsChatOpen] = useState(false);
  // No room for the chat in the mini window. It opens again when the
  // window grows back.
  const showsChat = isChatOpen && !isMini;
  const unreadCount = useUnreadChat(showsChat);
  useMessageSound(showsChat);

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
          {isMini ? null : (
            <ControlButton
              label={
                isChatOpen
                  ? '채팅 닫기'
                  : unreadCount
                    ? `채팅 열기 (새 메시지 ${unreadCount}개)`
                    : '채팅 열기'
              }
              aria-pressed={isChatOpen}
              onClick={() => setIsChatOpen((isOpen) => !isOpen)}
            >
              <MessageCircle aria-hidden />
              {unreadCount ? (
                <span className="control-badge" aria-hidden>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </ControlButton>
          )}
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
      {showsChat ? <ChatPanel onClose={() => setIsChatOpen(false)} /> : null}
    </div>
  );
}
