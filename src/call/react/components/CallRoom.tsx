import type { ReactNode } from 'react';
import { useCallRoom, type UseCallRoomOptions } from '../hooks/useCallRoom';
import { RoomContext } from '../RoomContext';

// Mirrors LiveKit's <LiveKitRoom>: owns the Room and provides it to children.
// Children mount once the Room exists (one render after mount).
export function CallRoom({
  children,
  ...options
}: UseCallRoomOptions & { children: ReactNode }) {
  const room = useCallRoom(options);
  return room ? <RoomContext value={room}>{children}</RoomContext> : null;
}
