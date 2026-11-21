import type { TileId } from '../hooks/useFocusLayout';
import { LocalScreenShare } from './LocalScreenShare';
import { LocalVideo } from './LocalVideo';
import { RemoteCamera } from './RemoteCamera';
import { RemoteScreenShare } from './RemoteScreenShare';

const TILE_LABELS: Record<TileId, string> = {
  'their-screen': '상대방의 화면',
  'my-screen': '내 화면',
  'their-camera': '상대방',
  'my-camera': '나',
};

function TileContent({ tile }: { tile: TileId }) {
  switch (tile) {
    case 'their-screen':
      return <RemoteScreenShare />;
    case 'my-screen':
      return <LocalScreenShare />;
    case 'their-camera':
      return <RemoteCamera showLabel />;
    case 'my-camera':
      return <LocalVideo />;
  }
}

type TileProps = {
  tile: TileId;
  // Missing on the stage tile, which is already the big one.
  onFocus?: (tile: TileId) => void;
};

// A transparent button over the whole tile: the tile content has buttons of
// its own (fullscreen), and buttons cannot be nested.
function Tile({ tile, onFocus }: TileProps) {
  const focusLabel = `${TILE_LABELS[tile]} 크게 보기`;
  return (
    <div className="tile" data-tile={tile}>
      <TileContent tile={tile} />
      {onFocus ? (
        <button
          type="button"
          className="tile-focus"
          aria-label={focusLabel}
          title={focusLabel}
          onClick={() => onFocus(tile)}
        />
      ) : null}
    </div>
  );
}

type ScreenShareLayoutProps = {
  tiles: TileId[];
  // null shows every tile at the same size.
  focused: TileId | null;
  onFocus: (tile: TileId) => void;
};

// The call while a screen is shared. Focus view puts one tile on the stage
// and the others in a strip beside it (not over it, so no camera ever
// covers text on the screen), like LiveKit's FocusLayout + CarouselLayout.
export function ScreenShareLayout({
  tiles,
  focused,
  onFocus,
}: ScreenShareLayoutProps) {
  if (focused === null) {
    return (
      <div className="tile-layout" data-view="grid">
        {tiles.map((tile) => (
          <Tile key={tile} tile={tile} onFocus={onFocus} />
        ))}
      </div>
    );
  }

  return (
    <div className="tile-layout" data-view="focus">
      <div className="tile-stage">
        <Tile tile={focused} />
      </div>
      <div className="tile-strip">
        {tiles
          .filter((tile) => tile !== focused)
          .map((tile) => (
            <Tile key={tile} tile={tile} onFocus={onFocus} />
          ))}
      </div>
    </div>
  );
}
