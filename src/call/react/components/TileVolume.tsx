import { Volume1, Volume2, VolumeX } from 'lucide-react';
import type { CSSProperties } from 'react';
import {
  setPlaybackVolume,
  togglePlaybackMute,
  usePlaybackVolume,
} from '../hooks/usePlaybackVolume';
import type { PlaybackSource } from '../settings';

const SOURCE_NAMES: Record<PlaybackSource, string> = {
  voice: '상대방 목소리',
  screenShare: '화면 공유 소리',
};

const iconFor = (volume: number) =>
  volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

// A small speaker button in the corner of a tile that plays sound. The
// up-down slider slides out while the pointer or focus is on it and tucks
// away after, so nothing is left open over the video. The button mutes and
// unmutes.
export function TileVolume({ source }: { source: PlaybackSource }) {
  const volume = usePlaybackVolume(source);
  const percent = Math.round(volume * 100);
  const name = SOURCE_NAMES[source];
  const isMuted = volume === 0;
  const Icon = iconFor(volume);

  return (
    <div className="tile-volume" data-muted={isMuted}>
      <input
        type="range"
        min={0}
        max={100}
        value={percent}
        style={{ '--level': `${percent}%` } as CSSProperties}
        aria-label={`${name} 크기`}
        aria-valuetext={`${percent}%`}
        onChange={(event) =>
          setPlaybackVolume(source, Number(event.target.value) / 100)
        }
      />
      <button
        type="button"
        aria-label={isMuted ? `${name} 켜기` : `${name} 끄기`}
        title={`${name} ${percent}%`}
        aria-pressed={isMuted}
        onClick={() => togglePlaybackMute(source)}
      >
        <Icon aria-hidden />
      </button>
    </div>
  );
}
