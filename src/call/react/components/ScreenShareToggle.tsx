import { MonitorUp, MonitorX } from 'lucide-react';
import { useState } from 'react';
import { useScreenShareToggle } from '../hooks/useScreenShareToggle';
import { ControlButton } from './ControlButton';
import { ScreenSharePicker } from './ScreenSharePicker';

// The screen share button: off opens the picker, on stops sharing.
export function ScreenShareToggle() {
  const { enabled, isPending, start, stop } = useScreenShareToggle();
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const Icon = enabled ? MonitorX : MonitorUp;

  return (
    <>
      <ControlButton
        label={enabled ? '화면 공유 중지' : '화면 공유'}
        tone={enabled ? 'active' : 'default'}
        aria-pressed={enabled}
        disabled={isPending}
        onClick={enabled ? stop : () => setIsPickerOpen(true)}
      >
        <Icon aria-hidden />
      </ControlButton>
      {isPickerOpen ? (
        <ScreenSharePicker
          onConfirm={(sourceId, mode, withSystemAudio, canShareSystemAudio) => {
            setIsPickerOpen(false);
            void start(sourceId, mode, withSystemAudio, canShareSystemAudio);
          }}
          onCancel={() => setIsPickerOpen(false)}
        />
      ) : null}
    </>
  );
}
