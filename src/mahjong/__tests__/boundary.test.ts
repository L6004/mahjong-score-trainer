import { describe, expect, it } from 'vitest';
import { parseTiles } from '../tiles';
import { HandContext } from '../types';
import { analyzeLiveHand } from '../boundary';

function makeHand(overrides: Partial<HandContext> & { closed: string; win: string }): HandContext {
  const { closed, win, ...rest } = overrides;
  return {
    closedTiles: parseTiles(closed),
    melds: [],
    winTile: parseTiles(win)[0],
    winType: 'ron',
    roundWind: 'east',
    seatWind: 'south',
    doraIndicators: parseTiles('4z'),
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
    includeLocalYaku: false,
    ...rest,
  };
}

describe('Live Hand Boundary Analyzer', () => {
  it('flags Kiriage Mangan boundary for 4 Han 30 Fu', () => {
    // 123m 456p 34567s 88p + 8s (Pinfu 1 + Riichi 1 + Ippatsu 1 + 1 Dora(4p->5p) = 4 Han 30 Fu!)
    const ctx = makeHand({
      closed: '123m456p34567s88p',
      win: '8s',
      winType: 'ron',
      isRiichi: true,
      isIppatsu: true,
      doraIndicators: parseTiles('4p'),
      uraDoraIndicators: parseTiles('4z'),
    });
    const analysis = analyzeLiveHand(ctx, 1);
    expect(analysis.result.valid).toBe(true);
    expect(analysis.result.totalHan).toBe(4);
    expect(analysis.result.fu.roundedFu).toBe(30);
    expect(analysis.boundaries.some((b) => b.id === 'kiriage_mangan')).toBe(true);
    expect(analysis.totalWithKyotaku).toBe(7700 + 1000);
  });

  it('flags missing Dora / Ura Dora indicators as unconfirmed warnings', () => {
    const ctx = makeHand({
      closed: '123m456p34567s88p',
      win: '8s',
      isRiichi: true,
      doraIndicators: [],
      uraDoraIndicators: [],
    });
    const analysis = analyzeLiveHand(ctx);
    expect(analysis.boundaries.some((b) => b.id === 'missing_dora')).toBe(true);
    expect(analysis.boundaries.some((b) => b.id === 'missing_ura_dora')).toBe(true);
  });

  it('flags Double Wind Pair (连风雀头) boundary and computes 2-Fu alternative', () => {
    // East round, East seat, East pair -> 20 + 10 + 4 = 34 -> 40 Fu; if 2 Fu -> 32 -> 40 Fu (same)
    // Better: East pair(4) + 9m anko(8) + menzen ron(10) + base(20) = 42 -> 50 Fu; if 2 Fu -> 40 -> 40 Fu!!
    const ctx = makeHand({
      closed: '999m234p567s34s11z',
      win: '5s',
      roundWind: 'east',
      seatWind: 'east',
      isRiichi: true,
      doraIndicators: parseTiles('5z'),
      uraDoraIndicators: parseTiles('5z'),
    });
    const analysis = analyzeLiveHand(ctx);
    expect(analysis.result.fu.rawFu).toBe(42);
    expect(analysis.result.fu.roundedFu).toBe(50);
    const dw = analysis.boundaries.find((b) => b.id === 'double_wind_pair');
    expect(dw).toBeDefined();
    expect(dw?.altNote).toContain('40 符');
  });

  it('detects potential Local Yaku hint when Local Yaku toggle is OFF', () => {
    // 五门齐 (m, p, s, wind, dragon)
    const ctx = makeHand({
      closed: '234m567p345s111z5z',
      win: '5z',
      roundWind: 'east',
      seatWind: 'south',
      includeLocalYaku: false,
    });
    const analysis = analyzeLiveHand(ctx);
    expect(analysis.boundaries.some((b) => b.id === 'local_yaku_hint')).toBe(true);
  });
});
