import React from 'react';
import { Meld, TileInstance, WinType } from '../mahjong/types';
import { MahjongTile, TileSize } from './MahjongTile';

interface MeldDisplayProps {
  meld: Meld;
  size?: TileSize;
}

export const MeldDisplay: React.FC<MeldDisplayProps> = ({ meld, size = 'md' }) => {
  if (meld.type === 'ankan') {
    return (
      <div className="mj-meld mj-meld-ankan" title="暗杠">
        <MahjongTile faceDown size={size} />
        <MahjongTile tile={meld.tiles[1]} size={size} />
        <MahjongTile tile={meld.tiles[2]} size={size} />
        <MahjongTile faceDown size={size} />
      </div>
    );
  }

  if (meld.type === 'chi') {
    const calledIdx = meld.calledIndex ?? 0;
    const calledTile = meld.tiles[calledIdx];
    const others = meld.tiles.filter((_, i) => i !== calledIdx);
    return (
      <div className="mj-meld" title="吃">
        <MahjongTile tile={calledTile} rotated size={size} />
        {others.map((t, i) => (
          <MahjongTile key={i} tile={t} size={size} />
        ))}
      </div>
    );
  }

  if (meld.type === 'pon') {
    const calledIdx = meld.calledIndex ?? 0;
    return (
      <div className="mj-meld" title="碰">
        {meld.tiles.map((t, i) => (
          <MahjongTile key={i} tile={t} rotated={i === calledIdx} size={size} />
        ))}
      </div>
    );
  }

  if (meld.type === 'daiminkan') {
    const calledIdx = meld.calledIndex ?? 0;
    const pos = calledIdx === 0 ? 0 : calledIdx === 1 ? 1 : 3;
    return (
      <div className="mj-meld" title="大明杠">
        {meld.tiles.map((t, i) => (
          <MahjongTile key={i} tile={t} rotated={i === pos} size={size} />
        ))}
      </div>
    );
  }

  // Kakan (加杠): 3 tiles with the called tile rotated and the 4th tile stacked horizontally above it
  const calledIdx = meld.calledIndex ?? 0;
  const baseThree = meld.tiles.slice(0, 3);
  const addedTile = meld.tiles[3];
  return (
    <div className="mj-meld mj-meld-kakan" title="加杠">
      {baseThree.map((t, i) =>
        i === calledIdx ? (
          <div key={i} className="mj-kakan-stack">
            <MahjongTile tile={addedTile} rotated size={size} />
            <MahjongTile tile={t} rotated size={size} />
          </div>
        ) : (
          <MahjongTile key={i} tile={t} size={size} />
        )
      )}
    </div>
  );
};

interface HandDisplayProps {
  closedTiles: TileInstance[];
  winTile?: TileInstance;
  melds?: Meld[];
  winType?: WinType;
  size?: TileSize;
  showWinBadge?: boolean;
}

export const HandDisplay: React.FC<HandDisplayProps> = ({
  closedTiles,
  winTile,
  melds = [],
  winType,
  size = 'md',
  showWinBadge = true,
}) => {
  return (
    <div className="mj-hand-row">
      <div className="mj-primary-row">
        <div className="mj-closed-group">
          {closedTiles.map((t, i) => (
            <MahjongTile key={`${t.id}-${i}`} tile={t} size={size} />
          ))}
        </div>

        {winTile && (
          <div className="mj-win-slot">
            {showWinBadge && winType && (
              <span className={`mj-win-badge ${winType === 'tsumo' ? 'is-tsumo' : 'is-ron'}`}>
                {winType === 'tsumo' ? '自摸' : '荣和'}
              </span>
            )}
            <MahjongTile tile={winTile} size={size} highlight="win" />
          </div>
        )}
      </div>

      {melds.length > 0 && (
        <div className="mj-melds-area">
          {melds.map((m, i) => (
            <MeldDisplay key={i} meld={m} size={size} />
          ))}
        </div>
      )}
    </div>
  );
};

interface DoraWallProps {
  indicators: TileInstance[];
  label: string;
  dimmed?: boolean;
  size?: TileSize;
}

export const DoraWall: React.FC<DoraWallProps> = ({
  indicators,
  label,
  dimmed = false,
  size = 'sm',
}) => {
  const slots = 5;
  return (
    <div className={`mj-dora-rack ${dimmed ? 'is-dimmed' : ''}`}>
      <div className="mj-dora-label">{label}</div>
      <div className="mj-dora-tiles">
        {Array.from({ length: slots }).map((_, idx) => {
          const tile = indicators[idx];
          if (tile) {
            return <MahjongTile key={idx} tile={tile} size={size} highlight="dora" />;
          }
          return <MahjongTile key={idx} faceDown size={size} />;
        })}
      </div>
    </div>
  );
};
