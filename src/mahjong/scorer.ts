import {
  DoraBreakdown,
  HandContext,
  PaymentBreakdown,
  ScoreRank,
  ScoreResult,
} from './types';
import { getDoraFromIndicator } from './tiles';
import { decomposeHand } from './decompose';
import { evaluateYaku, getAllTiles } from './yaku';
import { calculateFu } from './fu';

export function ceil100(value: number): number {
  return Math.ceil(value / 100) * 100;
}

export function calculateDora(ctx: HandContext): DoraBreakdown {
  const allTiles = getAllTiles(ctx);
  const doraTiles = ctx.doraIndicators.map((ind) => getDoraFromIndicator(ind.id));
  const uraActive = ctx.isRiichi || ctx.isDoubleRiichi;
  const uraDoraTiles = uraActive ? ctx.uraDoraIndicators.map((ind) => getDoraFromIndicator(ind.id)) : [];

  let doraCount = 0;
  let uraDoraCount = 0;
  let akaDoraCount = 0;

  for (const tile of allTiles) {
    for (const d of doraTiles) {
      if (tile.id === d) doraCount++;
    }
    for (const u of uraDoraTiles) {
      if (tile.id === u) uraDoraCount++;
    }
    if (tile.isRed) akaDoraCount++;
  }

  return {
    doraCount,
    uraDoraCount,
    akaDoraCount,
    totalDora: doraCount + uraDoraCount + akaDoraCount,
    doraTiles,
    uraDoraTiles,
  };
}

function getRankAndBasePoints(
  totalHan: number,
  roundedFu: number,
  isYakuman: boolean,
  yakumanMultiplier: number
): { rank: ScoreRank; rankLabel: string; basePoints: number; baseExplain: string } {
  if (isYakuman) {
    const basePoints = 8000 * yakumanMultiplier;
    const labelMap: Record<number, { rank: ScoreRank; label: string }> = {
      1: { rank: 'yakuman', label: '役满' },
      2: { rank: 'double_yakuman', label: '双倍役满' },
      3: { rank: 'triple_yakuman', label: '三倍役满' },
      4: { rank: 'quadruple_yakuman', label: '四倍役满' },
    };
    const info = labelMap[yakumanMultiplier] ?? {
      rank: 'multi_yakuman' as ScoreRank,
      label: `${yakumanMultiplier}倍役满`,
    };
    return {
      rank: info.rank,
      rankLabel: info.label,
      basePoints,
      baseExplain: `${info.label}固定基本点 = 8000 × ${yakumanMultiplier} = ${basePoints}`,
    };
  }

  if (totalHan >= 13) {
    return {
      rank: 'kazoe_yakuman',
      rankLabel: '累计役满',
      basePoints: 8000,
      baseExplain: `${totalHan} 番 ≥ 13 番，按累计役满计，固定基本点 = 8000`,
    };
  }
  if (totalHan >= 11) {
    return {
      rank: 'sanbaiman',
      rankLabel: '三倍满',
      basePoints: 6000,
      baseExplain: `${totalHan} 番（11~12番）为三倍满，固定基本点 = 6000`,
    };
  }
  if (totalHan >= 8) {
    return {
      rank: 'baiman',
      rankLabel: '倍满',
      basePoints: 4000,
      baseExplain: `${totalHan} 番（8~10番）为倍满，固定基本点 = 4000`,
    };
  }
  if (totalHan >= 6) {
    return {
      rank: 'haneman',
      rankLabel: '跳满',
      basePoints: 3000,
      baseExplain: `${totalHan} 番（6~7番）为跳满，固定基本点 = 3000`,
    };
  }
  if (totalHan === 5) {
    return {
      rank: 'mangan',
      rankLabel: '满贯',
      basePoints: 2000,
      baseExplain: `5 番为满贯，固定基本点 = 2000`,
    };
  }

  const rawBase = roundedFu * Math.pow(2, totalHan + 2);
  if (rawBase >= 2000) {
    return {
      rank: 'mangan',
      rankLabel: '满贯',
      basePoints: 2000,
      baseExplain: `${roundedFu} 符 ${totalHan} 番：${roundedFu} × 2^(${totalHan}+2) = ${rawBase} ≥ 2000，封顶为满贯（基本点 2000）`,
    };
  }

  return {
    rank: 'normal',
    rankLabel: `${roundedFu}符${totalHan}番`,
    basePoints: rawBase,
    baseExplain: `基本点 = ${roundedFu} × 2^(${totalHan}+2) = ${roundedFu} × ${Math.pow(2, totalHan + 2)} = ${rawBase}`,
  };
}

