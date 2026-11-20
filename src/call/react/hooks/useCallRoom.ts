import { useEffect, useEffectEvent, useState } from 'react';
import { Room, RoomEvent, type DisconnectReason } from '../../core/Room';

export type UseCallRoomOptions = {
  roomCode: string;
  onDisconnected?: (reason: DisconnectReason) => void;
};

// Mirrors LiveKit's useLiveKitRoom: the Room is created in an effect, so the
// first render has none, and it disconnects when the caller unmounts.
export const useCallRoom = ({
  roomCode,
  onDisconnected,
}: UseCallRoomOptions) => {
  const [room, setRoom] = useState<Room>();
  // Always calls the latest callback without reconnecting when it changes.
  const handleDisconnected = useEffectEvent((reason: DisconnectReason) =>
    onDisconnected?.(reason),
  );

  useEffect(() => {
    const joinedRoom = new Room();
    // https://react.dev/reference/react/useEffectEvent
    const reportDisconnected = (reason: DisconnectReason) =>
      handleDisconnected(reason);
    joinedRoom.on(RoomEvent.Disconnected, reportDisconnected);
    joinedRoom.connect(roomCode);
    setRoom(joinedRoom);

    return () => {
      // Unmounting is not the user leaving: don't report it as a disconnect.
      joinedRoom.off(RoomEvent.Disconnected, reportDisconnected);
      joinedRoom.disconnect();
    };
  }, [roomCode]);

  return room;
};
