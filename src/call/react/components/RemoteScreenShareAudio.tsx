import { useEffect, useMemo, useRef } from 'react';
import { usePlaybackVolume } from '../hooks/usePlaybackVolume';
import { useRemoteParticipant } from '../hooks/useRemoteParticipant';

// The sound of their shared screen. Played here, outside the tiles, because
// a tile's <video> is remounted whenever it moves between the stage and the
// strip (or the grid), which would cut the sound for a moment each time.
export function RemoteScreenShareAudio() {
  const { screenShareStream } = useRemoteParticipant();
  const audioRef = useRef<HTMLAudioElement>(null);
  const volume = usePlaybackVolume('screenShare');
  const audioStream = useMemo(() => {
    const tracks = screenShareStream?.getAudioTracks() ?? [];
    return tracks.length ? new MediaStream(tracks) : null;
  }, [screenShareStream]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.srcObject = audioStream;
    return () => {
      audio.srcObject = null;
    };
  }, [audioStream]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  return <audio ref={audioRef} autoPlay hidden />;
}
