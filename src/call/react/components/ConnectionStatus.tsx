import {
  LoaderCircle,
  ServerCrash,
  UserRound,
  UsersRound,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { RoomEvent } from '../../core/Room';
import { getCallStatus, type CallStatus } from '../../core/getCallStatus';
import { useRoomState } from '../hooks/internal/useRoomState';

type StatusView = {
  icon: LucideIcon;
  title: string;
  description?: string;
  tone: 'progress' | 'idle' | 'error';
};

const STATUS_VIEWS: Record<CallStatus, StatusView | null> = {
  waiting: {
    icon: UserRound,
    title: '상대를 기다리는 중',
    description: '위의 방 코드를 복사해 상대에게 보내 주세요.',
    tone: 'idle',
  },
  'client-initiated': null,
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
  connecting: {
    icon: LoaderCircle,
    title: '연결 중',
    tone: 'progress',
  },
  inCall: null,
  reconnecting: {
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
  closed: null,
};

const STATUS_EVENTS = [
  RoomEvent.SignalingOpened,
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.MediaConnectionStateChanged,
  RoomEvent.Disconnected,
] as const;

// What the connection is doing, shown in the middle of the call.
export function ConnectionStatus() {
  const status = useRoomState(STATUS_EVENTS, getCallStatus);
  const view = STATUS_VIEWS[status];
  if (!view) return null;

  const Icon = view.icon;
  return (
    <div className="call-status" data-tone={view.tone} role="status">
      <div className="call-status-icon">
        <Icon aria-hidden />
      </div>
      <p className="call-status-title">{view.title}</p>
      {view.description ? (
        <p className="call-status-description">{view.description}</p>
      ) : null}
    </div>
  );
}
