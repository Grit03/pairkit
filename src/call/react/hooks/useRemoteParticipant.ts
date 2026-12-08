import { RoomEvent } from '../../core/Room';
import { useRoomState } from './internal/useRoomState';

const REMOTE_PARTICIPANT_EVENTS = [
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.TrackSubscribed,
  RoomEvent.MediaConnectionStateChanged,
] as const;

// The other person, or null while waiting for them (1:1 room).
export const useRemoteParticipant = () => {
  const remoteParticipant = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant,
  );
  const stream = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant?.stream ?? null,
  );
  const connectionState = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant?.connectionState ?? null,
  );

  const screenShareStream = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant?.screenShareStream ?? null,
  );

  const isCameraEnabled = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant?.isCameraEnabled ?? false,
  );
  const isMicrophoneEnabled = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant?.isMicrophoneEnabled ?? false,
  );
  // Their first 'device-state' arrived: the two flags above are theirs.
  const hasDeviceState = useRoomState(
    REMOTE_PARTICIPANT_EVENTS,
    (room) => room.remoteParticipant?.hasDeviceState ?? false,
  );

  return {
    remoteParticipant,
    stream,
    screenShareStream,
    connectionState,
    isCameraEnabled,
    isMicrophoneEnabled,
    hasDeviceState,
  };
};
