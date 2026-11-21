import { PhoneOff } from 'lucide-react';
import { useRoomContext } from '../RoomContext';
import { ControlButton } from './ControlButton';

// Leaves the call; the app reacts via CallRoom's onDisconnected.
export function DisconnectButton() {
  const room = useRoomContext();
  return (
    <ControlButton
      label="통화 종료"
      tone="danger"
      className="leave"
      onClick={() => room.disconnect()}
    >
      <PhoneOff aria-hidden />
    </ControlButton>
  );
}
