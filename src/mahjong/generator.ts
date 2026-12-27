import { HandContext, Meld, TileInstance, Wind, WinType } from './types';
import { getNumber, GREEN_IDS, isHonor, parseTiles, RED_PEACOCK_IDS, sortTiles, WIND_TILE_ID } from './tiles';
import { scoreHand } from './scorer';

export type TrainingMode = 'all' | 'fu_focus' | 'open_melds' | 'high_score' | 'local_yaku';

export interface GeneratedProblem {
  id: string;
  context: HandContext;
  solution: ReturnType<typeof scoreHand>;
  tag: string;
}

const WINDS: Wind[] = ['east', 'south', 'west', 'north'];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function chance(p: number): boolean {
  return Math.random() < p;
}

class TilePool {
  remaining: number[];
  redAvailable: Record<number, boolean>;

  constructor() {
    this.remaining = new Array<number>(34).fill(4);
    this.redAvailable = { 4: true, 13: true, 22: true }; // 5m, 5p, 5s
  }

  canTake(id: number, count = 1): boolean {
    return this.remaining[id] >= count;
  }

  take(id: number, allowRed = true): TileInstance | null {
    if (this.remaining[id] <= 0) return null;
    this.remaining[id]--;
    let isRed = false;
    if (allowRed && this.redAvailable[id]) {
      // Probability of drawing the 1 red five out of remaining copies
      const copiesLeftIncludingThis = this.remaining[id] + 1;
      if (Math.random() < 1 / copiesLeftIncludingThis) {
        isRed = true;
        this.redAvailable[id] = false;
      }
    }
    return isRed ? { id, isRed: true } : { id };
  }

  takeSpecific(id: number, forceRed: boolean): TileInstance | null {
    if (this.remaining[id] <= 0) return null;
    if (forceRed) {
      if (!this.redAvailable[id]) return null;
      this.redAvailable[id] = false;
      this.remaining[id]--;
      return { id, isRed: true };
    }
    // If only 1 tile left and it must be red, take red
    if (this.remaining[id] === 1 && this.redAvailable[id]) {
      this.redAvailable[id] = false;
      this.remaining[id]--;
      return { id, isRed: true };
    }
    this.remaining[id]--;
    return { id };
  }

  drawRandom(allowRed = false): TileInstance {
    const avail: number[] = [];
    for (let i = 0; i < 34; i++) {
      if (this.remaining[i] > 0) avail.push(i);
    }
    const id = pick(avail);
    return this.take(id, allowRed)!;
  }
}

function pickRandomWind(preferEastSouth = true): Wind {
  if (preferEastSouth) {
    return chance(0.55) ? 'east' : chance(0.85) ? 'south' : pick(['west', 'north'] as const);
  }
  return pick(WINDS);
}

function buildDoraIndicators(pool: TilePool, kanCount: number, isRiichi: boolean): {
  doraIndicators: TileInstance[];
  uraDoraIndicators: TileInstance[];
} {
  const count = Math.min(5, 1 + kanCount);
  const doraIndicators: TileInstance[] = [];
  const uraDoraIndicators: TileInstance[] = [];
  for (let i = 0; i < count; i++) {
    doraIndicators.push(pool.drawRandom(false));
  }
  if (isRiichi) {
    for (let i = 0; i < count; i++) {
      uraDoraIndicators.push(pool.drawRandom(false));
    }
  }
  return { doraIndicators, uraDoraIndicators };
}

