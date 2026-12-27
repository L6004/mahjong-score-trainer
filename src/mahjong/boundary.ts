import { HandContext, ScoreResult } from './types';
import { decomposeHand } from './decompose';
import { buildPayment, scoreHand } from './scorer';
import { getAllTiles, isHandClosed } from './yaku';
import { WIND_LABEL_ZH, WIND_TILE_ID } from './tiles';

export interface BoundaryCase {
  id: string;
  level: 'warning' | 'info';
  title: string;
  description: string;
  /** Optional alternative score hint under another common rule variant */
  altNote?: string;
}

export interface CheckerAnalysis {
  result: ScoreResult;
  riichiSticks: number;
  totalWithKyotaku: number;
  decompositionCount: number;
  boundaries: BoundaryCase[];
}

/**
 * Evaluate a user-entered live hand and detect all unconfirmed inputs,
 * multi-decomposition (高点法) ambiguities, and common tabletop rule-variant boundaries.
 */
export function analyzeLiveHand(ctx: HandContext, riichiSticks = 0): CheckerAnalysis {
  const result = scoreHand(ctx);
  const decompositions = decomposeHand(ctx);
  const boundaries: BoundaryCase[] = [];
  const isClosed = isHandClosed(ctx);
  const isDealer = ctx.seatWind === 'east';
  const kanCount = ctx.melds.filter(
    (m) => m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'kakan'
  ).length;
  const expectedDoraCount = Math.min(5, 1 + kanCount);
  const riichiActive = ctx.isRiichi || ctx.isDoubleRiichi;

  // 1. Missing or incomplete Dora / Ura Dora indicators (unconfirmed info!)
  if (ctx.doraIndicators.length === 0) {
    boundaries.push({
      id: 'missing_dora',
      level: 'warning',
      title: '未录入宝牌指示牌',
      description: `当前未填写表宝牌指示牌（本手牌有 ${kanCount} 组杠，通常应翻开 ${expectedDoraCount} 张表宝牌指示牌）。当前结果暂按 0 张表宝牌计算，若实际牌局存在宝牌请补录。`,
    });
  } else if (ctx.doraIndicators.length < expectedDoraCount) {
    boundaries.push({
      id: 'incomplete_kan_dora',
      level: 'warning',
      title: '杠宝牌指示牌数量不足或未确认',
      description: `手牌包含 ${kanCount} 组杠，正常情况下应有 ${expectedDoraCount} 张宝牌指示牌（当前仅录入 ${ctx.doraIndicators.length} 张）。此外，部分线下规则对大明杠/加杠采取「打牌后再翻杠宝牌」，岭上开花时需按现场约定确认新杠宝牌是否生效。`,
    });
  }

  if (riichiActive && ctx.uraDoraIndicators.length === 0) {
    boundaries.push({
      id: 'missing_ura_dora',
      level: 'warning',
      title: '立直状态尚未录入里宝牌指示牌',
      description: '已勾选立直/两立直，但尚未录入里宝牌指示牌。当前暂按 0 张里宝牌估算，翻开里宝牌后番数可能进一步增加。',
    });
  } else if (riichiActive && ctx.uraDoraIndicators.length < ctx.doraIndicators.length) {
    boundaries.push({
      id: 'incomplete_ura_dora',
      level: 'warning',
      title: '里宝牌指示牌少于表宝牌',
      description: `当前表宝牌 ${ctx.doraIndicators.length} 张，但里宝牌仅录入 ${ctx.uraDoraIndicators.length} 张，请确认是否漏录杠里宝牌。`,
    });
  }

  // If hand is invalid (e.g. 无役), check if enabling Local Yaku would make it valid!
  if (!result.valid) {
    if (!ctx.includeLocalYaku && decompositions.length > 0) {
      const localCheck = scoreHand({ ...ctx, includeLocalYaku: true });
      if (localCheck.valid) {
        const localNames = localCheck.yaku.filter((y) => y.isLocal).map((y) => y.name).join('、');
        boundaries.push({
          id: 'valid_only_with_local',
          level: 'info',
          title: '开启古役后可合法和牌',
          description: `当前处于标准规则（未计古役），判定为无役；若现场规则承认古役，此牌可成立【${localNames}】（${localCheck.rankLabel}，总计 ${localCheck.payment.totalWon} 点）。`,
        });
      }
    }
    return {
      result,
      riichiSticks,
      totalWithKyotaku: riichiSticks * 1000,
      decompositionCount: decompositions.length,
      boundaries,
    };
  }

  // 2. Kiriage Mangan (切上满贯: 4番30符 or 3番60符)
  if (
    !result.isYakuman &&
    ((result.totalHan === 4 && result.fu.roundedFu === 30) ||
      (result.totalHan === 3 && result.fu.roundedFu === 60))
  ) {
    const manganPay = buildPayment(isDealer, ctx.winType, 2000, ctx.honba, '');
    const altStr =
      ctx.winType === 'ron'
        ? `${manganPay.ronTotal} 点`
        : isDealer
          ? `${manganPay.tsumoAllTotal} ALL（合计 ${manganPay.totalWon} 点）`
          : `${manganPay.tsumoKoTotal}/${manganPay.tsumoOyaTotal}（合计 ${manganPay.totalWon} 点）`;
    boundaries.push({
      id: 'kiriage_mangan',
      level: 'warning',
      title: '切上满贯规则差异（4番30符 / 3番60符）',
      description:
        '本工具按雀魂/天凤标准不采用切上满贯；若现场牌局采用「切上满贯」（如 M-League、部分线下雀庄），则该牌直接按满贯结算。',
      altNote: `若采用切上满贯：${altStr}`,
    });
  }

  // 3. Double Wind Pair (连风雀头 4符 vs 2符)
  const pairId = result.decomposition.pairTileId;
  if (
    result.decomposition.shape === 'standard' &&
    !result.fuIrrelevant &&
    pairId !== undefined &&
    pairId === WIND_TILE_ID[ctx.roundWind] &&
    pairId === WIND_TILE_ID[ctx.seatWind]
  ) {
    const altRawFu = result.fu.rawFu - 2;
    const altRoundedFu = Math.ceil(altRawFu / 10) * 10;
    let altNote: string | undefined;
    if (altRoundedFu !== result.fu.roundedFu && !result.fu.isFixed) {
      const altBase = Math.min(2000, altRoundedFu * Math.pow(2, result.totalHan + 2));
      const altPay = buildPayment(isDealer, ctx.winType, altBase, ctx.honba, '');
      altNote =
        ctx.winType === 'ron'
          ? `若连风雀头按 2 符计（变为 ${altRoundedFu} 符）：${altPay.ronTotal} 点`
          : isDealer
            ? `若连风雀头按 2 符计（变为 ${altRoundedFu} 符）：${altPay.tsumoAllTotal} ALL`
            : `若连风雀头按 2 符计（变为 ${altRoundedFu} 符）：${altPay.tsumoKoTotal}/${altPay.tsumoOyaTotal}`;
    }
    boundaries.push({
      id: 'double_wind_pair',
      level: 'warning',
      title: `连风雀头（${WIND_LABEL_ZH[ctx.roundWind]}）符数规则差异`,
      description:
        '本工具按雀魂/天凤标准将连风雀头计为 +4 符；部分竞技或传统规则仅计 +2 符，可能导致总符数降一档。',
      altNote,
    });
  }

  // 4. Multiple valid decompositions (高点法)
  if (decompositions.length > 1) {
    boundaries.push({
      id: 'multi_decomp',
      level: 'info',
      title: `该手牌存在 ${decompositions.length} 种合法拆解（已按高点法取优）`,
      description:
        '同一副手牌在听牌形（如两面 vs 单骑/嵌张）或牌型结构（如二杯口 vs 七对子）上存在多种解释，当前已自动采用得分最高的拆法。请确认录入的「和牌张」与现场实际一致。',
    });
  }

  // 5. Open Tanyao (食断)
  if (!isClosed && result.yaku.some((y) => y.id === 'tanyao')) {
    boundaries.push({
      id: 'kuitan',
      level: 'info',
      title: '食断（副露断幺九）规则确认',
      description:
        '现代立直麻将普遍允许「食断有」；若现场采用「无食断」规则，则副露状态下的断幺九不成立。',
    });
  }

  // 6. Akadora (赤宝牌)
  const akaCount = getAllTiles(ctx).filter((t) => t.isRed).length;
  if (akaCount > 0 && !result.isYakuman) {
    boundaries.push({
      id: 'akadora_variant',
      level: 'info',
      title: `含 ${akaCount} 张赤宝牌`,
      description: '若现场使用无赤牌规则（如部分竞技赛制），需在总番数中扣除赤宝牌番数。',
    });
  }

  // 7. Double / Multi Yakuman & Kazoe Yakuman
  if (result.isYakuman && result.yakumanMultiplier >= 2) {
    const singlePay = buildPayment(isDealer, ctx.winType, 8000, ctx.honba, '');
    boundaries.push({
      id: 'multi_yakuman_variant',
      level: 'warning',
      title: '双倍 / 复合多倍役满规则差异',
      description:
        '本工具按雀魂规则支持双倍役满（如大四喜、国士十三面、四暗刻单骑、纯正九莲、大七星）与多倍役满叠加；部分传统或竞技规则将役满封顶为单倍役满（不设双倍/不复合）。',
      altNote: `若封顶为单倍役满：${
        ctx.winType === 'ron'
          ? `${singlePay.ronTotal} 点`
          : isDealer
            ? `${singlePay.tsumoAllTotal} ALL`
            : `${singlePay.tsumoKoTotal}/${singlePay.tsumoOyaTotal}`
      }`,
    });
  }

  if (result.rank === 'kazoe_yakuman') {
    const sanbaiPay = buildPayment(isDealer, ctx.winType, 6000, ctx.honba, '');
    boundaries.push({
      id: 'kazoe_yakuman_variant',
      level: 'warning',
      title: '累计役满规则差异',
      description:
        '本手牌满 13 番计为累计役满；少数规则（如部分竞技规则）不设累计役满，13 番及以上封顶为三倍满。',
      altNote: `若无累计役满（按三倍满计）：${
        ctx.winType === 'ron'
          ? `${sanbaiPay.ronTotal} 点`
          : isDealer
            ? `${sanbaiPay.tsumoAllTotal} ALL`
            : `${sanbaiPay.tsumoKoTotal}/${sanbaiPay.tsumoOyaTotal}`
      }`,
    });
  }

  // 8. Green Dragonless Ryuuiisou (无发绿一色)
  if (
    result.yaku.some((y) => y.id === 'ryuuiisou') &&
    !getAllTiles(ctx).some((t) => t.id === 32)
  ) {
    boundaries.push({
      id: 'ryuuiisou_no_hatsu',
      level: 'warning',
      title: '无「發」绿一色规则差异',
      description:
        '本工具按雀魂/天凤主流规则承认不含「發」的纯索子绿一色；少数传统线下规则要求绿一色必须包含「發」。',
    });
  }

  // 9. Rinshan tsumo fu variant
  if (ctx.isRinshan && !result.fuIrrelevant) {
    boundaries.push({
      id: 'rinshan_fu',
      level: 'info',
      title: '岭上开花自摸 2 符差异',
      description:
        '本工具按主流规则计入自摸 +2 符；极少数传统规则中岭上开花不计自摸 2 符（仅在进位临界点可能影响 10 符）。',
    });
  }

  // 10. Renhou variant (when Local Yaku ON)
  if (result.yaku.some((y) => y.id === 'renhou')) {
    boundaries.push({
      id: 'renhou_variant',
      level: 'warning',
      title: '人和番数规则差异',
      description:
        '本工具按雀魂古役设定将「人和」计为役满；各地麻将对人和的规定差异很大（常见有满贯、跳满、倍满或役满），请按现场约定结算。',
    });
  }

  // 11. Local Yaku available hint (when currently OFF)
  if (!ctx.includeLocalYaku) {
    const withLocal = scoreHand({ ...ctx, includeLocalYaku: true });
    if (withLocal.valid) {
      const localMatches = withLocal.yaku.filter((y) => y.isLocal);
      if (localMatches.length > 0) {
        const names = localMatches.map((y) => y.name).join('、');
        boundaries.push({
          id: 'local_yaku_hint',
          level: 'info',
          title: `检测到潜在古役：${names}`,
          description: `当前为标准规则（未开启古役）；若现场采用古役规则，此牌额外满足【${names}】（开启顶部古役开关后将计为 ${withLocal.rankLabel}）。`,
        });
      }
    }
  }

  // 12. Multi-ron / Kyotaku stick note
  if (riichiSticks > 0 && ctx.winType === 'ron') {
    boundaries.push({
      id: 'kyotaku_headbump',
      level: 'info',
      title: `桌面立直供托棒（${riichiSticks} 根 = +${riichiSticks * 1000} 点）`,
      description:
        '单家和牌时全部供托棒归和牌者所有；若现场发生一炮双响/三响，主流规则归「头跳」（放铳者逆时针最近的上家方向和牌者）独得，部分规则为平分。',
    });
  }

  return {
    result,
    riichiSticks,
    totalWithKyotaku: result.payment.totalWon + riichiSticks * 1000,
    decompositionCount: decompositions.length,
    boundaries,
  };
}
