import { useRoomContext } from '../RoomContext';

// Mirrors LiveKit's <DisconnectButton>: the app reacts via CallRoom's onDisconnected.
export function DisconnectButton() {
  const room = useRoomContext();
  return (
    <button className="leave" onClick={() => room.disconnect()}>
      나가기
    </button>
  );
}