function generateStandardHand(
  includeLocalYaku: boolean,
  options: {
    forceClosed?: boolean;
    forceOpen?: boolean;
    forceKan?: boolean;
    theme?:
      | 'random'
      | 'pinfu'
      | 'tanyao'
      | 'toitoi'
      | 'honitsu'
      | 'chinitsu'
      | 'sanshoku'
      | 'ittsu'
      | 'chanta'
      | 'yakuhai'
      | 'ryanpeikou'
      | 'sanrenkou'
      | 'sanjun'
      | 'uumenchi'
      | 'juuni_rakkai';
  } = {}
): HandContext | null {
  const pool = new TilePool();
  const roundWind = pickRandomWind(true);
  const seatWind = pick(WINDS);
  const theme = options.theme ?? 'random';

  type GroupSpec = { kind: 'shuntsu' | 'koutsu' | 'kantsu'; tileId: number; open?: boolean; meldType?: Meld['type'] };
  const meldSpecs: GroupSpec[] = [];
  let pairId = -1;

  const tryAddShuntsu = (startId: number, open = false): boolean => {
    if (isHonor(startId) || getNumber(startId) > 7) return false;
    if (!pool.canTake(startId) || !pool.canTake(startId + 1) || !pool.canTake(startId + 2)) return false;
    meldSpecs.push({ kind: 'shuntsu', tileId: startId, open, meldType: open ? 'chi' : undefined });
    // Reserve temporarily by decrementing remaining? We'll allocate actual tiles right after choosing specs.
    pool.remaining[startId]--;
    pool.remaining[startId + 1]--;
    pool.remaining[startId + 2]--;
    return true;
  };

  const tryAddTriplet = (tileId: number, open = false, isKan = false): boolean => {
    const need = isKan ? 4 : 3;
    if (!pool.canTake(tileId, need)) return false;
    let meldType: Meld['type'] | undefined;
    if (isKan) {
      meldType = open ? (chance(0.5) ? 'daiminkan' : 'kakan') : 'ankan';
    } else if (open) {
      meldType = 'pon';
    }
    meldSpecs.push({ kind: isKan ? 'kantsu' : 'koutsu', tileId, open, meldType });
    pool.remaining[tileId] -= need;
    return true;
  };

  const trySetPair = (tileId: number): boolean => {
    if (!pool.canTake(tileId, 2)) return false;
    pairId = tileId;
    pool.remaining[tileId] -= 2;
    return true;
  };

  // Build themed melds
  if (theme === 'pinfu') {
    const nonYakuhaiPairs = [];
    for (let i = 0; i < 34; i++) {
      if (i >= 31) continue;
      if (i === WIND_TILE_ID[roundWind] || i === WIND_TILE_ID[seatWind]) continue;
      nonYakuhaiPairs.push(i);
    }
    trySetPair(pick(nonYakuhaiPairs));
    for (let tries = 0; tries < 40 && meldSpecs.length < 4; tries++) {
      const suitStart = pick([0, 9, 18]);
      const n = randInt(0, 6);
      tryAddShuntsu(suitStart + n, false);
    }
  } else if (theme === 'tanyao') {
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.45);
    const simpleIds = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15, 16, 19, 20, 21, 22, 23, 24, 25];
    trySetPair(pick(simpleIds));
    for (let tries = 0; tries < 50 && meldSpecs.length < 4; tries++) {
      const makeOpen = open && (meldSpecs.length === 0 || chance(0.45));
      if (chance(0.72)) {
        const suitStart = pick([0, 9, 18]);
        const n = randInt(1, 5); // 234..678
        tryAddShuntsu(suitStart + n, makeOpen);
      } else {
        const id = pick(simpleIds);
        tryAddTriplet(id, makeOpen, Boolean(options.forceKan && meldSpecs.length === 0));
      }
    }
  } else if (theme === 'toitoi') {
    const open = options.forceClosed ? false : chance(0.75);
    const candidates = Array.from({ length: 34 }, (_, i) => i);
    trySetPair(pick(candidates));
    for (let tries = 0; tries < 60 && meldSpecs.length < 4; tries++) {
      const id = pick(candidates);
      const isKan = (options.forceKan && meldSpecs.length === 0) || chance(0.16);
      const makeOpen = open && (meldSpecs.length < 2 || chance(0.55));
      tryAddTriplet(id, makeOpen, isKan);
    }
  } else if (theme === 'honitsu') {
    const suitStart = pick([0, 9, 18]);
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.45);
    const honorIds = [27, 28, 29, 30, 31, 32, 33];
    // At least 1 honor group or pair
    if (chance(0.5)) {
      tryAddTriplet(pick(honorIds), open && chance(0.6), chance(0.15));
      trySetPair(chance(0.4) ? pick(honorIds) : suitStart + randInt(0, 8));
    } else {
      trySetPair(pick(honorIds));
    }
    for (let tries = 0; tries < 60 && meldSpecs.length < 4; tries++) {
      const makeOpen = open && chance(0.45);
      if (chance(0.25)) {
        tryAddTriplet(pick(honorIds), makeOpen, chance(0.15));
      } else if (chance(0.75)) {
        tryAddShuntsu(suitStart + randInt(0, 6), makeOpen);
      } else {
        tryAddTriplet(suitStart + randInt(0, 8), makeOpen, chance(0.12));
      }
    }
  } else if (theme === 'chinitsu') {
    const suitStart = pick([0, 9, 18]);
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.35);
    trySetPair(suitStart + randInt(0, 8));
    for (let tries = 0; tries < 60 && meldSpecs.length < 4; tries++) {
      const makeOpen = open && chance(0.45);
      if (chance(0.78)) {
        tryAddShuntsu(suitStart + randInt(0, 6), makeOpen);
      } else {
        tryAddTriplet(suitStart + randInt(0, 8), makeOpen, chance(0.1));
      }
    }
  } else if (theme === 'sanshoku') {
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.35);
    const n = randInt(0, 6);
    tryAddShuntsu(0 + n, open && chance(0.4));
    tryAddShuntsu(9 + n, open && chance(0.3));
    tryAddShuntsu(18 + n, false);
    const pairPool = Array.from({ length: 34 }, (_, i) => i);
    for (let tries = 0; tries < 30 && pairId === -1; tries++) trySetPair(pick(pairPool));
    for (let tries = 0; tries < 40 && meldSpecs.length < 4; tries++) {
      const suitStart = pick([0, 9, 18]);
      if (chance(0.7)) tryAddShuntsu(suitStart + randInt(0, 6), false);
      else tryAddTriplet(pick(pairPool), open && chance(0.4), false);
    }
  } else if (theme === 'ittsu') {
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.4);
    const suitStart = pick([0, 9, 18]);
    tryAddShuntsu(suitStart + 0, open && chance(0.4));
    tryAddShuntsu(suitStart + 3, open && chance(0.3));
    tryAddShuntsu(suitStart + 6, false);
    for (let tries = 0; tries < 30 && pairId === -1; tries++) trySetPair(randInt(0, 33));
    for (let tries = 0; tries < 40 && meldSpecs.length < 4; tries++) {
      if (chance(0.65)) tryAddShuntsu(pick([0, 9, 18]) + randInt(0, 6), false);
      else tryAddTriplet(randInt(0, 33), open && chance(0.4), false);
    }
  } else if (theme === 'chanta') {
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.4);
    const yaochuuPairs = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    const edgeShuntsus = [0, 6, 9, 15, 18, 24];
    trySetPair(pick(yaochuuPairs));
    tryAddShuntsu(pick(edgeShuntsus), open && chance(0.4));
    for (let tries = 0; tries < 50 && meldSpecs.length < 4; tries++) {
      const makeOpen = open && chance(0.4);
      if (chance(0.6)) tryAddShuntsu(pick(edgeShuntsus), makeOpen);
      else tryAddTriplet(pick(yaochuuPairs), makeOpen, chance(0.15));
    }
  } else if (theme === 'ryanpeikou') {
    const s1 = pick([0, 9, 18]) + randInt(0, 6);
    const s2 = pick([0, 9, 18]) + randInt(0, 6);
    tryAddShuntsu(s1, false);
    tryAddShuntsu(s1, false);
    tryAddShuntsu(s2, false);
    tryAddShuntsu(s2, false);
    for (let tries = 0; tries < 30 && pairId === -1; tries++) trySetPair(randInt(0, 33));
  } else if (theme === 'sanrenkou') {
    const open = chance(0.4);
    const suitStart = pick([0, 9, 18]);
    const n = randInt(0, 6);
    tryAddTriplet(suitStart + n, open && chance(0.4), chance(0.15));
    tryAddTriplet(suitStart + n + 1, open && chance(0.3), false);
    tryAddTriplet(suitStart + n + 2, false, false);
    for (let tries = 0; tries < 30 && pairId === -1; tries++) trySetPair(randInt(0, 33));
    for (let tries = 0; tries < 30 && meldSpecs.length < 4; tries++) {
      if (chance(0.6)) tryAddShuntsu(pick([0, 9, 18]) + randInt(0, 6), false);
      else tryAddTriplet(randInt(0, 33), false, false);
    }
  } else if (theme === 'sanjun') {
    const open = chance(0.35);
    const s = pick([0, 9, 18]) + randInt(0, 6);
    tryAddShuntsu(s, open && chance(0.4));
    tryAddShuntsu(s, false);
    tryAddShuntsu(s, false);
    for (let tries = 0; tries < 30 && pairId === -1; tries++) trySetPair(randInt(0, 33));
    for (let tries = 0; tries < 30 && meldSpecs.length < 4; tries++) {
      if (chance(0.7)) tryAddShuntsu(pick([0, 9, 18]) + randInt(0, 6), false);
      else tryAddTriplet(randInt(0, 33), false, false);
    }
  } else if (theme === 'uumenchi') {
    const open = chance(0.45);
    tryAddShuntsu(0 + randInt(0, 6), open && chance(0.4));
    tryAddShuntsu(9 + randInt(0, 6), false);
    tryAddShuntsu(18 + randInt(0, 6), false);
    const windId = pick([27, 28, 29, 30]);
    const dragonId = pick([31, 32, 33]);
    if (chance(0.5)) {
      tryAddTriplet(dragonId, open && chance(0.5), false);
      trySetPair(windId);
    } else {
      tryAddTriplet(windId, open && chance(0.5), false);
      trySetPair(dragonId);
    }
  } else if (theme === 'juuni_rakkai') {
    const yakuhai = pick([31, 32, 33, WIND_TILE_ID[roundWind], WIND_TILE_ID[seatWind]]);
    tryAddTriplet(yakuhai, true, chance(0.2));
    for (let tries = 0; tries < 50 && meldSpecs.length < 4; tries++) {
      if (chance(0.6)) tryAddShuntsu(pick([0, 9, 18]) + randInt(0, 6), true);
      else tryAddTriplet(randInt(0, 33), true, chance(0.15));
    }
    for (let tries = 0; tries < 30 && pairId === -1; tries++) trySetPair(randInt(0, 33));
  } else {
    // 'yakuhai' or 'random'
    const open = options.forceOpen ? true : options.forceClosed ? false : chance(0.38);
    if (theme === 'yakuhai' || open) {
      const yakuhaiId = pick([31, 32, 33, WIND_TILE_ID[roundWind], WIND_TILE_ID[seatWind]]);
      tryAddTriplet(yakuhaiId, open && chance(0.7), Boolean(options.forceKan));
    }
    // Prefer interesting pairs (sometimes yakuhai/double wind pair for Fu training!)
    if (chance(0.28)) {
      trySetPair(pick([31, 32, 33, WIND_TILE_ID[roundWind], WIND_TILE_ID[seatWind]]));
    }
    for (let tries = 0; tries < 30 && pairId === -1; tries++) {
      trySetPair(randInt(0, 33));
    }
    for (let tries = 0; tries < 60 && meldSpecs.length < 4; tries++) {
      const makeOpen = open && (meldSpecs.length === 0 || chance(0.45));
      const makeKan = (options.forceKan && !meldSpecs.some((m) => m.kind === 'kantsu')) || chance(0.08);
      if (!makeKan && chance(0.68)) {
        tryAddShuntsu(pick([0, 9, 18]) + randInt(0, 6), makeOpen);
      } else {
        tryAddTriplet(randInt(0, 33), makeOpen, makeKan);
      }
    }
  }

  if (meldSpecs.length !== 4 || pairId === -1) return null;

  // Ensure at least 1 closed meld or pair remains for winTile (we always have pairId closed!)
  // Now restore pool remaining and actually allocate TileInstances (including occasional red fives!)
  const realPool = new TilePool();
  const melds: Meld[] = [];
  const closedTilesAll: TileInstance[] = [];

  for (const spec of meldSpecs) {
    if (spec.meldType) {
      if (spec.kind === 'shuntsu') {
        const tiles = [realPool.take(spec.tileId)!, realPool.take(spec.tileId + 1)!, realPool.take(spec.tileId + 2)!];
        melds.push({
          type: 'chi',
          tiles,
          calledIndex: randInt(0, 2),
          fromPlayer: 'kamicha',
        });
      } else if (spec.kind === 'koutsu') {
        const tiles = [realPool.take(spec.tileId)!, realPool.take(spec.tileId)!, realPool.take(spec.tileId)!];
        const fromPlayer = pick(['kamicha', 'toimen', 'shimocha'] as const);
        const calledIndex = fromPlayer === 'kamicha' ? 0 : fromPlayer === 'toimen' ? 1 : 2;
        melds.push({ type: 'pon', tiles, calledIndex, fromPlayer });
      } else {
        const tiles = [
          realPool.take(spec.tileId)!,
          realPool.take(spec.tileId)!,
          realPool.take(spec.tileId)!,
          realPool.take(spec.tileId)!,
        ];
        if (spec.meldType === 'ankan') {
          melds.push({ type: 'ankan', tiles, fromPlayer: 'self' });
        } else {
          const fromPlayer = pick(['kamicha', 'toimen', 'shimocha'] as const);
          const calledIndex = fromPlayer === 'kamicha' ? 0 : fromPlayer === 'toimen' ? 1 : 2;
          melds.push({ type: spec.meldType, tiles, calledIndex, fromPlayer });
        }
      }
    } else {
      if (spec.kind === 'shuntsu') {
        closedTilesAll.push(
          realPool.take(spec.tileId)!,
          realPool.take(spec.tileId + 1)!,
          realPool.take(spec.tileId + 2)!
        );
      } else {
        closedTilesAll.push(
          realPool.take(spec.tileId)!,
          realPool.take(spec.tileId)!,
          realPool.take(spec.tileId)!
        );
      }
    }
  }

  // Pair
  closedTilesAll.push(realPool.take(pairId)!, realPool.take(pairId)!);

  // Pick winTile from closedTilesAll
  let winIdx = randInt(0, closedTilesAll.length - 1);
  if (theme === 'pinfu') {
    // Pick an outer tile of a non-edge sequence so it's a ryanmen wait
    const ryanmenIndices: number[] = [];
    for (let i = 0; i < closedTilesAll.length - 2; i++) {
      const t = closedTilesAll[i];
      if (t.id === pairId) continue;
      const n = getNumber(t.id);
      if (n >= 2 && n <= 8) ryanmenIndices.push(i);
    }
    if (ryanmenIndices.length > 0) winIdx = pick(ryanmenIndices);
  }
  const winTile = closedTilesAll[winIdx];
  const closedTiles = sortTiles(closedTilesAll.filter((_, idx) => idx !== winIdx));

  const isClosed = melds.every((m) => m.type === 'ankan');
  const kanCount = melds.filter((m) => m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'kakan').length;
  const winType: WinType = options.forceKan && chance(0.55) ? 'tsumo' : chance(0.45) ? 'tsumo' : 'ron';

  // Situational flags
  let isRiichi = false;
  let isDoubleRiichi = false;
  let isIppatsu = false;
  let isHaitei = false;
  let isHoutei = false;
  let isRinshan = false;
  let isChankan = false;
  let isTsubameGaeshi = false;
  let isKanburi = false;

  if (isClosed && chance(0.58)) {
    if (chance(0.1)) isDoubleRiichi = true;
    else isRiichi = true;
    if (chance(0.24)) isIppatsu = true;
  }

  if (kanCount > 0 && winType === 'tsumo' && chance(0.4)) {
    isRinshan = true;
    isIppatsu = false;
  } else if (winType === 'tsumo' && chance(0.12)) {
    isHaitei = true;
  } else if (winType === 'ron' && chance(0.12)) {
    isHoutei = true;
  } else if (winType === 'ron' && realPool.remaining[winTile.id] >= 3 && chance(0.1)) {
    isChankan = true;
  } else if (includeLocalYaku && winType === 'ron' && chance(0.15)) {
    if (chance(0.55)) isTsubameGaeshi = true;
    else isKanburi = true;
  }

  const { doraIndicators, uraDoraIndicators } = buildDoraIndicators(
    realPool,
    kanCount,
    isRiichi || isDoubleRiichi
  );
  const honba = chance(0.48) ? 0 : randInt(1, 4);

  return {
    closedTiles,
    melds,
    winTile,
    winType,
    roundWind,
    seatWind,
    doraIndicators,
    uraDoraIndicators,
    honba,
    isRiichi,
    isDoubleRiichi,
    isIppatsu,
    isHaitei,
    isHoutei,
    isRinshan,
    isChankan,
    isTenhou: false,
    isChiihou: false,
    isRenhou: false,
    isTsubameGaeshi,
    isKanburi,
    includeLocalYaku,
  };
}

