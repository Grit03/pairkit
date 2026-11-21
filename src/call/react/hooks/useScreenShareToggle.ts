import { useCallback, useState } from 'react';
import { useToast } from '../../../ui/toast';
import { createScreenShareTracks } from '../../core/localTracks';
import type { ScreenShareMode } from '../../core/mediaQuality';
import {
  getScreenShareErrorMessage,
  isPermissionDenied,
  SYSTEM_AUDIO_DENIED_MESSAGE,
} from '../localMedia';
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
    async (
      sourceId: string,
      mode: ScreenShareMode,
      withSystemAudio: boolean,
    ) => {
      setIsPending(true);
      try {
        await window.desktop.chooseScreenSource(sourceId, withSystemAudio);
        const { video, audio } = await createScreenShareTracks(
          mode,
          withSystemAudio,
        );
        localParticipant.publishTrack('screen_share', video);
        // Without the "System Audio Recording" permission macOS still hands
        // out a sound track, created ended, with no error. Keep sharing the
        // picture and say why there is no sound.
        // https://www.electronjs.org/docs/latest/api/desktop-capturer#macos-versions-142-or-higher
        if (audio?.readyState === 'live')
          localParticipant.publishTrack('screen_share_audio', audio);
        else if (withSystemAudio) {
          audio?.stop();
          showToast(SYSTEM_AUDIO_DENIED_MESSAGE, 'error', {
            label: '설정 열기',
            onClick: () => window.desktop.openMediaSettings('screen'),
          });
        }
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
