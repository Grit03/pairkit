import { createContext, use } from 'react';
import type { Room } from '../core/Room';

// Mirrors LiveKit's context/room-context.ts.
export const RoomContext = createContext<Room | undefined>(undefined);

export const useRoomContext = () => {
  const room = use(RoomContext);
  if (!room) throw new Error('useRoomContext must be used inside <CallRoom>');
  return room;
};