function generateChiitoitsuHand(includeLocalYaku: boolean): HandContext {
  const pool = new TilePool();
  const ids: number[] = [];
  while (ids.length < 7) {
    const id = randInt(0, 33);
    if (!ids.includes(id)) ids.push(id);
  }
  const all: TileInstance[] = [];
  for (const id of ids) {
    all.push(pool.take(id)!, pool.take(id)!);
  }
  const winIdx = randInt(0, all.length - 1);
  const winTile = all[winIdx];
  const closedTiles = sortTiles(all.filter((_, i) => i !== winIdx));
  const winType: WinType = chance(0.45) ? 'tsumo' : 'ron';
  const isRiichi = chance(0.65);
  const isDoubleRiichi = !isRiichi && chance(0.15);
  const isIppatsu = (isRiichi || isDoubleRiichi) && chance(0.25);
  const { doraIndicators, uraDoraIndicators } = buildDoraIndicators(pool, 0, isRiichi || isDoubleRiichi);

  return {
    closedTiles,
    melds: [],
    winTile,
    winType,
    roundWind: pickRandomWind(true),
    seatWind: pick(WINDS),
    doraIndicators,
    uraDoraIndicators,
    honba: chance(0.5) ? 0 : randInt(1, 3),
    isRiichi,
    isDoubleRiichi,
    isIppatsu,
    isHaitei: winType === 'tsumo' && chance(0.1),
    isHoutei: winType === 'ron' && chance(0.1),
    isRinshan: false,
    isChankan: false,
    isTenhou: false,
    isChiihou: false,
    includeLocalYaku,
  };
}

