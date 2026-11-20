import { useCallback, useSyncExternalStore } from 'react';
import type { Room, RoomEventName } from '../../../core/Room';
import { useRoomContext } from '../../RoomContext';

// Re-reads a value from the Room whenever one of `events` fires.
// LiveKit does this with RxJS (useObservableState); React's built-in
// useSyncExternalStore does the same job without the dependency.
// https://react.dev/reference/react/useSyncExternalStore
//
// `events` must be a stable (module-level) array, and `read` must return a
// primitive or an object the Room keeps, so unchanged reads compare equal.
export const useRoomState = <T>(
  events: readonly RoomEventName[],
  read: (room: Room) => T,
) => {
  const room = useRoomContext();

  const subscribe = useCallback(
    (onChange: () => void) => {
      for (const event of events) room.on(event, onChange);
      return () => {
        for (const event of events) room.off(event, onChange);
      };
    },
    [room, events],
  );

  return useSyncExternalStore(subscribe, () => read(room));
};
