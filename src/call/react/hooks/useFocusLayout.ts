import { useCallback, useState } from 'react';
import {
  getFocusedTile,
  getTiles,
  type SharingState,
  type TilePin,
} from '../callLayout';

// Tiles: each screen is a tile next to the people, and the clicked tile
// takes the stage. Or every tile at the same size ('grid').
// When either of you starts sharing, the stage goes back to the default.
export const useFocusLayout = (sharing: SharingState) => {
  const { hasTheirScreen, hasMyScreen } = sharing;
  const [pin, setPin] = useState<TilePin>(null);
  const [hadTheirScreen, setHadTheirScreen] = useState(hasTheirScreen);
  const [hadMyScreen, setHadMyScreen] = useState(hasMyScreen);

  // Adjust state during render instead of in an effect.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (hasTheirScreen !== hadTheirScreen) {
    setHadTheirScreen(hasTheirScreen);
    if (hasTheirScreen) setPin(null);
  }
  if (hasMyScreen !== hadMyScreen) {
    setHadMyScreen(hasMyScreen);
    if (hasMyScreen) setPin(null);
  }

  const tiles = getTiles(sharing);
  // A pinned screen that stopped is forgotten.
  if (pin !== null && pin !== 'grid' && !tiles.includes(pin)) setPin(null);
  const focused = getFocusedTile(sharing, tiles, pin);

  const toggleGrid = useCallback(
    () => setPin((current) => (current === 'grid' ? null : 'grid')),
    [],
  );

  return {
    tiles,
    focused,
    isGrid: focused === null,
    focus: setPin,
    toggleGrid,
  };
};
