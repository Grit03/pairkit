import type { ConnectionState, DisconnectReason } from '../../core/Room';
import {
  useConnectionState,
  useDisconnectReason,
} from '../hooks/useConnectionState';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';

const DISCONNECT_MESSAGES: Record<
  Exclude<DisconnectReason, 'client-initiated'>,
  string
> = {
  'room-full': '이미 두 명이 통화 중인 방이에요',
  'signaling-lost': '서버에 연결할 수 없어요',
  'media-unavailable': '카메라나 마이크를 사용할 수 없어요',
};

const MEDIA_CONNECTION_MESSAGES: Partial<
  Record<RTCPeerConnectionState, string>
> = {
  new: '연결 중',
  connecting: '연결 중',
  disconnected: '연결이 불안정해요',
  failed: '연결에 실패했어요',
};

type CallSnapshot = {
  roomState: ConnectionState;
  disconnectReason: DisconnectReason | null;
  hasRemoteParticipant: boolean;
  mediaConnectionState: RTCPeerConnectionState | null;
};

const getStatusMessage = ({
  roomState,
  disconnectReason,
  hasRemoteParticipant,
  mediaConnectionState,
}: CallSnapshot) => {
  if (roomState === 'connecting') return '카메라 준비 중';
  if (roomState === 'disconnected') {
    return disconnectReason && disconnectReason !== 'client-initiated'
      ? DISCONNECT_MESSAGES[disconnectReason]
      : null;
  }
  if (!hasRemoteParticipant) return '상대를 기다리는 중';
  return mediaConnectionState
    ? (MEDIA_CONNECTION_MESSAGES[mediaConnectionState] ?? null)
    : null;
};

// Mirrors LiveKit's ConnectionStateToast: one line about what is going on.
export function ConnectionStatus() {
  const roomState = useConnectionState();
  const disconnectReason = useDisconnectReason();
  const { remoteParticipant, connectionState } = useRemoteParticipant();

  const message = getStatusMessage({
    roomState,
    disconnectReason,
    hasRemoteParticipant: remoteParticipant !== null,
    mediaConnectionState: connectionState,
  });
  if (!message) return null;

  const isMediaBlocked = disconnectReason === 'media-unavailable';
  return (
    <div className="call-status">
      <p>{message}</p>
      {isMediaBlocked ? (
        <button onClick={window.desktop.openMediaSettings}>
          권한 설정 열기
        </button>
      ) : null}
    </div>
  );
}
