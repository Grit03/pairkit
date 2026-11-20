import { useCallback } from 'react';
import type { TrackSource } from '../../core/LocalParticipant';
import { useLocalParticipant } from './useLocalParticipant';

// Mirrors LiveKit's useTrackToggle({ source }).
export const useTrackToggle = ({ source }: { source: TrackSource }) => {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } =
    useLocalParticipant();
  const enabled =
    source === 'microphone' ? isMicrophoneEnabled : isCameraEnabled;

  const toggle = useCallback(() => {
    if (source === 'microphone')
      localParticipant.setMicrophoneEnabled(!enabled);
    else localParticipant.setCameraEnabled(!enabled);
  }, [localParticipant, source, enabled]);

  return {
    enabled,
    toggle,
    buttonProps: {
      'aria-pressed': enabled,
      'data-source': source,
      onClick: toggle,
    },
  };
};