export function buildPayment(
  isDealer: boolean,
  winType: 'ron' | 'tsumo',
  basePoints: number,
  honba: number,
  baseExplain: string
): PaymentBreakdown {
  const steps: string[] = [baseExplain];

  if (winType === 'ron') {
    const mult = isDealer ? 6 : 4;
    const rawPay = basePoints * mult;
    const ronBase = ceil100(rawPay);
    const roleStr = isDealer ? '亲家（庄家）荣和 ×6' : '子家（闲家）荣和 ×4';
    const roundNote = rawPay !== ronBase ? ` → 百位进位得 ${ronBase}` : '';
    steps.push(`${roleStr}：${basePoints} × ${mult} = ${rawPay}${roundNote}`);

    const honbaBonus = honba * 300;
    const ronTotal = ronBase + honbaBonus;
    if (honba > 0) {
      steps.push(`本场加成（${honba}本场）：荣和 +${honba} × 300 = +${honbaBonus} → 最终得点 ${ronTotal} 点`);
    } else {
      steps.push(`0 本场无额外加分 → 最终得点 ${ronTotal} 点`);
    }

    return {
      isDealer,
      winType,
      basePoints,
      honba,
      ronBase,
      ronTotal,
      totalWon: ronTotal,
      steps,
    };
  }

  // Tsumo
  if (isDealer) {
    const rawEach = basePoints * 2;
    const tsumoAllBase = ceil100(rawEach);
    const roundNote = rawEach !== tsumoAllBase ? ` → 百位进位得 ${tsumoAllBase}` : '';
    steps.push(`亲家（庄家）自摸，三家各付 ×2：${basePoints} × 2 = ${rawEach}${roundNote}（${tsumoAllBase} ALL）`);

    const honbaEach = honba * 100;
    const tsumoAllTotal = tsumoAllBase + honbaEach;
    if (honba > 0) {
      steps.push(
        `本场加成（${honba}本场）：三家每人各 +${honbaEach} → 最终每人支付 ${tsumoAllTotal} 点（合计 ${tsumoAllTotal * 3} 点）`
      );
    } else {
      steps.push(`0 本场无额外加分 → 最终每人支付 ${tsumoAllTotal} 点（合计 ${tsumoAllTotal * 3} 点）`);
    }

    return {
      isDealer,
      winType,
      basePoints,
      honba,
      tsumoAllBase,
      tsumoAllTotal,
      totalWon: tsumoAllTotal * 3,
      steps,
    };
  } else {
    const rawKo = basePoints;
    const rawOya = basePoints * 2;
    const tsumoKoBase = ceil100(rawKo);
    const tsumoOyaBase = ceil100(rawOya);
    const koRound = rawKo !== tsumoKoBase ? ` → 进位 ${tsumoKoBase}` : '';
    const oyaRound = rawOya !== tsumoOyaBase ? ` → 进位 ${tsumoOyaBase}` : '';
    steps.push(
      `子家（闲家）自摸：闲家各付 ×1 = ${rawKo}${koRound}；庄家支付 ×2 = ${rawOya}${oyaRound}`
    );

    const honbaEach = honba * 100;
    const tsumoKoTotal = tsumoKoBase + honbaEach;
    const tsumoOyaTotal = tsumoOyaBase + honbaEach;
    const totalWon = tsumoKoTotal * 2 + tsumoOyaTotal;
    if (honba > 0) {
      steps.push(
        `本场加成（${honba}本场）：三家每人各 +${honbaEach} → 最终闲家 ${tsumoKoTotal} / 庄家 ${tsumoOyaTotal}（合计 ${totalWon} 点）`
      );
    } else {
      steps.push(`0 本场无额外加分 → 最终闲家 ${tsumoKoTotal} / 庄家 ${tsumoOyaTotal}（合计 ${totalWon} 点）`);
    }

    return {
      isDealer,
      winType,
      basePoints,
      honba,
      tsumoKoBase,
      tsumoKoTotal,
      tsumoOyaBase,
      tsumoOyaTotal,
      totalWon,
      steps,
    };
  }
}

