import { describe, expect, it } from 'vitest';
import { generateProblem, TrainingMode } from '../generator';

describe('Random Problem Generator', () => {
  const modes: TrainingMode[] = ['all', 'fu_focus', 'open_melds', 'high_score', 'local_yaku'];

  for (const mode of modes) {
    it(`generates 40 valid, physically legal problems for mode "${mode}"`, () => {
      for (let i = 0; i < 40; i++) {
        const includeLocal = mode === 'local_yaku' ? true : i % 2 === 0;
        const prob = generateProblem(mode, includeLocal);
        const { context: ctx, solution: sol } = prob;

        expect(sol.valid).toBe(true);
        expect(sol.yaku.length).toBeGreaterThan(0);

        // Exact 14-tile hand invariant
        expect(ctx.closedTiles.length + 1 + ctx.melds.length * 3).toBe(14);

        // No tile id exceeds 4 physical copies across hand + melds + indicators
        const counts = new Array<number>(34).fill(0);
        const allTiles = [
          ...ctx.closedTiles,
          ctx.winTile,
          ...ctx.melds.flatMap((m) => m.tiles),
          ...ctx.doraIndicators,
          ...ctx.uraDoraIndicators,
        ];
        for (const t of allTiles) {
          counts[t.id]++;
          expect(counts[t.id]).toBeLessThanOrEqual(4);
        }

        // Ura dora only when Riichi/Double Riichi
        if (ctx.isRiichi || ctx.isDoubleRiichi) {
          expect(ctx.uraDoraIndicators.length).toBe(ctx.doraIndicators.length);
        } else {
          expect(ctx.uraDoraIndicators.length).toBe(0);
        }

        // Situational consistency
        if (ctx.isHaitei) expect(ctx.winType).toBe('tsumo');
        if (ctx.isHoutei) expect(ctx.winType).toBe('ron');
        if (ctx.isRinshan) expect(ctx.winType).toBe('tsumo');
        if (ctx.isChankan) expect(ctx.winType).toBe('ron');
      }
    });
  }
});
