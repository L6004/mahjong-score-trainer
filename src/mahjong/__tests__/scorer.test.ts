import { describe, expect, it } from 'vitest';
import { parseTiles } from '../tiles';
import { HandContext, Meld, TileInstance } from '../types';
import { scoreHand } from '../scorer';

function makeCtx(overrides: Partial<HandContext> & { closed: string; win: string }): HandContext {
  const { closed, win, ...rest } = overrides;
  const winTiles = parseTiles(win);
  return {
    closedTiles: parseTiles(closed),
    melds: [],
    winTile: winTiles[0],
    winType: 'ron',
    roundWind: 'east',
    seatWind: 'south',
    doraIndicators: parseTiles('1z'), // Dora = 2z (usually irrelevant unless in hand)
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

describe('Riichi Mahjong Scoring Engine', () => {
  it('scores Pinfu Tsumo as 20 Fu 2 Han (400/700)', () => {
    const ctx = makeCtx({
      closed: '123m456p34567s88p',
      win: '8s',
      winType: 'tsumo',
      seatWind: 'south',
      roundWind: 'east',
      doraIndicators: parseTiles('9m'), // dora 1m -> avoid, use 4z
    });
    ctx.doraIndicators = parseTiles('4z');
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.fu.roundedFu).toBe(20);
    expect(res.totalHan).toBe(2); // 门清自摸 + 平和
    expect(res.yaku.map((y) => y.id)).toContain('pinfu');
    expect(res.yaku.map((y) => y.id)).toContain('menzen_tsumo');
    expect(res.payment.tsumoKoTotal).toBe(400);
    expect(res.payment.tsumoOyaTotal).toBe(700);
  });

  it('scores Pinfu Ron as 30 Fu 1 Han (1000)', () => {
    const ctx = makeCtx({
      closed: '123m456p34567s99p',
      win: '8s',
      winType: 'ron',
      seatWind: 'west',
      roundWind: 'east',
      doraIndicators: parseTiles('4z'), // dora 1z
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.fu.roundedFu).toBe(30);
    expect(res.totalHan).toBe(1);
    expect(res.payment.ronTotal).toBe(1000);
  });

  it('scores Open Pinfu-shaped Ron (食平和形) as fixed 30 Fu', () => {
    const melds: Meld[] = [
      { type: 'chi', tiles: parseTiles('234m'), calledIndex: 0, fromPlayer: 'kamicha' },
    ];
    const ctx = makeCtx({
      closed: '345p678p45s66m',
      melds,
      win: '6s',
      winType: 'ron',
      seatWind: 'south',
      doraIndicators: parseTiles('4z'),
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.fu.roundedFu).toBe(30);
    expect(res.totalHan).toBe(1); // Tanyao
    expect(res.payment.ronTotal).toBe(1000);
  });

  it('scores Chiitoitsu as fixed 25 Fu with Honba', () => {
    const ctx = makeCtx({
      closed: '11m33m55p77p22s99s4z',
      win: '4z',
      winType: 'ron',
      isRiichi: true,
      honba: 2,
      doraIndicators: parseTiles('5z'), // dora 6z
      uraDoraIndicators: parseTiles('5z'),
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.fu.roundedFu).toBe(25);
    expect(res.totalHan).toBe(3); // Riichi + Chiitoitsu
    expect(res.payment.ronBase).toBe(3200);
    expect(res.payment.ronTotal).toBe(3800); // + 2*300
  });

  it('applies 高点法: chooses Ryanpeikou over Chiitoitsu', () => {
    const ctx = makeCtx({
      closed: '223344m556677p8s',
      win: '8s',
      winType: 'ron',
      doraIndicators: parseTiles('4z'),
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.decomposition.shape).toBe('standard');
    expect(res.yaku.map((y) => y.id)).toContain('ryanpeikou');
    expect(res.yaku.map((y) => y.id)).toContain('tanyao');
    expect(res.yaku.map((y) => y.id)).not.toContain('iipeikou');
    expect(res.totalHan).toBe(4); // Ryanpeikou (3) + Tanyao (1)
    expect(res.fu.roundedFu).toBe(40); // 20 + 10 menzen ron + 2 tanki = 32 -> 40
    expect(res.rank).toBe('mangan');
    expect(res.payment.ronTotal).toBe(8000);
  });

  it('counts double-wind pair (连风雀头) as +4 Fu', () => {
    // East round, East seat, East pair (+4), 234m 567p 345s 678s (no pinfu because East pair), Ron on 8s -> 20 + 10 + 4 = 34 -> 40 Fu
    const ctx = makeCtx({
      closed: '234m567p34567s11z',
      win: '8s',
      winType: 'ron',
      roundWind: 'east',
      seatWind: 'east',
      isRiichi: true,
      doraIndicators: parseTiles('5z'),
      uraDoraIndicators: parseTiles('5z'),
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.fu.rawFu).toBe(34);
    expect(res.fu.roundedFu).toBe(40);
    expect(res.totalHan).toBe(1); // Riichi only
    expect(res.payment.ronTotal).toBe(2000); // Dealer 40符1番 = 2000
  });

  it('treats Ron-completed triplet as open (明刻) so Suuankou does not trigger on shanpon Ron', () => {
    const ctx = makeCtx({
      closed: '111m999m222p55s88z'.replace('88z', '77z'),
      win: '5s',
      winType: 'ron',
      doraIndicators: parseTiles('4z'),
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.isYakuman).toBe(false);
    expect(res.yaku.map((y) => y.id)).toContain('toitoi');
    expect(res.yaku.map((y) => y.id)).toContain('sanankou');
    // Fu: 20 base + 10 menzen ron + 8(1m anko) + 8(9m anko) + 4(2p anko) + 2(5s minko on ron!) + 2(chun pair) = 54 -> 60 Fu
    expect(res.fu.rawFu).toBe(54);
    expect(res.fu.roundedFu).toBe(60);
  });

  it('awards Suuankou Tanki (Double Yakuman) even on Ron', () => {
    const ctx = makeCtx({
      closed: '111m999m222p555s7z',
      win: '7z',
      winType: 'ron',
      seatWind: 'east',
      honba: 1,
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.isYakuman).toBe(true);
    expect(res.yakumanMultiplier).toBe(2);
    expect(res.yaku.map((y) => y.id)).toContain('suuankou_tanki');
    expect(res.payment.ronBase).toBe(96000);
    expect(res.payment.ronTotal).toBe(96300);
  });

  it('scores 3 Han 70 Fu as Mangan (8000) and 3 Han 60 Fu as 7700', () => {
    // 1. 3 Han 70 Fu: Ankan of 1m (+32), closed 9m koutsu (+8), menzen ron (+10), base (+20) = 70 Fu!
    const ankan1m: Meld = { type: 'ankan', tiles: parseTiles('1111m'), fromPlayer: 'self' };
    const ctx70 = makeCtx({
      closed: '999m345p67s33z',
      melds: [ankan1m],
      win: '8s',
      winType: 'ron',
      isRiichi: true,
      doraIndicators: parseTiles('6s'), // dora 7s -> 1 dora
      uraDoraIndicators: parseTiles('5z'),
      isIppatsu: true,
    });
    const res70 = scoreHand(ctx70);
    expect(res70.valid).toBe(true);
    expect(res70.fu.roundedFu).toBe(70);
    expect(res70.totalHan).toBe(3);
    expect(res70.rank).toBe('mangan');
    expect(res70.payment.ronTotal).toBe(8000);

    // 2. 3 Han 60 Fu: base 20 + menzen ron 10 + 9m anko 8 + 1p anko 8 + 5p anko 4 + kanchan 2 = 52 -> 60 Fu
    const ctx60 = makeCtx({
      closed: '999m111p555p35s22z',
      win: '4s',
      winType: 'ron',
      doraIndicators: parseTiles('5z'), // no dora
    });
    // Yaku: Sanankou(2) + Riichi(1) = 3 Han
    ctx60.isRiichi = true;
    ctx60.uraDoraIndicators = parseTiles('5z');
    const res60 = scoreHand(ctx60);
    expect(res60.valid).toBe(true);
    expect(res60.fu.roundedFu).toBe(60);
    expect(res60.totalHan).toBe(3);
    expect(res60.rank).toBe('normal');
    expect(res60.payment.ronTotal).toBe(7700);
  });

  it('scores Akadora, Dora, and Ura Dora correctly including all 4 tiles of a Kan', () => {
    const ankan5m: Meld = {
      type: 'ankan',
      tiles: [...parseTiles('0555m')],
      fromPlayer: 'self',
    };
    const ctx = makeCtx({
      closed: '234p678p34s66s',
      melds: [ankan5m],
      win: '5s',
      winType: 'tsumo',
      isRiichi: true,
      doraIndicators: parseTiles('4m'), // dora 5m -> 4 tiles!
      uraDoraIndicators: parseTiles('5s'), // ura dora 6s -> 2 tiles!
    });
    ctx.winTile = { id: 22, isRed: true } as TileInstance; // 赤5s
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.dora.doraCount).toBe(4);
    expect(res.dora.uraDoraCount).toBe(2);
    expect(res.dora.akaDoraCount).toBe(2); // 赤5m + 赤5s
    expect(res.dora.totalDora).toBe(8);
    // Yaku: Riichi(1) + Menzen Tsumo(1) + Tanyao(1) = 3 + 8 dora = 11 Han (Sanbaiman!)
    expect(res.totalHan).toBe(11);
    expect(res.rank).toBe('sanbaiman');
    expect(res.payment.tsumoKoTotal).toBe(6000);
    expect(res.payment.tsumoOyaTotal).toBe(12000);
  });

  it('toggles Local Yaku (古役) cleanly: Daisharin, Uumenchi, Sanrenkou, Touhoku Shinkansen', () => {
    // 1. 大车轮 (22334455667788p)
    const wheelOff = scoreHand(
      makeCtx({ closed: '2233445566778p', win: '8p', includeLocalYaku: false, doraIndicators: parseTiles('4z') })
    );
    expect(wheelOff.isYakuman).toBe(false);
    // Chinitsu(6) + Ryanpeikou(3) + Tanyao(1) + Pinfu(1, 234 234 678 678 55 waiting 58p!) = 11 Han
    expect(wheelOff.totalHan).toBe(11);

    const wheelOn = scoreHand(
      makeCtx({ closed: '2233445566778p', win: '8p', includeLocalYaku: true, doraIndicators: parseTiles('4z') })
    );
    expect(wheelOn.isYakuman).toBe(true);
    expect(wheelOn.yaku.map((y) => y.id)).toContain('daisharin');

    // 2. 五门齐 (m + p + s + wind + dragon)
    const uumenOff = scoreHand(
      makeCtx({ closed: '234m567p345s111z5z', win: '5z', roundWind: 'east', seatWind: 'south', includeLocalYaku: false, doraIndicators: parseTiles('9s') })
    );
    expect(uumenOff.yaku.map((y) => y.id)).not.toContain('uumenchi');

    const uumenOn = scoreHand(
      makeCtx({ closed: '234m567p345s111z5z', win: '5z', roundWind: 'east', seatWind: 'south', includeLocalYaku: true, doraIndicators: parseTiles('9s') })
    );
    expect(uumenOn.yaku.map((y) => y.id)).toContain('uumenchi');

    // 3. 东北新干线
    const shinkansen = scoreHand(
      makeCtx({ closed: '123456789m111z4z', win: '4z', includeLocalYaku: true })
    );
    expect(shinkansen.isYakuman).toBe(true);
    expect(shinkansen.yaku.map((y) => y.id)).toContain('touhoku_shinkansen');

    // 4. 大七星 (Double Yakuman)
    const sevenStars = scoreHand(
      makeCtx({ closed: '1122334455667z', win: '7z', includeLocalYaku: true })
    );
    expect(sevenStars.isYakuman).toBe(true);
    expect(sevenStars.yakumanMultiplier).toBe(2);
    expect(sevenStars.yaku.map((y) => y.id)).toContain('daishichisei');
  });

  it('scores Triple Yakuman (大四喜 + 字一色)', () => {
    const ctx = makeCtx({
      closed: '111z222z333z444z5z',
      win: '5z',
      winType: 'ron',
      seatWind: 'south',
    });
    const res = scoreHand(ctx);
    expect(res.valid).toBe(true);
    expect(res.isYakuman).toBe(true);
    // Daisuushii (2) + Tsuuiisou (1) + Suuankou Tanki (2) = 5x Yakuman!
    expect(res.yakumanMultiplier).toBe(5);
    expect(res.payment.ronTotal).toBe(32000 * 5);
  });
});
