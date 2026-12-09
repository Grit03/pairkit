// How the call screen is laid out, as pure rules. The hooks keep the user's
// choices; these functions turn them into what is shown.

// 'spotlight': the other person fills the screen, you float in a corner.
// 'split': both of you side by side at the same size.
export const VIEW_MODES = ['spotlight', 'split'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export const isViewMode = (value: unknown): value is ViewMode =>
  VIEW_MODES.some((mode) => mode === value);

// The tiles of a call with a shared screen, in the order they are shown.
export type TileId =
  | 'their-screen'
  | 'my-screen'
  | 'their-camera'
  | 'my-camera';

// A tile the user put on the stage, every tile at the same size ('grid'),
// or null for no choice (the default tile is on the stage).
export type TilePin = TileId | 'grid' | null;

export type SharingState = {
  hasTheirScreen: boolean;
  hasMyScreen: boolean;
  isMini: boolean;
};

// Any shared screen switches to tiles. The mini window is too small for
// tiles: it shows their screen if they share, else just them.
export const getCallLayout = (
  { hasTheirScreen, hasMyScreen, isMini }: SharingState,
  viewMode: ViewMode,
): ViewMode | 'screen' => {
  if (hasTheirScreen || (hasMyScreen && !isMini)) return 'screen';
  if (isMini) return 'spotlight';
  return viewMode;
};

export const getTiles = ({
  hasTheirScreen,
  hasMyScreen,
}: SharingState): TileId[] => [
  ...(hasTheirScreen ? (['their-screen'] as const) : []),
  ...(hasMyScreen ? (['my-screen'] as const) : []),
  'their-camera',
  'my-camera',
];

// The tile on the stage, or null when every tile is the same size.
// Their screen is the default: in a pair call it is what you are there to
// look at. Without it, your own screen is: you shared it to talk about it.
export const getFocusedTile = (
  { hasTheirScreen, hasMyScreen, isMini }: SharingState,
  tiles: TileId[],
  pin: TilePin,
): TileId | null => {
  // The mini window has room for one video only, and shows no own screen.
  if (isMini) return hasTheirScreen ? 'their-screen' : 'their-camera';
  if (pin === 'grid') return null;
  const defaultTile = hasTheirScreen
    ? 'their-screen'
    : hasMyScreen
      ? 'my-screen'
      : 'their-camera';
  return tiles.find((tile) => tile === pin) ?? defaultTile;
};
