import { HandContext, HandDecomposition, ParsedGroup, WaitType } from './types';
import { countTileIds, getNumber, isHonor, YAOCHUU_IDS } from './tiles';

function checkWaitForShuntsu(startId: number, winTileId: number): WaitType {
  const startNum = getNumber(startId);
  const offset = winTileId - startId; // 0, 1, or 2
  if (offset === 1) return 'kanchan';
  if (offset === 0 && startNum === 7) return 'penchan'; // 789 waiting on 7
  if (offset === 2 && startNum === 1) return 'penchan'; // 123 waiting on 3
  return 'ryanmen';
}

interface RawMeld {
  kind: 'shuntsu' | 'koutsu';
  tileId: number;
}

/**
 * Find all unique ways to partition `counts` into `needed` melds (shuntsu/koutsu).
 */
function findMelds(counts: number[], needed: number, startIdx: number, current: RawMeld[], out: RawMeld[][]): void {
  if (needed === 0) {
    out.push([...current]);
    return;
  }

  let idx = startIdx;
  while (idx < 34 && counts[idx] === 0) idx++;
  if (idx >= 34) return;

  // Option 1: Koutsu (triplet)
  if (counts[idx] >= 3) {
    counts[idx] -= 3;
    current.push({ kind: 'koutsu', tileId: idx });
    findMelds(counts, needed - 1, idx, current, out);
    current.pop();
    counts[idx] += 3;
  }

  // Option 2: Shuntsu (sequence) - only for suits and number <= 7
  if (!isHonor(idx) && getNumber(idx) <= 7 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
    counts[idx]--;
    counts[idx + 1]--;
    counts[idx + 2]--;
    current.push({ kind: 'shuntsu', tileId: idx });
    findMelds(counts, needed - 1, idx, current, out);
    current.pop();
    counts[idx]++;
    counts[idx + 1]++;
    counts[idx + 2]++;
  }
}

/**
 * Enumerate ALL valid decompositions (standard, chiitoitsu, kokushi) for a winning hand,
 * including every valid wait-type assignment of `winTile`.
 */