function generateYakumanHand(includeLocalYaku: boolean, preferLocal = false): HandContext {
  const pool = new TilePool();
  const roundWind = pickRandomWind(true);
  const seatWind = pick(WINDS);

  const standardTypes = [
    'kokushi',
    'kokushi13',
    'suuankou',
    'suuankou_tanki',
    'daisangen',
    'shousuushii',
    'daisuushii',
    'tsuuiisou',
    'chinroutou',
    'ryuuiisou',
    'chuuren',
    'junsei_chuuren',
    'suukantsu',
    'tenhou_chiihou',
  ] as const;

  const localTypes = [
    'daisharin',
    'daichikurin',
    'daisuuring',
    'daishichisei',
    'touhoku_shinkansen',
    'hyakumangoku',
    'kouitten',
    'benikujaku',
    'suurenkou',
    'ishinouenimosannen',
    'renhou',
  ] as const;

  const chosen =
    includeLocalYaku && (preferLocal || chance(0.45)) ? pick(localTypes) : pick(standardTypes);

  const makeFromNotation = (
    closedStr: string,
    winStr: string,
    melds: Meld[] = [],
    overrides: Partial<HandContext> = {}
  ): HandContext => {
    const closed = sortTiles(parseTiles(closedStr));
    const win = parseTiles(winStr)[0];
    for (const t of [...closed, win, ...melds.flatMap((m) => m.tiles)]) {
      pool.remaining[t.id] = Math.max(0, pool.remaining[t.id] - 1);
    }
    const kanCount = melds.filter((m) => m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'kakan').length;
    const isRiichi = Boolean(overrides.isRiichi || overrides.isDoubleRiichi);
    const { doraIndicators, uraDoraIndicators } = buildDoraIndicators(pool, kanCount, isRiichi);
    return {
      closedTiles: closed,
      melds,
      winTile: win,
      winType: overrides.winType ?? (chance(0.5) ? 'tsumo' : 'ron'),
      roundWind,
      seatWind: overrides.seatWind ?? seatWind,
      doraIndicators,
      uraDoraIndicators,
      honba: chance(0.55) ? 0 : randInt(1, 3),
      isRiichi: false,
      isDoubleRiichi: false,
      isIppatsu: false,
      isHaitei: false,
      isHoutei: false,
      isRinshan: false,
      isChankan: false,
      isTenhou: false,
      isChiihou: false,
      includeLocalYaku,
      ...overrides,
    };
  };

  switch (chosen) {
    case 'kokushi': {
      const yaochuu = ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z'];
      const pair = pick(yaochuu);
      const win = pick(yaochuu.filter((x) => x !== pair));
      const closed = [...yaochuu.filter((x) => x !== win), pair].join('');
      return makeFromNotation(closed, win);
    }
    case 'kokushi13': {
      const yaochuu = ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z'];
      const win = pick(yaochuu);
      return makeFromNotation(yaochuu.join(''), win);
    }
    case 'suuankou':
      return makeFromNotation('111m444p777s33p66z', '3p', [], { winType: 'tsumo' });
    case 'suuankou_tanki':
      return makeFromNotation('222m555p888s111z7z', '7z', [], { winType: chance(0.5) ? 'ron' : 'tsumo' });
    case 'daisangen': {
      const ponHaku: Meld = { type: 'pon', tiles: parseTiles('555z'), calledIndex: 0, fromPlayer: 'kamicha' };
      return makeFromNotation('666z777z34m88p', '5m', [ponHaku]);
    }
    case 'shousuushii': {
      const ponEast: Meld = { type: 'pon', tiles: parseTiles('111z'), calledIndex: 1, fromPlayer: 'toimen' };
      return makeFromNotation('222z333z44z56m', '7m', [ponEast]);
    }
    case 'daisuushii': {
      const ponEast: Meld = { type: 'pon', tiles: parseTiles('111z'), calledIndex: 0, fromPlayer: 'kamicha' };
      const ponSouth: Meld = { type: 'pon', tiles: parseTiles('222z'), calledIndex: 2, fromPlayer: 'shimocha' };
      return makeFromNotation('333z444z5p', '5p', [ponEast, ponSouth]);
    }
    case 'tsuuiisou': {
      const ponEast: Meld = { type: 'pon', tiles: parseTiles('111z'), calledIndex: 0, fromPlayer: 'kamicha' };
      return makeFromNotation('222z555z666z7z', '7z', [ponEast]);
    }
    case 'chinroutou': {
      const pon1m: Meld = { type: 'pon', tiles: parseTiles('111m'), calledIndex: 1, fromPlayer: 'toimen' };
      return makeFromNotation('999m111p999s1s', '1s', [pon1m]);
    }
    case 'ryuuiisou': {
      const choices = [
        () => makeFromNotation('234s234s666s888s6z', '6z'),
        () => {
          const ponHatsu: Meld = { type: 'pon', tiles: parseTiles('666z'), calledIndex: 0, fromPlayer: 'kamicha' };
          return makeFromNotation('234s234s666s8s', '8s', [ponHatsu]);
        },
      ];
      void GREEN_IDS;
      return pick(choices)();
    }
    case 'chuuren': {
      const suit = pick(['m', 'p', 's']);
      return makeFromNotation(`111234567899${suit}5${suit}`, `9${suit}`);
    }
    case 'junsei_chuuren': {
      const suit = pick(['m', 'p', 's']);
      const winNum = randInt(1, 9);
      return makeFromNotation(`1112345678999${suit}`, `${winNum}${suit}`);
    }
    case 'suukantsu': {
      const m1: Meld = { type: 'ankan', tiles: parseTiles('1111m'), fromPlayer: 'self' };
      const m2: Meld = { type: 'daiminkan', tiles: parseTiles('5555p'), calledIndex: 0, fromPlayer: 'kamicha' };
      const m3: Meld = { type: 'kakan', tiles: parseTiles('9999s'), calledIndex: 1, fromPlayer: 'toimen' };
      const m4: Meld = { type: 'daiminkan', tiles: parseTiles('5555z'), calledIndex: 2, fromPlayer: 'shimocha' };
      return makeFromNotation('7z', '7z', [m1, m2, m3, m4]);
    }
    case 'tenhou_chiihou': {
      const isEast = chance(0.5);
      return makeFromNotation('123m456p789s234m5p', '5p', [], {
        seatWind: isEast ? 'east' : 'south',
        winType: 'tsumo',
        isTenhou: isEast,
        isChiihou: !isEast,
      });
    }
    // Local Yakuman
    case 'daisharin':
      return makeFromNotation('2233445566778p', '8p');
    case 'daichikurin':
      return makeFromNotation('2233445566778s', '8s');
    case 'daisuuring':
      return makeFromNotation('2233445566778m', '8m');
    case 'daishichisei':
      return makeFromNotation('1122334455667z', '7z');
    case 'touhoku_shinkansen':
      return makeFromNotation('123456789m111z4z', '4z');
    case 'hyakumangoku':
      return chance(0.5)
        ? makeFromNotation('666m777m888m999m5m', '5m')
        : makeFromNotation('666m789m888m999m7m', '7m');
    case 'kouitten': {
      const ponChun: Meld = { type: 'pon', tiles: parseTiles('777z'), calledIndex: 0, fromPlayer: 'kamicha' };
      return makeFromNotation('234s234s666s8s', '8s', [ponChun]);
    }
    case 'benikujaku': {
      void RED_PEACOCK_IDS;
      const ponChun: Meld = { type: 'pon', tiles: parseTiles('777z'), calledIndex: 2, fromPlayer: 'shimocha' };
      return makeFromNotation('111s555s777s9s', '9s', [ponChun]);
    }
    case 'suurenkou': {
      const suit = pick(['m', 'p', 's']);
      const pon1: Meld = { type: 'pon', tiles: parseTiles(`333${suit}`), calledIndex: 0, fromPlayer: 'kamicha' };
      return makeFromNotation(`444${suit}555${suit}666${suit}7z`, '7z', [pon1]);
    }
    case 'ishinouenimosannen': {
      const isTsumo = chance(0.5);
      return makeFromNotation('234m456p678s34s99m', '5s', [], {
        winType: isTsumo ? 'tsumo' : 'ron',
        isDoubleRiichi: true,
        isHaitei: isTsumo,
        isHoutei: !isTsumo,
      });
    }
    case 'renhou':
      return makeFromNotation('234m567p345s78s22p', '6s', [], {
        seatWind: pick(['south', 'west', 'north'] as const),
        winType: 'ron',
        isRenhou: true,
      });
  }
}

