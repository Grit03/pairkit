import { RoomEvent } from '../../core/Room';
import { useRoomState } from './internal/useRoomState';

const JOIN_EVENTS = [RoomEvent.JoinStateChanged] as const;

export const useJoinState = () =>
  useRoomState(JOIN_EVENTS, (room) => room.state);

export const useDisconnectReason = () =>
  useRoomState(JOIN_EVENTS, (room) => room.disconnectReason);
