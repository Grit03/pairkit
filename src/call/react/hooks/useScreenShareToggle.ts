import { useCallback, useState } from 'react';
import { useToast } from '../../../ui/toast';
import { createScreenShareTracks } from '../../core/localTracks';
import type { ScreenShareMode } from '../../core/mediaQuality';
import {
  getScreenShareErrorMessage,
  isPermissionDenied,
  saveScreenShareMode,
  saveShareSystemAudio,
  SYSTEM_AUDIO_DENIED_MESSAGE,
} from '../localMedia';
import { useLocalParticipant } from './useLocalParticipant';

// What the current share was started from, so its settings can be changed
// later without the picker. One share at a time in the whole app.
let currentShare: { sourceId: string; canShareSystemAudio: boolean } | null =
  null;

// Screen share counterpart of useTrackToggle. Starting needs a source from
// the picker, so it is a separate call from stopping.
export const useScreenShareToggle = () => {
  const {
    localParticipant,
    isScreenShareEnabled,
    screenShareMode,
    isScreenShareAudioEnabled,
  } = useLocalParticipant();
  const showToast = useToast();
  // Capturing starts a moment after the pick: no double starts meanwhile.
  const [isPending, setIsPending] = useState(false);

  const start = useCallback(
    async (
      sourceId: string,
      mode: ScreenShareMode,
      withSystemAudio: boolean,
      canShareSystemAudio: boolean,
    ) => {
      setIsPending(true);
      try {
        await window.desktop.chooseScreenSource(sourceId, withSystemAudio);
        const isAudioShared = localParticipant.publishScreenShare(
          await createScreenShareTracks(mode, withSystemAudio),
        );
        currentShare = { sourceId, canShareSystemAudio };
        // The picture is shared either way; say why there is no sound.
        if (withSystemAudio && !isAudioShared) {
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

  const changeMode = useCallback(
    async (mode: ScreenShareMode) => {
      saveScreenShareMode(mode);
      try {
        await localParticipant.setScreenShareMode(mode);
      } catch (error) {
        console.error(error);
        showToast('화질을 바꾸지 못했어요. 다시 시도해 주세요.', 'error');
      }
    },
    [localParticipant, showToast],
  );

  // Turning sound off just drops its track. Turning it on needs a new
  // capture of the same source, with sound: the main process only hands
  // out a source from its latest listing, so list once more first.
  const changeSystemAudio = useCallback(
    async (shareSystemAudio: boolean) => {
      saveShareSystemAudio(shareSystemAudio);
      if (!shareSystemAudio)
        return localParticipant.unpublishTrack('screen_share_audio');
      if (!currentShare) return;
      const { sourceId, canShareSystemAudio } = currentShare;
      try {
        await window.desktop.getScreenSources();
      } catch (error) {
        console.error(error);
        return showToast(getScreenShareErrorMessage(error), 'error');
      }
      await start(
        sourceId,
        localParticipant.screenShareMode ?? 'text',
        true,
        canShareSystemAudio,
      );
    },
    [localParticipant, showToast, start],
  );

  return {
    enabled: isScreenShareEnabled,
    isPending,
    mode: screenShareMode,
    isSystemAudioShared: isScreenShareAudioEnabled,
    canShareSystemAudio: currentShare?.canShareSystemAudio ?? false,
    start,
    stop,
    changeMode,
    changeSystemAudio,
  };
};