/**
 * Score a Riichi Mahjong hand using 高点法 (selecting the highest-scoring valid decomposition).
 */
export function scoreHand(ctx: HandContext): ScoreResult {
  const decompositions = decomposeHand(ctx);
  if (decompositions.length === 0) {
    return {
      valid: false,
      error: '该牌型无法组成合法和牌形状',
      decomposition: { shape: 'standard', groups: [], waitType: 'ryanmen' },
      fu: { rawFu: 0, roundedFu: 0, items: [], isFixed: false },
      yaku: [],
      dora: calculateDora(ctx),
      yakuHan: 0,
      totalHan: 0,
      isYakuman: false,
      yakumanMultiplier: 0,
      rank: 'normal',
      rankLabel: '无和牌',
      payment: {
        isDealer: ctx.seatWind === 'east',
        winType: ctx.winType,
        basePoints: 0,
        honba: ctx.honba,
        totalWon: 0,
        steps: [],
      },
      fuIrrelevant: false,
    };
  }

  const dora = calculateDora(ctx);
  const isDealer = ctx.seatWind === 'east';
  let bestResult: ScoreResult | null = null;

  for (const decomp of decompositions) {
    const yaku = evaluateYaku(ctx, decomp);
    if (yaku.length === 0) continue; // 无役不能和牌

    const isYakuman = yaku.some((y) => (y.yakumanMultiplier ?? 0) > 0);
    const yakumanMultiplier = isYakuman
      ? yaku.reduce((acc, y) => acc + (y.yakumanMultiplier ?? 0), 0)
      : 0;

    const fu = calculateFu(ctx, decomp);
    const yakuHan = yaku.reduce((acc, y) => acc + y.han, 0);
    const totalHan = isYakuman ? 13 * yakumanMultiplier : yakuHan + dora.totalDora;

    const { rank, rankLabel, basePoints, baseExplain } = getRankAndBasePoints(
      totalHan,
      fu.roundedFu,
      isYakuman,
      yakumanMultiplier
    );

    const payment = buildPayment(isDealer, ctx.winType, basePoints, ctx.honba, baseExplain);

    const candidate: ScoreResult = {
      valid: true,
      decomposition: decomp,
      fu,
      yaku,
      dora: isYakuman
        ? { ...dora, totalDora: 0, doraCount: 0, uraDoraCount: 0, akaDoraCount: 0 }
        : dora,
      yakuHan,
      totalHan,
      isYakuman,
      yakumanMultiplier,
      rank,
      rankLabel,
      payment,
      fuIrrelevant: isYakuman || totalHan >= 5,
    };

    if (!bestResult) {
      bestResult = candidate;
    } else {
      // 高点法: prioritize totalWon, then totalHan, then roundedFu
      if (
        candidate.payment.totalWon > bestResult.payment.totalWon ||
        (candidate.payment.totalWon === bestResult.payment.totalWon &&
          candidate.totalHan > bestResult.totalHan) ||
        (candidate.payment.totalWon === bestResult.payment.totalWon &&
          candidate.totalHan === bestResult.totalHan &&
          candidate.fu.roundedFu > bestResult.fu.roundedFu)
      ) {
        bestResult = candidate;
      }
    }
  }

  if (!bestResult) {
    return {
      valid: false,
      error: '无役（仅有宝牌不能和牌）',
      decomposition: decompositions[0],
      fu: calculateFu(ctx, decompositions[0]),
      yaku: [],
      dora,
      yakuHan: 0,
      totalHan: 0,
      isYakuman: false,
      yakumanMultiplier: 0,
      rank: 'normal',
      rankLabel: '无役',
      payment: {
        isDealer,
        winType: ctx.winType,
        basePoints: 0,
        honba: ctx.honba,
        totalWon: 0,
        steps: [],
      },
      fuIrrelevant: false,
    };
  }

  return bestResult;
}
