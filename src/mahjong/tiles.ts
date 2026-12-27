import { Suit, TileInstance, Wind } from './types';

export const WIND_TILE_ID: Record<Wind, number> = {
  east: 27,
  south: 28,
  west: 29,
  north: 30,
};

export const WIND_LABEL_ZH: Record<Wind, string> = {
  east: '东',
  south: '南',
  west: '西',
  north: '北',
};

export const WIND_CHAR_JP: Record<Wind, string> = {
  east: '東',
  south: '南',
  west: '西',
  north: '北',
};

export const TERMINAL_IDS = new Set([0, 8, 9, 17, 18, 26]);
export const HONOR_IDS = new Set([27, 28, 29, 30, 31, 32, 33]);
export const YAOCHUU_IDS = new Set([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]);
export const GREEN_IDS = new Set([19, 20, 21, 23, 25, 32]); // 2s, 3s, 4s, 6s, 8s, 發
export const RED_PEACOCK_IDS = new Set([18, 22, 24, 26, 33]); // 1s, 5s, 7s, 9s, 中
export const RED_ONE_DOT_GREEN_IDS = new Set([19, 20, 21, 23, 25]); // 2s, 3s, 4s, 6s, 8s

export function getSuit(id: number): Suit {
  if (id < 9) return 'm';
  if (id < 18) return 'p';
  if (id < 27) return 's';
  return 'z';
}

/** Returns 1..9 for suits, 1..7 for honors */
export function getNumber(id: number): number {
  if (id < 9) return id + 1;
  if (id < 18) return id - 9 + 1;
  if (id < 27) return id - 18 + 1;
  return id - 27 + 1;
}

export function isHonor(id: number): boolean {
  return id >= 27;
}

export function isTerminal(id: number): boolean {
  return TERMINAL_IDS.has(id);
}

export function isYaochuu(id: number): boolean {
  return YAOCHUU_IDS.has(id);
}

export function isSimple(id: number): boolean {
  return !YAOCHUU_IDS.has(id);
}

export function isDragon(id: number): boolean {
  return id >= 31 && id <= 33;
}

export function isWind(id: number): boolean {
  return id >= 27 && id <= 30;
}

export function getDoraFromIndicator(indicatorId: number): number {
  if (indicatorId < 27) {
    const suitStart = Math.floor(indicatorId / 9) * 9;
    return suitStart + ((indicatorId - suitStart + 1) % 9);
  }
  if (indicatorId <= 30) {
    return 27 + ((indicatorId - 27 + 1) % 4);
  }
  return 31 + ((indicatorId - 31 + 1) % 3);
}

export function getIndicatorFromDora(doraId: number): number {
  if (doraId < 27) {
    const suitStart = Math.floor(doraId / 9) * 9;
    return suitStart + ((doraId - suitStart + 8) % 9);
  }
  if (doraId <= 30) {
    return 27 + ((doraId - 27 + 3) % 4);
  }
  return 31 + ((doraId - 31 + 2) % 3);
}

export function tileIdFromCode(suit: Suit, num: number): number {
  if (suit === 'm') return num - 1;
  if (suit === 'p') return 9 + (num - 1);
  if (suit === 's') return 18 + (num - 1);
  return 27 + (num - 1);
}

export function tileToCode(tile: TileInstance): string {
  const suit = getSuit(tile.id);
  const num = getNumber(tile.id);
  if (tile.isRed && num === 5 && suit !== 'z') {
    return `0${suit}`;
  }
  return `${num}${suit}`;
}

export function tileIdToZhName(id: number): string {
  const suit = getSuit(id);
  const num = getNumber(id);
  const zhNums = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (suit === 'm') return `${zhNums[num]}万`;
  if (suit === 'p') return `${zhNums[num]}筒`;
  if (suit === 's') return `${zhNums[num]}索`;
  const honors = ['', '东', '南', '西', '北', '白', '发', '中'];
  return honors[num];
}

export function tileToZhName(tile: TileInstance): string {
  const base = tileIdToZhName(tile.id);
  return tile.isRed ? `赤${base}` : base;
}

/**
 * Parse compact MPSZ notation like "123m055p789s11z" into TileInstance[].
 * '0' denotes red five (赤5).
 */
export function parseTiles(notation: string): TileInstance[] {
  const result: TileInstance[] = [];
  const digits: string[] = [];
  for (const ch of notation.replace(/\s+/g, '')) {
    if (ch >= '0' && ch <= '9') {
      digits.push(ch);
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      for (const d of digits) {
        const isRed = d === '0';
        const num = isRed ? 5 : Number(d);
        result.push({
          id: tileIdFromCode(ch, num),
          ...(isRed ? { isRed: true } : {}),
        });
      }
      digits.length = 0;
    }
  }
  return result;
}

export function sortTiles(tiles: TileInstance[]): TileInstance[] {
  return [...tiles].sort((a, b) => {
    if (a.id !== b.id) return a.id - b.id;
    return (a.isRed ? 1 : 0) - (b.isRed ? 1 : 0);
  });
}

export function countTileIds(tiles: TileInstance[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) {
    counts[t.id]++;
  }
  return counts;
}
