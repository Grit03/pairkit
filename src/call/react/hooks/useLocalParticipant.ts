import { RoomEvent } from '../../core/Room';
import { useRoomContext } from '../RoomContext';
import { useRoomState } from './internal/useRoomState';

const LOCAL_TRACK_EVENTS = [
  RoomEvent.LocalTrackPublished,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.Disconnected,
] as const;

// Same shape as LiveKit's useLocalParticipant (minus screen share).
export const useLocalParticipant = () => {
  const { localParticipant } = useRoomContext();
  const stream = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.stream,
  );
  const isMicrophoneEnabled = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.isMicrophoneEnabled,
  );
  const isCameraEnabled = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.isCameraEnabled,
  );

  return { localParticipant, stream, isMicrophoneEnabled, isCameraEnabled };
};
