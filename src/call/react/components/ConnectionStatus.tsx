import {
  CameraOff,
  LoaderCircle,
  ServerCrash,
  UserRound,
  UsersRound,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import type { ConnectionState, DisconnectReason } from '../../core/Room';
import {
  useConnectionState,
  useDisconnectReason,
} from '../hooks/useConnectionState';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';

type StatusView = {
  icon: LucideIcon;
  title: string;
  description?: string;
  tone: 'progress' | 'idle' | 'error';
};

const DISCONNECT_VIEWS: Record<
  Exclude<DisconnectReason, 'client-initiated'>,
  StatusView
> = {
  'room-full': {
    icon: UsersRound,
    title: '이미 두 명이 통화 중인 방이에요',
    description: '다른 방 코드로 다시 시도해 주세요.',
    tone: 'error',
  },
  'signaling-lost': {
    icon: ServerCrash,
    title: '서버에 연결할 수 없어요',
    description: '네트워크 상태를 확인한 뒤 다시 들어와 주세요.',
    tone: 'error',
  },
  'media-unavailable': {
    icon: CameraOff,
    title: '카메라나 마이크를 사용할 수 없어요',
    description: '시스템 설정에서 PairKit의 권한을 허용해 주세요.',
    tone: 'error',
  },
};

const MEDIA_CONNECTION_VIEWS: Partial<
  Record<RTCPeerConnectionState, StatusView>
> = {
  new: { icon: LoaderCircle, title: '연결 중', tone: 'progress' },
  connecting: { icon: LoaderCircle, title: '연결 중', tone: 'progress' },
  disconnected: {
    icon: WifiOff,
    title: '연결이 불안정해요',
    description: '다시 연결하는 중이에요.',
    tone: 'progress',
  },
  failed: {
    icon: WifiOff,
    title: '연결에 실패했어요',
    description: '통화를 종료하고 다시 들어와 주세요.',
    tone: 'error',
  },
};

type CallSnapshot = {
  roomState: ConnectionState;
  disconnectReason: DisconnectReason | null;
  hasRemoteParticipant: boolean;
  mediaConnectionState: RTCPeerConnectionState | null;
};

const getStatusView = ({
  roomState,
  disconnectReason,
  hasRemoteParticipant,
  mediaConnectionState,
}: CallSnapshot): StatusView | null => {
  if (roomState === 'connecting')
    return { icon: LoaderCircle, title: '카메라 준비 중', tone: 'progress' };
  if (roomState === 'disconnected') {
    return disconnectReason && disconnectReason !== 'client-initiated'
      ? DISCONNECT_VIEWS[disconnectReason]
      : null;
  }
  if (!hasRemoteParticipant) {
    return {
      icon: UserRound,
      title: '상대를 기다리는 중',
      description: '위의 방 코드를 복사해 상대에게 보내 주세요.',
      tone: 'idle',
    };
  }
  return mediaConnectionState
    ? (MEDIA_CONNECTION_VIEWS[mediaConnectionState] ?? null)
    : null;
};

// Mirrors LiveKit's ConnectionStateToast: what is going on, in the middle.
export function ConnectionStatus() {
  const roomState = useConnectionState();
  const disconnectReason = useDisconnectReason();
  const { remoteParticipant, connectionState } = useRemoteParticipant();

  const view = getStatusView({
    roomState,
    disconnectReason,
    hasRemoteParticipant: remoteParticipant !== null,
    mediaConnectionState: connectionState,
  });
  if (!view) return null;

  const Icon = view.icon;
  const isMediaBlocked = disconnectReason === 'media-unavailable';
  return (
    <div className="call-status" data-tone={view.tone} role="status">
      <div className="call-status-icon">
        <Icon aria-hidden />
      </div>
      <p className="call-status-title">{view.title}</p>
      {view.description ? (
        <p className="call-status-description">{view.description}</p>
      ) : null}
      {isMediaBlocked ? (
        <button
          type="button"
          className="call-status-action"
          onClick={window.desktop.openMediaSettings}
        >
          권한 설정 열기
        </button>
      ) : null}
    </div>
  );
}
