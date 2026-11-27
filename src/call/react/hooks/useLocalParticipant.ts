import { RoomEvent } from '../../core/Room';
import { useRoomContext } from '../RoomContext';
import { useRoomState } from './internal/useRoomState';

const LOCAL_TRACK_EVENTS = [
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
  RoomEvent.LocalTrackUpdated,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.Disconnected,
] as const;

// This user's tracks and whether each is on.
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
  const isScreenShareEnabled = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.isScreenShareEnabled,
  );
  const screenShareMode = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.screenShareMode,
  );
  const isScreenShareAudioEnabled = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.isScreenShareAudioEnabled,
  );
  const screenShareStream = useRoomState(
    LOCAL_TRACK_EVENTS,
    (room) => room.localParticipant.screenShareStream,
  );

  return {
    localParticipant,
    stream,
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    screenShareMode,
    isScreenShareAudioEnabled,
    screenShareStream,
  };
};