export function decomposeHand(ctx: HandContext): HandDecomposition[] {
  const results: HandDecomposition[] = [];
  const allClosed = [...ctx.closedTiles, ctx.winTile];
  const counts = countTileIds(allClosed);
  const totalClosed = allClosed.length;
  const openMeldCount = ctx.melds.length;

  if (totalClosed + openMeldCount * 3 !== 14) {
    return [];
  }

  // Convert declared melds to ParsedGroups
  const declaredGroups: ParsedGroup[] = ctx.melds.map((m) => {
    const ids = m.tiles.map((t) => t.id).sort((a, b) => a - b);
    if (m.type === 'chi') {
      return {
        kind: 'shuntsu',
        tileId: ids[0],
        isOpen: true,
        fromMeld: true,
        meldType: 'chi',
        containsWinTile: false,
      };
    }
    if (m.type === 'pon') {
      return {
        kind: 'koutsu',
        tileId: ids[0],
        isOpen: true,
        fromMeld: true,
        meldType: 'pon',
        containsWinTile: false,
      };
    }
    return {
      kind: 'kantsu',
      tileId: ids[0],
      isOpen: m.type !== 'ankan',
      fromMeld: true,
      meldType: m.type,
      containsWinTile: false,
    };
  });

  // 1. Check Kokushi Musou (only when no declared melds)
  if (openMeldCount === 0) {
    let allYaochuu = true;
    let distinctYaochuu = 0;
    let pairTile = -1;
    for (let i = 0; i < 34; i++) {
      if (counts[i] > 0) {
        if (!YAOCHUU_IDS.has(i)) {
          allYaochuu = false;
          break;
        }
        distinctYaochuu++;
        if (counts[i] === 2) pairTile = i;
        else if (counts[i] > 2) {
          allYaochuu = false;
          break;
        }
      }
    }
    if (allYaochuu && distinctYaochuu === 13 && pairTile !== -1) {
      const waitType: WaitType = pairTile === ctx.winTile.id ? 'kokushi13' : 'kokushi';
      results.push({
        shape: 'kokushi',
        groups: [],
        pairTileId: pairTile,
        waitType,
      });
    }
  }

  // 2. Check Chiitoitsu (only when no declared melds; 7 distinct pairs)
  if (openMeldCount === 0) {
    let pairCount = 0;
    let validChiitoi = true;
    const pairs: ParsedGroup[] = [];
    for (let i = 0; i < 34; i++) {
      if (counts[i] === 2) {
        pairCount++;
        pairs.push({
          kind: 'toitsu',
          tileId: i,
          isOpen: false,
          fromMeld: false,
          containsWinTile: i === ctx.winTile.id,
        });
      } else if (counts[i] !== 0) {
        validChiitoi = false;
        break;
      }
    }
    if (validChiitoi && pairCount === 7) {
      results.push({
        shape: 'chiitoitsu',
        groups: pairs,
        pairTileId: ctx.winTile.id,
        waitType: 'chiitoi',
      });
    }
  }

  // 3. Check Standard 4 melds + 1 pair
  const neededClosedMelds = 4 - openMeldCount;
  const seenKeys = new Set<string>();

  for (let pairId = 0; pairId < 34; pairId++) {
    if (counts[pairId] < 2) continue;
    counts[pairId] -= 2;

    const meldCombos: RawMeld[][] = [];
    findMelds(counts, neededClosedMelds, 0, [], meldCombos);

    for (const combo of meldCombos) {
      // Now assign which closed group (either the pair or one of the closed melds) received winTile
      // Case A: winTile is in the pair (Tanki wait)
      if (pairId === ctx.winTile.id) {
        const groups: ParsedGroup[] = [
          ...declaredGroups,
          ...combo.map((m) => ({
            kind: m.kind,
            tileId: m.tileId,
            isOpen: false,
            fromMeld: false,
            containsWinTile: false,
          })),
          {
            kind: 'toitsu',
            tileId: pairId,
            isOpen: false,
            fromMeld: false,
            containsWinTile: true,
          },
        ];
        const key = serializeDecomp(groups, 'tanki');
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          results.push({
            shape: 'standard',
            groups,
            pairTileId: pairId,
            waitType: 'tanki',
          });
        }
      }

      // Case B: winTile is in one of the closed melds
      for (let i = 0; i < combo.length; i++) {
        const target = combo[i];
        let waitType: WaitType | null = null;
        if (target.kind === 'koutsu' && target.tileId === ctx.winTile.id) {
          waitType = 'shanpon';
        } else if (
          target.kind === 'shuntsu' &&
          ctx.winTile.id >= target.tileId &&
          ctx.winTile.id <= target.tileId + 2
        ) {
          waitType = checkWaitForShuntsu(target.tileId, ctx.winTile.id);
        }

        if (waitType) {
          const groups: ParsedGroup[] = [
            ...declaredGroups,
            ...combo.map((m, idx) => ({
              kind: m.kind,
              tileId: m.tileId,
              // CRITICAL: If winTile completed a closed koutsu via RON, that koutsu counts as OPEN (明刻)
              isOpen: idx === i && m.kind === 'koutsu' && ctx.winType === 'ron',
              fromMeld: false,
              containsWinTile: idx === i,
            })),
            {
              kind: 'toitsu',
              tileId: pairId,
              isOpen: false,
              fromMeld: false,
              containsWinTile: false,
            },
          ];
          const key = serializeDecomp(groups, waitType);
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            results.push({
              shape: 'standard',
              groups,
              pairTileId: pairId,
              waitType,
            });
          }
        }
      }
    }

    counts[pairId] += 2;
  }

  return results;
}

function serializeDecomp(groups: ParsedGroup[], waitType: WaitType): string {
  const parts = groups
    .map((g) => `${g.kind}:${g.tileId}:${g.isOpen ? 1 : 0}:${g.fromMeld ? 1 : 0}:${g.containsWinTile ? 1 : 0}`)
    .sort();
  return `${waitType}|${parts.join(',')}`;
}
