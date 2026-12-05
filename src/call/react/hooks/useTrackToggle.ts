import { useCallback, useState } from 'react';
import type { DeviceSource } from '../../core/LocalParticipant';
import { useToast } from '../../../ui/toast';
import {
  acquireTrack,
  getMediaErrorMessage,
  isPermissionDenied,
} from '../localMedia';
import { loadCameraDeviceId } from '../settings';
import { useLocalParticipant } from './useLocalParticipant';

// Turns the mic or camera on and off. Devices start off; the first
// turn-on asks for permission and opens the device.
export const useTrackToggle = ({ source }: { source: DeviceSource }) => {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } =
    useLocalParticipant();
  const enabled =
    source === 'microphone' ? isMicrophoneEnabled : isCameraEnabled;
  const showToast = useToast();
  // Opening a device takes a moment (and maybe an OS prompt): no double opens.
  const [isPending, setIsPending] = useState(false);

  const reportError = useCallback(
    (error: unknown) => {
      console.error(error);
      showToast(
        getMediaErrorMessage(source, error),
        'error',
        isPermissionDenied(error)
          ? {
              label: '설정 열기',
              onClick: () => window.desktop.openMediaSettings(source),
            }
          : undefined,
      );
    },
    [showToast, source],
  );

  const turnOn = useCallback(async () => {
    // A device that is already open is just switched back on.
    if (localParticipant.setTrackEnabled(source, true)) return;
    setIsPending(true);
    try {
      const deviceId = source === 'camera' ? loadCameraDeviceId() : undefined;
      localParticipant.publishTrack(
        source,
        await acquireTrack(source, deviceId),
      );
    } catch (error) {
      reportError(error);
    } finally {
      setIsPending(false);
    }
  }, [localParticipant, source, reportError]);

  const toggle = useCallback(() => {
    if (enabled) localParticipant.setTrackEnabled(source, false);
    else void turnOn();
  }, [localParticipant, source, enabled, turnOn]);

  return {
    enabled,
    isPending,
    toggle,
    buttonProps: {
      'aria-pressed': enabled,
      'data-source': source,
      disabled: isPending,
      onClick: toggle,
    },
  };
};
