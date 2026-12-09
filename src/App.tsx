import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { DisconnectReason } from './call/core/Room';
import { CallRoom } from './call/react/components/CallRoom';
import { VideoCall } from './call/react/prefabs/VideoCall';
import { DiagnosticsMenu } from './ui/DiagnosticsMenu';
import { LogoMark } from './ui/LogoMark';
import { useToast } from './ui/toast';

const createRoomCode = () => crypto.randomUUID().slice(0, 6);

function Lobby({ onJoin }: { onJoin: (roomCode: string) => void }) {
  const [roomCode, setRoomCode] = useState(createRoomCode);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedCode = roomCode.trim();
    if (trimmedCode) onJoin(trimmedCode);
  };

  return (
    <main className="lobby">
      <form className="lobby-card" onSubmit={handleSubmit}>
        <LogoMark className="lobby-logo" />
        <h1>PairKit</h1>
        <p>같은 방 코드를 입력한 사람과 1:1로 연결돼요.</p>
        <label className="lobby-field">
          <span>방 코드</span>
          <input
            value={roomCode}
            onChange={(event) => setRoomCode(event.target.value)}
            maxLength={32}
            spellCheck={false}
            autoFocus
          />
        </label>
        <button type="submit" className="lobby-join">
          입장하기
          <ArrowRight aria-hidden />
        </button>
      </form>
      <DiagnosticsMenu placement="lobby" />
    </main>
  );
}

export function App() {
  const [roomCode, setRoomCode] = useState<string | null>(null);

  const showToast = useToast();

  if (!roomCode) return <Lobby onJoin={setRoomCode} />;

  const handleDisconnected = (reason: DisconnectReason) => {
    if (reason === 'network-lost')
      showToast('네트워크가 불안정해서 통화가 종료되었습니다.');
    if (reason === 'client-initiated' || reason === 'network-lost')
      setRoomCode(null);
  };

  return (
    <CallRoom roomCode={roomCode} onDisconnected={handleDisconnected}>
      <VideoCall />
    </CallRoom>
  );
}
