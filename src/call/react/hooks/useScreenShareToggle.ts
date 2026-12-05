import { useCallback, useState } from 'react';
import { useToast } from '../../../ui/toast';
import { createScreenShareTracks } from '../../core/localTracks';
import {
  DEFAULT_SCREEN_SHARE_MODE,
  type ScreenShareMode,
} from '../../core/mediaQuality';
import {
  getScreenShareErrorMessage,
  isPermissionDenied,
  SYSTEM_AUDIO_DENIED_MESSAGE,
} from '../localMedia';
import { saveScreenShareMode, saveShareSystemAudio } from '../settings';
import { useLocalParticipant } from './useLocalParticipant';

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

  // Captures whatever source the main process was just told to hand out.
  const capture = useCallback(
    async (
      choose: () => Promise<void>,
      mode: ScreenShareMode,
      withSystemAudio: boolean,
    ) => {
      setIsPending(true);
      try {
        await choose();
        const isAudioShared = localParticipant.publishScreenShare(
          await createScreenShareTracks(mode, withSystemAudio),
        );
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

  const start = useCallback(
    (sourceId: string, mode: ScreenShareMode, withSystemAudio: boolean) =>
      capture(
        () => window.desktop.chooseScreenSource(sourceId, withSystemAudio),
        mode,
        withSystemAudio,
      ),
    [capture],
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

  // Turning sound off just drops its track. Sound can't be added to a
  // running capture, so turning it on captures the same screen again, with
  // sound; the main process remembers which screen that is.
  const changeSystemAudio = useCallback(
    async (shareSystemAudio: boolean) => {
      saveShareSystemAudio(shareSystemAudio);
      if (!shareSystemAudio)
        return localParticipant.unpublishTrack('screen_share_audio');
      await capture(
        () => window.desktop.chooseSharedScreenSource(true),
        localParticipant.screenShareMode ?? DEFAULT_SCREEN_SHARE_MODE,
        true,
      );
    },
    [capture, localParticipant],
  );

  return {
    enabled: isScreenShareEnabled,
    isPending,
    mode: screenShareMode,
    isSystemAudioShared: isScreenShareAudioEnabled,
    start,
    stop,
    changeMode,
    changeSystemAudio,
  };
};