export function generateProblem(
  mode: TrainingMode,
  includeLocalYaku: boolean
): GeneratedProblem {
  for (let attempt = 0; attempt < 150; attempt++) {
    let ctx: HandContext | null = null;
    let tag = '综合实战';

    if (mode === 'local_yaku' && includeLocalYaku) {
      if (chance(0.45)) {
        ctx = generateYakumanHand(true, true);
        tag = '古役役满';
      } else {
        const localTheme = pick(['sanrenkou', 'sanjun', 'uumenchi', 'juuni_rakkai'] as const);
        ctx = generateStandardHand(true, { theme: localTheme });
        tag = '古役挑战';
      }
    } else if (mode === 'fu_focus') {
      if (chance(0.18)) {
        ctx = generateChiitoitsuHand(includeLocalYaku);
        tag = '七对子25符';
      } else {
        const fuTheme = pick(['pinfu', 'tanyao', 'yakuhai', 'toitoi', 'chanta', 'random'] as const);
        ctx = generateStandardHand(includeLocalYaku, {
          theme: fuTheme,
          forceKan: chance(0.25),
        });
        tag = '符数精算';
      }
    } else if (mode === 'open_melds') {
      const openTheme = pick(['tanyao', 'yakuhai', 'toitoi', 'honitsu', 'sanshoku', 'ittsu', 'chanta'] as const);
      ctx = generateStandardHand(includeLocalYaku, {
        theme: openTheme,
        forceOpen: true,
        forceKan: chance(0.35),
      });
      tag = '副露与杠';
    } else if (mode === 'high_score') {
      if (chance(0.35)) {
        ctx = generateYakumanHand(includeLocalYaku);
        tag = '役满挑战';
      } else {
        const hiTheme = pick(['chinitsu', 'honitsu', 'ryanpeikou', 'sanshoku', 'ittsu', 'toitoi'] as const);
        ctx = generateStandardHand(includeLocalYaku, { theme: hiTheme, forceKan: chance(0.25) });
        tag = '高打点实战';
      }
    } else {
      // 'all' balanced distribution
      const roll = Math.random();
      if (roll < 0.08) {
        ctx = generateYakumanHand(includeLocalYaku, includeLocalYaku && chance(0.45));
        tag = '役满牌型';
      } else if (roll < 0.18) {
        ctx = generateChiitoitsuHand(includeLocalYaku);
        tag = '七对子';
      } else if (includeLocalYaku && roll < 0.34) {
        const localTheme = pick(['sanrenkou', 'sanjun', 'uumenchi', 'juuni_rakkai'] as const);
        ctx = generateStandardHand(true, { theme: localTheme });
        tag = '古役实战';
      } else {
        const t = pick([
          'pinfu',
          'tanyao',
          'yakuhai',
          'toitoi',
          'honitsu',
          'chinitsu',
          'sanshoku',
          'ittsu',
          'chanta',
          'ryanpeikou',
          'random',
        ] as const);
        ctx = generateStandardHand(includeLocalYaku, { theme: t });
        tag = '实战牌谱';
      }
    }

    if (!ctx) continue;

    // Fix daisangen fallback case where tile count might be 13 instead of 14
    const totalCount = ctx.closedTiles.length + 1 + ctx.melds.length * 3;
    if (totalCount !== 14) continue;

    const solution = scoreHand(ctx);
    if (!solution.valid) continue;

    // Mode-specific quality filters
    if (mode === 'fu_focus' && (solution.isYakuman || solution.totalHan >= 5)) {
      continue;
    }
    if (mode === 'high_score' && !solution.isYakuman && solution.rank === 'normal') {
      continue;
    }
    if (mode === 'local_yaku' && includeLocalYaku && !solution.yaku.some((y) => y.isLocal)) {
      continue;
    }

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      context: ctx,
      solution,
      tag,
    };
  }

  // Guaranteed valid fallback
  const fallback: HandContext = {
    closedTiles: sortTiles(parseTiles('234m456p34567s88p')),
    melds: [],
    winTile: parseTiles('8s')[0],
    winType: 'tsumo',
    roundWind: 'east',
    seatWind: 'south',
    doraIndicators: parseTiles('1z'),
    uraDoraIndicators: [],
    honba: 0,
    isRiichi: false,
    isDoubleRiichi: false,
    isIppatsu: false,
    isHaitei: false,
    isHoutei: false,
    isRinshan: false,
    isChankan: false,
    isTenhou: false,
    isChiihou: false,
    includeLocalYaku,
  };
  return {
    id: `fallback-${Date.now()}`,
    context: fallback,
    solution: scoreHand(fallback),
    tag: '经典牌型',
  };
}
