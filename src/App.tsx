import { useCallback, useState, type FormEvent } from 'react';
import { Call } from './call/Call';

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
      <h1>커피챗</h1>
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
  const leaveRoom = useCallback(() => setRoomCode(null), []);

  if (!roomCode) return <Lobby onJoin={setRoomCode} />;

  return (
    <Call.Provider roomCode={roomCode} onLeave={leaveRoom}>
      <Call.RemoteVideo />
      <Call.LocalVideo />
      <Call.Status />
      <Call.Controls />
    </Call.Provider>
  );
}
