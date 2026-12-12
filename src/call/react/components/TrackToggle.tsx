import { Mic, MicOff, Video, VideoOff, type LucideIcon } from 'lucide-react';
import type { DeviceSource } from '../../core/LocalParticipant';
import { useShortcut } from '../hooks/useShortcut';
import { useTrackToggle } from '../hooks/useTrackToggle';
import { ControlButton } from './ControlButton';

const TRACKS: Record<
  DeviceSource,
  {
    on: LucideIcon;
    off: LucideIcon;
    turnOff: string;
    turnOn: string;
    shortcut?: string;
  }
> = {
  microphone: {
    on: Mic,
    off: MicOff,
    turnOff: '음소거',
    turnOn: '음소거 해제',
    shortcut: 'M',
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

// The mic or camera on/off button.
export function TrackToggle({ source, onTurnOn }: TrackToggleProps) {
  const { enabled, buttonProps } = useTrackToggle({ source });
  const track = TRACKS[source];
  const Icon = enabled ? track.on : track.off;
  const onClick = !enabled && onTurnOn ? onTurnOn : buttonProps.onClick;
  // Same as a click, and also ignored while the device is opening.
  useShortcut(track.shortcut, buttonProps.disabled ? undefined : onClick);

  return (
    <ControlButton
      {...buttonProps}
      onClick={onClick}
      label={enabled ? track.turnOff : track.turnOn}
      tone={enabled ? 'default' : 'off'}
      shortcut={track.shortcut}
    >
      <Icon aria-hidden />
    </ControlButton>
  );
}
