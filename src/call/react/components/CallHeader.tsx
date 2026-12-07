import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DiagnosticsMenu } from '../../../ui/DiagnosticsMenu';
import { useToast } from '../../../ui/toast';
import { useCallStatus } from '../hooks/useCallStatus';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { useScreenShareToggle } from '../hooks/useScreenShareToggle';
import { useRoomContext } from '../RoomContext';
import { ScreenShareSettingsMenu } from './ScreenShareSettingsMenu';

const formatDuration = (totalSeconds: number) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
};

function RoomCodeBadge() {
  const room = useRoomContext();
  const [isCopied, setIsCopied] = useState(false);
  const showToast = useToast();

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(room.name);
      setIsCopied(true);
    } catch (error) {
      console.error('Failed to copy room code', error);
      showToast(
        `방 코드를 복사하지 못했어요. 직접 입력해 주세요: ${room.name}`,
      );
    }
  };

  return (
    <button
      type="button"
      className="room-code"
      onClick={copyRoomCode}
      aria-label={`방 코드 ${room.name} 복사`}
    >
      <span className="room-code-value">{room.name}</span>
      {isCopied ? (
        // Shown for as long as its CSS animation runs.
        <Check
          className="room-code-copied"
          aria-hidden
          onAnimationEnd={() => setIsCopied(false)}
        />
      ) : (
        <Copy aria-hidden />
      )}
    </button>
  );
}

// Counts up from the moment the call is first up.
function CallTimer() {
  const { connectionState } = useRemoteParticipant();
  const isInCall = useCallStatus() === 'inCall';
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Adjust state during render instead of in an effect.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (isInCall && startedAt === null) setStartedAt(Date.now());
  // They left: the next person starts a new call from 00:00.
  if (connectionState === null && startedAt !== null) setStartedAt(null);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  if (startedAt === null) return null;
  const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return (
    <span className="call-timer" data-unstable={!isInCall}>
      <span className="call-timer-dot" aria-hidden />
      {formatDuration(elapsedSeconds)}
    </span>
  );
}

// A clear "you are live" state with a one-click stop.
function ScreenShareBadge() {
  const { enabled, stop } = useScreenShareToggle();
  if (!enabled) return null;
  return (
    <span className="screen-share-badge" role="status">
      <span className="screen-share-badge-dot" aria-hidden />내 화면을 공유하고
      있어요
      <ScreenShareSettingsMenu />
      <button type="button" className="screen-share-stop" onClick={stop}>
        중지
      </button>
    </span>
  );
}

// The title bar: the room to share on the left, the app name in the
// middle, and what is live (call time, your shared screen) on the right.
// It is also where the frameless window is dragged from.
export function CallHeader() {
  return (
    <header className="call-header">
      <div className="call-header-start">
        <RoomCodeBadge />
        <DiagnosticsMenu placement="header" />
      </div>
      <span className="call-header-title">PairKit</span>
      <div className="call-header-end">
        <CallTimer />
        <ScreenShareBadge />
      </div>
    </header>
  );
}
