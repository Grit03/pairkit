import { Settings2, Volume2 } from 'lucide-react';
import { useId } from 'react';
import { useScreenShareToggle } from '../hooks/useScreenShareToggle';
import { SCREEN_SHARE_MODES } from './ScreenSharePicker';

// The gear next to "stop" while sharing: change the quality or the
// computer's sound without stopping and picking the screen again.
// A native popover: clicking outside or Esc closes it, focus returns.
// https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
export function ScreenShareSettingsMenu() {
  const {
    isPending,
    mode,
    isSystemAudioShared,
    canShareSystemAudio,
    changeMode,
    changeSystemAudio,
  } = useScreenShareToggle();
  const menuId = useId();

  return (
    <>
      <button
        type="button"
        className="share-settings-trigger"
        popoverTarget={menuId}
        aria-label="화면 공유 설정"
        title="화면 공유 설정"
      >
        <Settings2 aria-hidden />
      </button>
      <div id={menuId} popover="auto" className="share-settings">
        <fieldset className="share-settings-modes">
          <legend>화질</legend>
          {SCREEN_SHARE_MODES.map((option) => (
            <label key={option.mode} className="share-settings-option">
              <input
                type="radio"
                name={`${menuId}-mode`}
                checked={mode === option.mode}
                onChange={() => void changeMode(option.mode)}
              />
              <span>
                <strong>{option.title}</strong>
                <small>{option.detail}</small>
              </span>
            </label>
          ))}
        </fieldset>
        {canShareSystemAudio ? (
          <label className="share-settings-option share-settings-audio">
            <Volume2 aria-hidden />
            <span>
              <strong>컴퓨터 소리도 공유</strong>
              <small>영상, 음악 소리가 상대에게 들려요</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={isSystemAudioShared}
              disabled={isPending}
              onChange={(event) => void changeSystemAudio(event.target.checked)}
            />
          </label>
        ) : null}
      </div>
    </>
  );
}
