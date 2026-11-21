import { createContext, use } from 'react';
import type { Room } from '../core/Room';

// The Room of the call, for every component inside <CallRoom>.
export const RoomContext = createContext<Room | undefined>(undefined);

export const useRoomContext = () => {
  const room = use(RoomContext);
  if (!room) throw new Error('useRoomContext must be used inside <CallRoom>');
  return room;
};
