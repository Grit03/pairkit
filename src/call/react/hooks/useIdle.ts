import { useEffect, useState, type RefObject } from 'react';

// True once the pointer has rested on `ref` for `timeoutMs`, false again on
// the next move. Zoom and Meet hide their call chrome this way.
export const useIdle = (
  ref: RefObject<HTMLElement | null>,
  timeoutMs: number,
) => {
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    let timer = setTimeout(() => setIsIdle(true), timeoutMs);
    const wake = () => {
      setIsIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIsIdle(true), timeoutMs);
    };

    element.addEventListener('pointermove', wake);
    element.addEventListener('keydown', wake);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('pointermove', wake);
      element.removeEventListener('keydown', wake);
    };
  }, [ref, timeoutMs]);

  return isIdle;
};
