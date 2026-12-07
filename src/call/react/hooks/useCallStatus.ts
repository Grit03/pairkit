import { RoomEvent } from '../../core/Room';
import { getCallStatus } from '../../core/getCallStatus';
import { useRoomState } from './internal/useRoomState';

const STATUS_EVENTS = [
  RoomEvent.SignalingOpened,
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.MediaConnectionStateChanged,
  // Their first 'device-state' ends "connecting".
  RoomEvent.TrackSubscribed,
  RoomEvent.Disconnected,
] as const;

// Where the call is, the one answer every part of the call screen reads.
export const useCallStatus = () => useRoomState(STATUS_EVENTS, getCallStatus);
