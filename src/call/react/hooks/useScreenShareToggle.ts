import { useCallback, useState } from 'react';
import { useToast } from '../../../ui/toast';
import { createScreenShareTracks } from '../../core/localTracks';
import type { ScreenShareMode } from '../../core/mediaQuality';
import { getScreenShareErrorMessage, isPermissionDenied } from '../localMedia';
import { useLocalParticipant } from './useLocalParticipant';

// Screen share counterpart of useTrackToggle (LiveKit covers both with
// useTrackToggle({ source: Track.Source.ScreenShare })). Starting needs a
// source from the picker, so it is a separate call from stopping.
export const useScreenShareToggle = () => {
  const { localParticipant, isScreenShareEnabled } = useLocalParticipant();
  const showToast = useToast();
  // Capturing starts a moment after the pick: no double starts meanwhile.
  const [isPending, setIsPending] = useState(false);

  const start = useCallback(
    async (sourceId: string, mode: ScreenShareMode) => {
      setIsPending(true);
      try {
        await window.desktop.chooseScreenSource(sourceId, false);
        const { video, audio } = await createScreenShareTracks(mode, false);
        localParticipant.publishTrack('screen_share', video);
        if (audio) localParticipant.publishTrack('screen_share_audio', audio);
      } catch (error) {
        console.error(error);
        showToast(
          getScreenShareErrorMessage(error),
          'error',
          isPermissionDenied(error)
            ? {
                label: '설정 열기',
                onClick: () => window.desktop.openMediaSettings('screen'),
              }
            : undefined,
        );
      } finally {
        setIsPending(false);
      }
    },
    [localParticipant, showToast],
  );

  const stop = useCallback(
    () => localParticipant.unpublishTrack('screen_share'),
    [localParticipant],
  );

  return { enabled: isScreenShareEnabled, isPending, start, stop };
};
