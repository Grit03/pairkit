import { useCallback, useEffect, useState } from 'react';

// The desktop "picture-in-picture": the same window shrinks and floats on top.
export const useMiniWindow = () => {
  // Content height in CSS pixels while mini, null while normal.
  const [miniHeight, setMiniHeight] = useState<number | null>(null);
  const isMini = miniHeight !== null;

  const toggleMini = useCallback(async () => {
    const { height } = await window.desktop.setMiniMode(!isMini);
    setMiniHeight(isMini ? null : height);
  }, [isMini]);

  // Never leave the window floating after the call screen goes away.
  useEffect(
    () => () => {
      window.desktop.setMiniMode(false);
    },
    [],
  );

  return {
    isMini,
    toggleMini,
    // Video pixels the mini window can actually show (2x on Retina).
    videoHeightInDevicePixels: isMini
      ? Math.round(miniHeight * window.devicePixelRatio)
      : null,
  };
};
