import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '../../../ui/toast';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';
import { useScreenShareToggle } from '../hooks/useScreenShareToggle';
import { useRoomContext } from '../RoomContext';

const COPIED_FEEDBACK_MS = 1500;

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

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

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
      {isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
    </button>
  );
}

// Counts up from the moment the media connection first comes up.
function CallTimer() {
  const { connectionState } = useRemoteParticipant();
  const isConnected = connectionState === 'connected';
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Adjust state during render instead of in an effect.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (isConnected && startedAt === null) setStartedAt(Date.now());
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
    <span className="call-timer" data-unstable={!isConnected}>
      <span className="call-timer-dot" aria-hidden />
      {formatDuration(elapsedSeconds)}
    </span>
  );
}

// Shown to the sharer instead of a preview of their own screen (which would
// mirror itself and cost a second render of the capture): a clear "you are
// live" state with a one-click stop, like Meet's "You are presenting".
function ScreenShareBadge() {
  const { enabled, stop } = useScreenShareToggle();
  if (!enabled) return null;
  return (
    <span className="screen-share-badge" role="status">
      <span className="screen-share-badge-dot" aria-hidden />
      화면 공유 중
      <button type="button" onClick={stop}>
        중지
      </button>
    </span>
  );
}

// Top strip: what room you're in, how long you've been talking, and
// whether your screen is going out.
export function CallHeader() {
  return (
    <header className="call-header">
      <RoomCodeBadge />
      <CallTimer />
      <ScreenShareBadge />
    </header>
  );
}
