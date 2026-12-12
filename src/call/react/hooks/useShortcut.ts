import { useEffect } from 'react';
import { matchesShortcut } from '../shortcuts';

// Calls onPress when the shortcut for letter is pressed anywhere in the
// window. Without a letter or onPress, nothing listens.
export function useShortcut(
  letter: string | undefined,
  onPress: (() => void) | undefined,
) {
  useEffect(() => {
    if (!letter || !onPress) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Holding the keys down must not fire onPress over and over.
      if (event.repeat || !matchesShortcut(event, letter)) return;
      event.preventDefault();
      onPress();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [letter, onPress]);
}
