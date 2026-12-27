import { FuItem, FuResult, HandContext, HandDecomposition } from './types';
import { isDragon, isYaochuu, tileIdToZhName, WIND_LABEL_ZH, WIND_TILE_ID } from './tiles';
import { isHandClosed, isPinfu } from './yaku';

export function calculateFu(ctx: HandContext, decomp: HandDecomposition): FuResult {
  // Kokushi Musou -> Yakuman (no Fu)
  if (decomp.shape === 'kokushi') {
    return {
      rawFu: 0,
      roundedFu: 0,
      items: [{ label: '特殊役满牌型', detail: '国士无双不计算符数', fu: 0 }],
      isFixed: true,
      fixedReason: '国士无双为役满牌型，不计符数',
    };
  }

  // Chiitoitsu -> Fixed 25 Fu
  if (decomp.shape === 'chiitoitsu') {
    return {
      rawFu: 25,
      roundedFu: 25,
      items: [{ label: '七对子固定符', detail: '七对子固定为 25 符，不进位且不计自摸/雀头/听牌符', fu: 25 }],
      isFixed: true,
      fixedReason: '七对子固定 25 符',
    };
  }

  const closed = isHandClosed(ctx);
  const pinfu = isPinfu(ctx, decomp);

  // Pinfu Tsumo -> Fixed 20 Fu
  if (pinfu && ctx.winType === 'tsumo') {
    return {
      rawFu: 20,
      roundedFu: 20,
      items: [{ label: '平和自摸', detail: '底符 20 符，平和自摸不加自摸 2 符，固定 20 符', fu: 20 }],
      isFixed: true,
      fixedReason: '平和自摸固定 20 符',
    };
  }

  const items: FuItem[] = [];
  let rawFu = 20;
  items.push({ label: '副底（底符）', detail: '和牌基础符数', fu: 20 });

  // Win method Fu
  if (ctx.winType === 'ron' && closed) {
    rawFu += 10;
    items.push({ label: '门前清荣和', detail: '门清状态下荣和 +10 符', fu: 10 });
  } else if (ctx.winType === 'tsumo' && !pinfu) {
    rawFu += 2;
    items.push({ label: '自摸符', detail: '非平和牌型自摸 +2 符', fu: 2 });
  }

  // Meld Fu
  for (const g of decomp.groups) {
    if (g.kind === 'shuntsu' || g.kind === 'toitsu') continue;

    const yaochuu = isYaochuu(g.tileId);
    const tileName = tileIdToZhName(g.tileId);
    const kindTag = yaochuu ? '幺九/字牌' : '中张牌';

    if (g.kind === 'koutsu') {
      const fu = g.isOpen ? (yaochuu ? 4 : 2) : yaochuu ? 8 : 4;
      rawFu += fu;
      const openLabel = g.isOpen
        ? g.fromMeld
          ? '明刻（碰）'
          : '明刻（荣和成刻）'
        : '暗刻';
      items.push({
        label: `${kindTag}${openLabel}`,
        detail: `${tileName}×3`,
        fu,
      });
    } else if (g.kind === 'kantsu') {
      const fu = g.isOpen ? (yaochuu ? 16 : 8) : yaochuu ? 32 : 16;
      rawFu += fu;
      const openLabel = g.isOpen ? (g.meldType === 'kakan' ? '加杠（明杠）' : '明杠') : '暗杠';
      items.push({
        label: `${kindTag}${openLabel}`,
        detail: `${tileName}×4`,
        fu,
      });
    }
  }

  // Pair Fu (Yakuhai pair; double wind = +4 in Majsoul/Tenhou standard)
  const pairId = decomp.pairTileId!;
  const isRoundWindPair = pairId === WIND_TILE_ID[ctx.roundWind];
  const isSeatWindPair = pairId === WIND_TILE_ID[ctx.seatWind];
  if (isDragon(pairId)) {
    rawFu += 2;
    items.push({ label: '三元牌雀头', detail: `${tileIdToZhName(pairId)}对子 +2 符`, fu: 2 });
  } else if (isRoundWindPair && isSeatWindPair) {
    rawFu += 4;
    items.push({
      label: '连风雀头',
      detail: `${WIND_LABEL_ZH[ctx.roundWind]}既是场风又是自风（+2+2 = +4 符）`,
      fu: 4,
    });
  } else if (isRoundWindPair) {
    rawFu += 2;
    items.push({ label: '场风雀头', detail: `场风 ${WIND_LABEL_ZH[ctx.roundWind]} 对子 +2 符`, fu: 2 });
  } else if (isSeatWindPair) {
    rawFu += 2;
    items.push({ label: '自风雀头', detail: `自风 ${WIND_LABEL_ZH[ctx.seatWind]} 对子 +2 符`, fu: 2 });
  }

  // Wait Fu
  if (decomp.waitType === 'kanchan') {
    rawFu += 2;
    items.push({ label: '嵌张听牌', detail: `听顺子中间张（${tileIdToZhName(ctx.winTile.id)}）+2 符`, fu: 2 });
  } else if (decomp.waitType === 'penchan') {
    rawFu += 2;
    items.push({ label: '边张听牌', detail: `听 12 等 3 或 89 等 7（${tileIdToZhName(ctx.winTile.id)}）+2 符`, fu: 2 });
  } else if (decomp.waitType === 'tanki') {
    rawFu += 2;
    items.push({ label: '单骑听牌', detail: `听雀头（${tileIdToZhName(ctx.winTile.id)}）+2 符`, fu: 2 });
  }

  // Open Pinfu-shaped Ron (食平和形荣和 -> minimum 30 Fu)
  if (!closed && ctx.winType === 'ron' && rawFu === 20) {
    items.push({
      label: '副露平和形补正',
      detail: '副露无加符荣和（食平和形）按规则固定计为 30 符',
      fu: 10,
    });
    return {
      rawFu: 20,
      roundedFu: 30,
      items,
      isFixed: true,
      fixedReason: '副露平和形荣和固定 30 符',
    };
  }

  const roundedFu = Math.ceil(rawFu / 10) * 10;

  return {
    rawFu,
    roundedFu,
    items,
    isFixed: false,
  };
}
