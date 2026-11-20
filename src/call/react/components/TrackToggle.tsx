import type { TrackSource } from '../../core/LocalParticipant';
import { useTrackToggle } from '../hooks/useTrackToggle';

const LABELS: Record<TrackSource, { enabled: string; disabled: string }> = {
  microphone: { enabled: '음소거', disabled: '음소거 해제' },
  camera: { enabled: '카메라 끄기', disabled: '카메라 켜기' },
};

// Mirrors LiveKit's <TrackToggle source={...} />.
export function TrackToggle({ source }: { source: TrackSource }) {
  const { enabled, buttonProps } = useTrackToggle({ source });
  return (
    <button {...buttonProps}>
      {enabled ? LABELS[source].enabled : LABELS[source].disabled}
    </button>
  );
}
