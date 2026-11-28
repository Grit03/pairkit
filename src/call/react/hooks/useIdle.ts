import { useEffect, useState, type RefObject } from 'react';
import { debounce } from '../debounce';

// True once the pointer has rested on `ref` for `timeoutMs`, false again on
// the next move. Used to hide the call controls while you watch.
export const useIdle = (
  ref: RefObject<HTMLElement | null>,
  timeoutMs: number,
) => {
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const goIdle = debounce(() => setIsIdle(true), timeoutMs);
    const wake = () => {
      setIsIdle(false);
      goIdle.run();
    };

    goIdle.run();
    element.addEventListener('pointermove', wake);
    element.addEventListener('keydown', wake);
    return () => {
      goIdle.cancel();
      element.removeEventListener('pointermove', wake);
      element.removeEventListener('keydown', wake);
    };
  }, [ref, timeoutMs]);

  return isIdle;
};
