import { useEffect, useState } from 'react';
import { CallSession, type CallSessionStatus } from './session/CallSession';

type CallSessionOptions = {
  // How tall we show the other side's video; they send no more than this.
  incomingVideoMaxHeight: number | null;
};

// Joins the room once local media is ready and leaves on unmount.
export const useCallSession = (
  roomCode: string,
  localStream: MediaStream | null,
  { incomingVideoMaxHeight }: CallSessionOptions,
) => {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CallSessionStatus>('waiting');
  const [session, setSession] = useState<CallSession | null>(null);

  useEffect(() => {
    if (!localStream) return;
    const joinedSession = new CallSession(roomCode, localStream, {
      onRemoteStream: setRemoteStream,
      onStatusChange: setStatus,
    });
    setSession(joinedSession);

    return () => {
      joinedSession.dispose();
      setSession(null);
      setRemoteStream(null);
    };
  }, [roomCode, localStream]);

  // Separate effect so a height change never restarts the session.
  useEffect(() => {
    session?.requestIncomingVideoHeight(incomingVideoMaxHeight);
  }, [session, incomingVideoMaxHeight]);

  return { remoteStream, status };
};
