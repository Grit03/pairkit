import { Mic, MicOff, Video, VideoOff, type LucideIcon } from 'lucide-react';
import type { DeviceSource } from '../../core/LocalParticipant';
import { useTrackToggle } from '../hooks/useTrackToggle';
import { ControlButton } from './ControlButton';

const TRACKS: Record<
  DeviceSource,
  { on: LucideIcon; off: LucideIcon; turnOff: string; turnOn: string }
> = {
  microphone: {
    on: Mic,
    off: MicOff,
    turnOff: '음소거',
    turnOn: '음소거 해제',
  },
  camera: {
    on: Video,
    off: VideoOff,
    turnOff: '카메라 끄기',
    turnOn: '카메라 켜기',
  },
};

type TrackToggleProps = {
  source: DeviceSource;
  // Replaces the default turn-on, e.g. to show a camera preview first.
  onTurnOn?: () => void;
};

// Mirrors LiveKit's <TrackToggle source={...} />.
export function TrackToggle({ source, onTurnOn }: TrackToggleProps) {
  const { enabled, buttonProps } = useTrackToggle({ source });
  const track = TRACKS[source];
  const Icon = enabled ? track.on : track.off;

  return (
    <ControlButton
      {...buttonProps}
      onClick={!enabled && onTurnOn ? onTurnOn : buttonProps.onClick}
      label={enabled ? track.turnOff : track.turnOn}
      tone={enabled ? 'default' : 'off'}
    >
      <Icon aria-hidden />
    </ControlButton>
  );
}
