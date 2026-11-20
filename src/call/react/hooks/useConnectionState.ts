import { RoomEvent } from '../../core/Room';
import { useRoomState } from './internal/useRoomState';

const CONNECTION_EVENTS = [RoomEvent.ConnectionStateChanged] as const;

export const useConnectionState = () =>
  useRoomState(CONNECTION_EVENTS, (room) => room.state);

export const useDisconnectReason = () =>
  useRoomState(CONNECTION_EVENTS, (room) => room.disconnectReason);
