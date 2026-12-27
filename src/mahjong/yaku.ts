import { HandContext, HandDecomposition, ParsedGroup, TileInstance, YakuMatch } from './types';
import {
  countTileIds,
  getNumber,
  getSuit,
  GREEN_IDS,
  HONOR_IDS,
  isDragon,
  isHonor,
  isSimple,
  isTerminal,
  isWind,
  isYaochuu,
  RED_ONE_DOT_GREEN_IDS,
  RED_PEACOCK_IDS,
  WIND_LABEL_ZH,
  WIND_TILE_ID,
} from './tiles';

export function getAllTiles(ctx: HandContext): TileInstance[] {
  const tiles: TileInstance[] = [...ctx.closedTiles, ctx.winTile];
  for (const m of ctx.melds) {
    tiles.push(...m.tiles);
  }
  return tiles;
}

export function isHandClosed(ctx: HandContext): boolean {
  return ctx.melds.every((m) => m.type === 'ankan');
}

export function isPinfu(ctx: HandContext, decomp: HandDecomposition): boolean {
  if (!isHandClosed(ctx)) return false;
  if (decomp.shape !== 'standard') return false;
  if (decomp.waitType !== 'ryanmen') return false;

  const melds = decomp.groups.filter((g) => g.kind !== 'toitsu');
  if (melds.length !== 4 || !melds.every((g) => g.kind === 'shuntsu')) return false;

  const pairId = decomp.pairTileId!;
  if (isDragon(pairId)) return false;
  if (pairId === WIND_TILE_ID[ctx.roundWind]) return false;
  if (pairId === WIND_TILE_ID[ctx.seatWind]) return false;

  return true;
}

function getGroupTileIds(g: ParsedGroup): number[] {
  if (g.kind === 'shuntsu') return [g.tileId, g.tileId + 1, g.tileId + 2];
  return [g.tileId];
}

