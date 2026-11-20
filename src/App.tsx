import { useState, type FormEvent } from 'react';
import type { DisconnectReason } from './call/core/Room';
import { CallRoom } from './call/react/components/CallRoom';
import { VideoCall } from './call/react/prefabs/VideoCall';

const createRoomCode = () => crypto.randomUUID().slice(0, 6);

function Lobby({ onJoin }: { onJoin: (roomCode: string) => void }) {
  const [roomCode, setRoomCode] = useState(createRoomCode);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedCode = roomCode.trim();
    if (trimmedCode) onJoin(trimmedCode);
  };

  return (
    <form className="lobby" onSubmit={handleSubmit}>
      <h1>PairKit</h1>
      <p>같은 방 코드를 입력한 사람과 1:1로 연결돼요.</p>
      <input
        aria-label="방 코드"
        value={roomCode}
        onChange={(event) => setRoomCode(event.target.value)}
        maxLength={32}
        autoFocus
      />
      <button type="submit">입장하기</button>
    </form>
  );
}

export function App() {
  const [roomCode, setRoomCode] = useState<string | null>(null);

  if (!roomCode) return <Lobby onJoin={setRoomCode} />;

  // Other reasons (room full, no camera...) keep the call screen up to explain.
  const handleDisconnected = (reason: DisconnectReason) => {
    if (reason === 'client-initiated') setRoomCode(null);
  };

  return (
    <CallRoom roomCode={roomCode} onDisconnected={handleDisconnected}>
      <VideoCall />
    </CallRoom>
  );
}
