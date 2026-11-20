import { useCallback, useEffect, useState } from 'react';

// The desktop "picture-in-picture": the same window shrinks and floats on top.
// Video quality follows on its own: the smaller <video> triggers adaptive stream.
export const useMiniWindow = () => {
  const [isMini, setIsMini] = useState(false);

  const toggleMini = useCallback(async () => {
    await window.desktop.setMiniMode(!isMini);
    setIsMini(!isMini);
  }, [isMini]);

  // Never leave the window floating after the call screen goes away.
  useEffect(
    () => () => {
      window.desktop.setMiniMode(false);
    },
    [],
  );

  return { isMini, toggleMini };
};