export function evaluateYaku(ctx: HandContext, decomp: HandDecomposition): YakuMatch[] {
  const closed = isHandClosed(ctx);
  const allTiles = getAllTiles(ctx);
  const allTileIds = allTiles.map((t) => t.id);
  const allUniqueIds = new Set(allTileIds);
  const counts14 = countTileIds([...ctx.closedTiles, ctx.winTile]);

  const yakuman: YakuMatch[] = [];

  // =========================================================
  // 1. CHECK YAKUMAN (Standard + Local when enabled)
  // =========================================================

  // Tenhou / Chiihou
  if (ctx.isTenhou && closed && ctx.seatWind === 'east' && ctx.winType === 'tsumo') {
    yakuman.push({ id: 'tenhou', name: '天和', jpName: '天和', han: 13, yakumanMultiplier: 1 });
  }
  if (ctx.isChiihou && closed && ctx.seatWind !== 'east' && ctx.winType === 'tsumo') {
    yakuman.push({ id: 'chiihou', name: '地和', jpName: '地和', han: 13, yakumanMultiplier: 1 });
  }

  // Local: Renhou (人和)
  if (ctx.includeLocalYaku && ctx.isRenhou && closed && ctx.seatWind !== 'east' && ctx.winType === 'ron') {
    yakuman.push({ id: 'renhou', name: '人和', jpName: '人和', han: 13, yakumanMultiplier: 1, isLocal: true });
  }

  // Local: 石上三年 (Double Riichi + Haitei / Houtei)
  if (ctx.includeLocalYaku && ctx.isDoubleRiichi && (ctx.isHaitei || ctx.isHoutei)) {
    yakuman.push({
      id: 'ishinouenimosannen',
      name: '石上三年',
      jpName: '石の上にも三年',
      han: 13,
      yakumanMultiplier: 1,
      isLocal: true,
    });
  }

  // Kokushi Musou
  if (decomp.shape === 'kokushi') {
    if (decomp.waitType === 'kokushi13') {
      yakuman.push({
        id: 'kokushi13',
        name: '国士无双十三面',
        jpName: '国士無双十三面待ち',
        han: 26,
        yakumanMultiplier: 2,
      });
    } else {
      yakuman.push({
        id: 'kokushi',
        name: '国士无双',
        jpName: '国士無双',
        han: 13,
        yakumanMultiplier: 1,
      });
    }
    return yakuman;
  }

  // Local: 大七星 (7 distinct honor pairs, closed) - supersedes 字一色
  let isDaishichisei = false;
  if (ctx.includeLocalYaku && ctx.melds.length === 0) {
    const all7HonorsPairs =
      counts14[27] === 2 &&
      counts14[28] === 2 &&
      counts14[29] === 2 &&
      counts14[30] === 2 &&
      counts14[31] === 2 &&
      counts14[32] === 2 &&
      counts14[33] === 2;
    if (all7HonorsPairs) {
      isDaishichisei = true;
      yakuman.push({
        id: 'daishichisei',
        name: '大七星',
        jpName: '大七星',
        han: 26,
        yakumanMultiplier: 2,
        isLocal: true,
      });
    }
  }

  // Tsuuiisou (字一色)
  if (!isDaishichisei && allTileIds.every((id) => isHonor(id))) {
    yakuman.push({ id: 'tsuuiisou', name: '字一色', jpName: '字一色', han: 13, yakumanMultiplier: 1 });
  }

  // Chinroutou (清老头)
  if (allTileIds.every((id) => isTerminal(id))) {
    yakuman.push({ id: 'chinroutou', name: '清老头', jpName: '清老頭', han: 13, yakumanMultiplier: 1 });
  }

  // Ryuuiisou (绿一色)
  if (allTileIds.every((id) => GREEN_IDS.has(id))) {
    yakuman.push({ id: 'ryuuiisou', name: '绿一色', jpName: '緑一色', han: 13, yakumanMultiplier: 1 });
  }

  // Local: 红一点 (2s,3s,4s,6s,8s + at least one 中)
  if (
    ctx.includeLocalYaku &&
    allUniqueIds.has(33) &&
    allTileIds.every((id) => RED_ONE_DOT_GREEN_IDS.has(id) || id === 33)
  ) {
    yakuman.push({ id: 'kouitten', name: '红一点', jpName: '紅一点', han: 13, yakumanMultiplier: 1, isLocal: true });
  }

  // Local: 红孔雀 (1s,5s,7s,9s,中)
  if (ctx.includeLocalYaku && allTileIds.every((id) => RED_PEACOCK_IDS.has(id))) {
    yakuman.push({ id: 'benikujaku', name: '红孔雀', jpName: '紅孔雀', han: 13, yakumanMultiplier: 1, isLocal: true });
  }

  // Chuuren Poutou & Junsei Chuuren Poutou (九莲宝灯 / 纯正九莲宝灯)
  if (ctx.melds.length === 0) {
    const suits = new Set(allTileIds.map((id) => getSuit(id)));
    if (suits.size === 1) {
      const suit = [...suits][0];
      if (suit !== 'z') {
        const start = suit === 'm' ? 0 : suit === 'p' ? 9 : 18;
        const base = [3, 1, 1, 1, 1, 1, 1, 1, 3];
        let matchesChuuren = true;
        for (let i = 0; i < 9; i++) {
          if (counts14[start + i] < base[i]) {
            matchesChuuren = false;
            break;
          }
        }
        if (matchesChuuren) {
          const winRank = ctx.winTile.id - start;
          const isJunsei = counts14[start + winRank] - 1 === base[winRank];
          if (isJunsei) {
            yakuman.push({
              id: 'junsei_chuuren',
              name: '纯正九莲宝灯',
              jpName: '純正九蓮宝燈',
              han: 26,
              yakumanMultiplier: 2,
            });
          } else {
            yakuman.push({
              id: 'chuuren',
              name: '九莲宝灯',
              jpName: '九蓮宝燈',
              han: 13,
              yakumanMultiplier: 1,
            });
          }
        }
      }
    }
  }

  // Local: 大车轮 / 大竹林 / 大数邻 (2..8 each x2 in one suit, closed)
  if (ctx.includeLocalYaku && ctx.melds.length === 0) {
    const checkWheel = (start: number) => {
      for (let r = 1; r <= 7; r++) {
        if (counts14[start + r] !== 2) return false;
      }
      return counts14[start] === 0 && counts14[start + 8] === 0;
    };
    if (checkWheel(9)) {
      yakuman.push({ id: 'daisharin', name: '大车轮', jpName: '大車輪', han: 13, yakumanMultiplier: 1, isLocal: true });
    } else if (checkWheel(18)) {
      yakuman.push({ id: 'daichikurin', name: '大竹林', jpName: '大竹林', han: 13, yakumanMultiplier: 1, isLocal: true });
    } else if (checkWheel(0)) {
      yakuman.push({ id: 'daisuuring', name: '大数邻', jpName: '大数隣', han: 13, yakumanMultiplier: 1, isLocal: true });
    }
  }

  // Local: 百万石 (All manzu, sum of numbers >= 100)
  if (ctx.includeLocalYaku && allTileIds.every((id) => getSuit(id) === 'm')) {
    const sum = allTileIds.reduce((acc, id) => acc + getNumber(id), 0);
    if (sum >= 100) {
      yakuman.push({
        id: 'hyakumangoku',
        name: '百万石',
        jpName: '百万石',
        han: 13,
        yakumanMultiplier: 1,
        isLocal: true,
        note: `万子点数总和 ${sum} ≥ 100`,
      });
    }
  }

  // Standard-shape Yakuman
  if (decomp.shape === 'standard') {
    const melds = decomp.groups.filter((g) => g.kind !== 'toitsu');
    const pairId = decomp.pairTileId!;

    // Suuankou & Suuankou Tanki
    const concealedTriplets = melds.filter((g) => (g.kind === 'koutsu' || g.kind === 'kantsu') && !g.isOpen).length;
    if (concealedTriplets === 4) {
      if (decomp.waitType === 'tanki') {
        yakuman.push({
          id: 'suuankou_tanki',
          name: '四暗刻单骑',
          jpName: '四暗刻単騎',
          han: 26,
          yakumanMultiplier: 2,
        });
      } else {
        yakuman.push({
          id: 'suuankou',
          name: '四暗刻',
          jpName: '四暗刻',
          han: 13,
          yakumanMultiplier: 1,
        });
      }
    }

    // Daisangen (大三元)
    const dragonTriplets = melds.filter((g) => (g.kind === 'koutsu' || g.kind === 'kantsu') && isDragon(g.tileId)).length;
    if (dragonTriplets === 3) {
      yakuman.push({ id: 'daisangen', name: '大三元', jpName: '大三元', han: 13, yakumanMultiplier: 1 });
    }

    // Daisuushii / Shousuushii (大四喜 / 小四喜)
    const windTriplets = melds.filter((g) => (g.kind === 'koutsu' || g.kind === 'kantsu') && isWind(g.tileId)).length;
    if (windTriplets === 4) {
      yakuman.push({ id: 'daisuushii', name: '大四喜', jpName: '大四喜', han: 26, yakumanMultiplier: 2 });
    } else if (windTriplets === 3 && isWind(pairId)) {
      yakuman.push({ id: 'shousuushii', name: '小四喜', jpName: '小四喜', han: 13, yakumanMultiplier: 1 });
    }

    // Suukantsu (四杠子)
    const kanCount = melds.filter((g) => g.kind === 'kantsu').length;
    if (kanCount === 4) {
      yakuman.push({ id: 'suukantsu', name: '四杠子', jpName: '四槓子', han: 13, yakumanMultiplier: 1 });
    }

    // Local: 四连刻 (4 consecutive triplets/kans in same suit)
    if (ctx.includeLocalYaku) {
      const suitTriplets = melds
        .filter((g) => (g.kind === 'koutsu' || g.kind === 'kantsu') && !isHonor(g.tileId))
        .map((g) => g.tileId)
        .sort((a, b) => a - b);
      if (
        suitTriplets.length === 4 &&
        getSuit(suitTriplets[0]) === getSuit(suitTriplets[3]) &&
        suitTriplets[1] === suitTriplets[0] + 1 &&
        suitTriplets[2] === suitTriplets[0] + 2 &&
        suitTriplets[3] === suitTriplets[0] + 3
      ) {
        yakuman.push({ id: 'suurenkou', name: '四连刻', jpName: '四連刻', han: 13, yakumanMultiplier: 1, isLocal: true });
      }
    }

    // Local: 东北新干线 (123m + 456m + 789m + 東/北刻子与雀头)
    if (ctx.includeLocalYaku) {
      const shuntsuIds = new Set(melds.filter((g) => g.kind === 'shuntsu').map((g) => g.tileId));
      const hasManzuIttsu = shuntsuIds.has(0) && shuntsuIds.has(3) && shuntsuIds.has(6);
      const tripletIds = melds.filter((g) => g.kind === 'koutsu' || g.kind === 'kantsu').map((g) => g.tileId);
      const hasEastNorth =
        (tripletIds.includes(27) && pairId === 30) || (tripletIds.includes(30) && pairId === 27);
      if (hasManzuIttsu && hasEastNorth) {
        yakuman.push({
          id: 'touhoku_shinkansen',
          name: '东北新干线',
          jpName: '東北新幹線',
          han: 13,
          yakumanMultiplier: 1,
          isLocal: true,
        });
      }
    }
  }

  // If any Yakuman exists, regular Yaku do NOT apply
  if (yakuman.length > 0) {
    return yakuman;
  }

  // =========================================================
  // 2. REGULAR YAKU (Standard + Local when enabled)
  // =========================================================
  const yaku: YakuMatch[] = [];

  // Situational Yaku
  if (ctx.isDoubleRiichi && closed) {
    yaku.push({ id: 'double_riichi', name: '两立直', jpName: 'ダブル立直', han: 2 });
  } else if (ctx.isRiichi && closed) {
    yaku.push({ id: 'riichi', name: '立直', jpName: '立直', han: 1 });
  }

  if (ctx.isIppatsu && (ctx.isRiichi || ctx.isDoubleRiichi) && closed) {
    yaku.push({ id: 'ippatsu', name: '一发', jpName: '一発', han: 1 });
  }

  if (closed && ctx.winType === 'tsumo') {
    yaku.push({ id: 'menzen_tsumo', name: '门前清自摸和', jpName: '門前清自摸和', han: 1 });
  }

  if (ctx.isHaitei && ctx.winType === 'tsumo') {
    yaku.push({ id: 'haitei', name: '海底摸月', jpName: '海底摸月', han: 1 });
  }
  if (ctx.isHoutei && ctx.winType === 'ron') {
    yaku.push({ id: 'houtei', name: '河底捞鱼', jpName: '河底撈魚', han: 1 });
  }
  if (ctx.isRinshan && ctx.winType === 'tsumo') {
    yaku.push({ id: 'rinshan', name: '岭上开花', jpName: '嶺上開花', han: 1 });
  }
  if (ctx.isChankan && ctx.winType === 'ron') {
    yaku.push({ id: 'chankan', name: '抢杠', jpName: '槍槓', han: 1 });
  }

  // Local situational yaku
  if (ctx.includeLocalYaku) {
    if (ctx.isTsubameGaeshi && ctx.winType === 'ron') {
      yaku.push({ id: 'tsubame_gaeshi', name: '燕返', jpName: '燕返し', han: 1, isLocal: true });
    }
    if (ctx.isKanburi && ctx.winType === 'ron') {
      yaku.push({ id: 'kanburi', name: '杠振', jpName: '槓振り', han: 1, isLocal: true });
    }
    // 十二落抬 (4 open melds leaving single tanki wait)
    const openMeldsCount = ctx.melds.filter((m) => m.type !== 'ankan').length;
    if (openMeldsCount === 4 && decomp.shape === 'standard') {
      yaku.push({ id: 'juuni_rakkai', name: '十二落抬', jpName: '十二落抬', han: 1, isLocal: true });
    }
  }

  // Tanyao (断幺九)
  if (allTileIds.every((id) => isSimple(id))) {
    yaku.push({ id: 'tanyao', name: '断幺九', jpName: '断么九', han: 1 });
  }

  // Local: 五门齐 (m, p, s, wind, dragon all present)
  if (ctx.includeLocalYaku) {
    const hasM = allTileIds.some((id) => id < 9);
    const hasP = allTileIds.some((id) => id >= 9 && id < 18);
    const hasS = allTileIds.some((id) => id >= 18 && id < 27);
    const hasWind = allTileIds.some((id) => isWind(id));
    const hasDragon = allTileIds.some((id) => isDragon(id));
    if (hasM && hasP && hasS && hasWind && hasDragon) {
      yaku.push({ id: 'uumenchi', name: '五门齐', jpName: '五門斉', han: 2, isLocal: true });
    }
  }

  // Chiitoitsu
  if (decomp.shape === 'chiitoitsu') {
    yaku.push({ id: 'chiitoitsu', name: '七对子', jpName: '七対子', han: 2 });
  }

  // Honroutou (混老头 - applies to both standard and chiitoi)
  const hasHonors = allTileIds.some((id) => isHonor(id));
  const hasTerminals = allTileIds.some((id) => isTerminal(id));
  const isHonroutou = allTileIds.every((id) => isYaochuu(id)) && hasHonors && hasTerminals;
  if (isHonroutou) {
    yaku.push({ id: 'honroutou', name: '混老头', jpName: '混老頭', han: 2 });
  }

  // Chinitsu / Honitsu (清一色 / 混一色)
  const numberSuits = new Set(allTileIds.filter((id) => !isHonor(id)).map((id) => getSuit(id)));
  if (numberSuits.size === 1) {
    if (!hasHonors) {
      yaku.push({
        id: 'chinitsu',
        name: '清一色',
        jpName: '清一色',
        han: closed ? 6 : 5,
        note: closed ? undefined : '副露减1番',
      });
    } else {
      yaku.push({
        id: 'honitsu',
        name: '混一色',
        jpName: '混一色',
        han: closed ? 3 : 2,
        note: closed ? undefined : '副露减1番',
      });
    }
  }

  // Standard 4-meld + 1-pair Yaku
  if (decomp.shape === 'standard') {
    const melds = decomp.groups.filter((g) => g.kind !== 'toitsu');
    const pairId = decomp.pairTileId!;
    const shuntsus = melds.filter((g) => g.kind === 'shuntsu');
    const triplets = melds.filter((g) => g.kind === 'koutsu' || g.kind === 'kantsu');

    // Pinfu (平和)
    if (isPinfu(ctx, decomp)) {
      yaku.push({ id: 'pinfu', name: '平和', jpName: '平和', han: 1 });
    }

    // Yakuhai (役牌)
    const roundWindId = WIND_TILE_ID[ctx.roundWind];
    const seatWindId = WIND_TILE_ID[ctx.seatWind];
    for (const g of triplets) {
      if (g.tileId === 31) yaku.push({ id: 'yakuhai_haku', name: '役牌：白', jpName: '役牌 白', han: 1 });
      if (g.tileId === 32) yaku.push({ id: 'yakuhai_hatsu', name: '役牌：发', jpName: '役牌 發', han: 1 });
      if (g.tileId === 33) yaku.push({ id: 'yakuhai_chun', name: '役牌：中', jpName: '役牌 中', han: 1 });
      if (g.tileId === roundWindId) {
        yaku.push({
          id: 'yakuhai_round',
          name: `场风：${WIND_LABEL_ZH[ctx.roundWind]}`,
          jpName: `場風 ${WIND_LABEL_ZH[ctx.roundWind]}`,
          han: 1,
        });
      }
      if (g.tileId === seatWindId) {
        yaku.push({
          id: 'yakuhai_seat',
          name: `自风：${WIND_LABEL_ZH[ctx.seatWind]}`,
          jpName: `自風 ${WIND_LABEL_ZH[ctx.seatWind]}`,
          han: 1,
        });
      }
    }

    // Iipeikou / Ryanpeikou / Local Isshoku Sanjun
    const shuntsuCountMap = new Map<number, number>();
    for (const s of shuntsus) {
      shuntsuCountMap.set(s.tileId, (shuntsuCountMap.get(s.tileId) ?? 0) + 1);
    }
    const shuntsuCounts = [...shuntsuCountMap.values()];
    const identicalPairs = shuntsuCounts.reduce((acc, c) => acc + Math.floor(c / 2), 0);
    const hasTripleShuntsu = shuntsuCounts.some((c) => c >= 3);

    const hasRyanpeikou = closed && identicalPairs === 2;
    if (hasRyanpeikou) {
      yaku.push({ id: 'ryanpeikou', name: '二杯口', jpName: '二盃口', han: 3 });
    } else if (ctx.includeLocalYaku && hasTripleShuntsu) {
      yaku.push({
        id: 'isshoku_sanjun',
        name: '一色三同顺',
        jpName: '一色三同順',
        han: closed ? 3 : 2,
        isLocal: true,
        note: closed ? undefined : '副露减1番',
      });
    } else if (closed && identicalPairs === 1) {
      yaku.push({ id: 'iipeikou', name: '一杯口', jpName: '一盃口', han: 1 });
    }

    // Sanshoku Doujun (三色同顺)
    const shuntsuByNum = new Map<number, Set<string>>();
    for (const s of shuntsus) {
      const n = getNumber(s.tileId);
      if (!shuntsuByNum.has(n)) shuntsuByNum.set(n, new Set());
      shuntsuByNum.get(n)!.add(getSuit(s.tileId));
    }
    for (const suitSet of shuntsuByNum.values()) {
      if (suitSet.size === 3) {
        yaku.push({
          id: 'sanshoku_doujun',
          name: '三色同顺',
          jpName: '三色同順',
          han: closed ? 2 : 1,
          note: closed ? undefined : '副露减1番',
        });
        break;
      }
    }

    // Ittsu (一气通贯)
    for (const start of [0, 9, 18]) {
      if (shuntsuCountMap.has(start) && shuntsuCountMap.has(start + 3) && shuntsuCountMap.has(start + 6)) {
        yaku.push({
          id: 'ittsu',
          name: '一气通贯',
          jpName: '一気通貫',
          han: closed ? 2 : 1,
          note: closed ? undefined : '副露减1番',
        });
        break;
      }
    }

    // Toitoi (对对和)
    if (triplets.length === 4) {
      yaku.push({ id: 'toitoi', name: '对对和', jpName: '対々和', han: 2 });
    }

    // Sanankou (三暗刻)
    const concealedTriplets = triplets.filter((g) => !g.isOpen).length;
    if (concealedTriplets === 3) {
      yaku.push({ id: 'sanankou', name: '三暗刻', jpName: '三暗刻', han: 2 });
    }

    // Sanshoku Doukou (三色同刻)
    const tripletByNum = new Map<number, Set<string>>();
    for (const t of triplets) {
      if (isHonor(t.tileId)) continue;
      const n = getNumber(t.tileId);
      if (!tripletByNum.has(n)) tripletByNum.set(n, new Set());
      tripletByNum.get(n)!.add(getSuit(t.tileId));
    }
    for (const suitSet of tripletByNum.values()) {
      if (suitSet.size === 3) {
        yaku.push({ id: 'sanshoku_doukou', name: '三色同刻', jpName: '三色同刻', han: 2 });
        break;
      }
    }

    // Local: 三连刻 (3 consecutive triplets/kans in same suit)
    if (ctx.includeLocalYaku) {
      const suitTripletIds = new Set(triplets.filter((g) => !isHonor(g.tileId)).map((g) => g.tileId));
      let hasSanrenkou = false;
      for (const id of suitTripletIds) {
        if (getNumber(id) <= 7 && suitTripletIds.has(id + 1) && suitTripletIds.has(id + 2)) {
          hasSanrenkou = true;
          break;
        }
      }
      if (hasSanrenkou) {
        yaku.push({ id: 'sanrenkou', name: '三连刻', jpName: '三連刻', han: 2, isLocal: true });
      }
    }

    // Sankantsu (三杠子)
    const kanCount = melds.filter((g) => g.kind === 'kantsu').length;
    if (kanCount === 3) {
      yaku.push({ id: 'sankantsu', name: '三杠子', jpName: '三槓子', han: 2 });
    }

    // Shousangen (小三元)
    const dragonTriplets = triplets.filter((g) => isDragon(g.tileId)).length;
    if (dragonTriplets === 2 && isDragon(pairId)) {
      yaku.push({ id: 'shousangen', name: '小三元', jpName: '小三元', han: 2 });
    }

    // Chanta / Junchan (混全带幺九 / 纯全带幺九)
    if (shuntsus.length > 0 && !isHonroutou) {
      const allGroupsHaveYaochuu = decomp.groups.every((g) =>
        getGroupTileIds(g).some((id) => isYaochuu(id))
      );
      if (allGroupsHaveYaochuu) {
        if (!hasHonors) {
          yaku.push({
            id: 'junchan',
            name: '纯全带幺九',
            jpName: '純全帯么九',
            han: closed ? 3 : 2,
            note: closed ? undefined : '副露减1番',
          });
        } else {
          yaku.push({
            id: 'chanta',
            name: '混全带幺九',
            jpName: '混全帯么九',
            han: closed ? 2 : 1,
            note: closed ? undefined : '副露减1番',
          });
        }
      }
    }
  }

  // Silence unused import warning
  void HONOR_IDS;

  return yaku;
}
