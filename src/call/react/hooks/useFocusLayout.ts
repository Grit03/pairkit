import { useCallback, useState } from 'react';

// The tiles of a call with a shared screen, in the order they are shown.
export type TileId =
  | 'their-screen'
  | 'my-screen'
  | 'their-camera'
  | 'my-camera';

type FocusLayoutOptions = {
  hasTheirScreen: boolean;
  hasMyScreen: boolean;
  isMini: boolean;
};

// Discord-style tiles: each screen is a tile next to the people, and the
// clicked tile takes the stage (LiveKit's FocusLayout). Or every tile at
// the same size ('grid', LiveKit's GridLayout).
// When they start sharing, their screen goes on the stage by itself, like
// KakaoTalk: in a pair call the screen is what you are there to look at.
// Your own screen never does: with the whole screen shared, the call
// window would show itself inside itself, smaller every frame.
export const useFocusLayout = ({
  hasTheirScreen,
  hasMyScreen,
  isMini,
}: FocusLayoutOptions) => {
  // null: no choice made, the default tile is on the stage.
  const [pinned, setPinned] = useState<TileId | 'grid' | null>(null);
  const [hadTheirScreen, setHadTheirScreen] = useState(hasTheirScreen);

  // Adjust state during render instead of in an effect.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (hasTheirScreen !== hadTheirScreen) {
    setHadTheirScreen(hasTheirScreen);
    if (hasTheirScreen) setPinned(null);
  }

  const tiles: TileId[] = [
    ...(hasTheirScreen ? (['their-screen'] as const) : []),
    ...(hasMyScreen ? (['my-screen'] as const) : []),
    'their-camera',
    'my-camera',
  ];
  // A pinned screen that stopped is forgotten, so sharing again does not
  // put your own screen back on the stage.
  if (pinned !== null && pinned !== 'grid' && !tiles.includes(pinned)) {
    setPinned(null);
  }
  const defaultTile: TileId = hasTheirScreen ? 'their-screen' : 'their-camera';
  // The mini window has room for one video only: the default one.
  const isGrid = pinned === 'grid' && !isMini;
  const pinnedTile = tiles.find((tile) => tile === pinned);
  const focused = isGrid
    ? null
    : isMini
      ? defaultTile
      : (pinnedTile ?? defaultTile);

  const toggleGrid = useCallback(
    () => setPinned((current) => (current === 'grid' ? null : 'grid')),
    [],
  );

  return { tiles, focused, isGrid, focus: setPinned, toggleGrid };
};
