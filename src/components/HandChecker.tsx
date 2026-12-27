import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { HandContext, Meld, MeldType, TileInstance, WaitType, Wind, WinType } from '../mahjong/types';
import {
  getDoraFromIndicator,
  getNumber,
  isHonor,
  parseTiles,
  sortTiles,
  tileIdToZhName,
  WIND_LABEL_ZH,
} from '../mahjong/tiles';
import { analyzeLiveHand } from '../mahjong/boundary';
import { MahjongTile } from './MahjongTile';
import { MeldDisplay } from './HandDisplay';

interface HandCheckerProps {
  includeLocalYaku: boolean;
  onToggleLocalYaku: (val: boolean) => void;
}

type InputTarget = 'closed' | 'win' | 'meld' | 'dora' | 'ura';

const WAIT_LABELS: Record<WaitType, string> = {
  ryanmen: '两面听（0符）',
  shanpon: '双碰听（0符）',
  kanchan: '嵌张听（+2符）',
  penchan: '边张听（+2符）',
  tanki: '单骑听（+2符）',
  chiitoi: '七对子单骑（固定25符）',
  kokushi: '国士无双听牌',
  kokushi13: '国士无双十三面听',
};

const PALETTE_ROWS: Array<{ label: string; tiles: TileInstance[] }> = [
  {
    label: '万子',
    tiles: [
      ...Array.from({ length: 9 }, (_, i) => ({ id: i })),
      { id: 4, isRed: true },
    ],
  },
  {
    label: '筒子',
    tiles: [
      ...Array.from({ length: 9 }, (_, i) => ({ id: 9 + i })),
      { id: 13, isRed: true },
    ],
  },
  {
    label: '索子',
    tiles: [
      ...Array.from({ length: 9 }, (_, i) => ({ id: 18 + i })),
      { id: 22, isRed: true },
    ],
  },
  {
    label: '字牌',
    tiles: Array.from({ length: 7 }, (_, i) => ({ id: 27 + i })),
  },
];

interface SamplePreset {
  label: string;
  closed: string;
  win: string;
  melds?: Array<{ type: MeldType; tiles: string }>;
  winType: WinType;
  roundWind: Wind;
  seatWind: Wind;
  dora: string;
  ura?: string;
  honba?: number;
  riichiSticks?: number;
  isRiichi?: boolean;
  isIppatsu?: boolean;
}

const SAMPLE_PRESETS: SamplePreset[] = [
  {
    label: '4番30符(切上边界)',
    closed: '123m456p34567s88p',
    win: '8s',
    winType: 'ron',
    roundWind: 'east',
    seatWind: 'south',
    dora: '4p',
    ura: '4z',
    isRiichi: true,
    isIppatsu: true,
    riichiSticks: 1,
  },
  {
    label: '连风雀头(4符/2符边界)',
    closed: '999m234p567s34s11z',
    win: '5s',
    winType: 'ron',
    roundWind: 'east',
    seatWind: 'east',
    dora: '5z',
    ura: '5z',
    isRiichi: true,
  },
  {
    label: '副露混一色',
    closed: '123m567m88m7z',
    win: '7z',
    melds: [{ type: 'pon', tiles: '666z' }],
    winType: 'tsumo',
    roundWind: 'east',
    seatWind: 'west',
    dora: '5z',
    honba: 1,
  },
  {
    label: '高点法二杯口/七对',
    closed: '223344m556677p8s',
    win: '8s',
    winType: 'ron',
    roundWind: 'south',
    seatWind: 'south',
    dora: '4z',
  },
  {
    label: '大车轮(古役对照)',
    closed: '2233445566778p',
    win: '8p',
    winType: 'tsumo',
    roundWind: 'east',
    seatWind: 'south',
    dora: '4z',
  },
];

export const HandChecker: React.FC<HandCheckerProps> = ({
  includeLocalYaku,
  onToggleLocalYaku,
}) => {
  const [closedTiles, setClosedTiles] = useState<TileInstance[]>(() =>
    sortTiles(parseTiles('123m456p34567s88p'))
  );
  const [winTile, setWinTile] = useState<TileInstance | null>(() => parseTiles('8s')[0]);
  const [melds, setMelds] = useState<Meld[]>([]);
  const [doraIndicators, setDoraIndicators] = useState<TileInstance[]>(() => parseTiles('4p'));
  const [uraDoraIndicators, setUraDoraIndicators] = useState<TileInstance[]>(() => parseTiles('4z'));

  const [winType, setWinType] = useState<WinType>('ron');
  const [roundWind, setRoundWind] = useState<Wind>('east');
  const [seatWind, setSeatWind] = useState<Wind>('south');
  const [honba, setHonba] = useState<number>(0);
  const [riichiSticks, setRiichiSticks] = useState<number>(1);

  const [isRiichi, setIsRiichi] = useState<boolean>(true);
  const [isDoubleRiichi, setIsDoubleRiichi] = useState<boolean>(false);
  const [isIppatsu, setIsIppatsu] = useState<boolean>(true);
  const [isHaitei, setIsHaitei] = useState<boolean>(false);
  const [isHoutei, setIsHoutei] = useState<boolean>(false);
  const [isRinshan, setIsRinshan] = useState<boolean>(false);
  const [isChankan, setIsChankan] = useState<boolean>(false);
  const [isTenhou, setIsTenhou] = useState<boolean>(false);
  const [isChiihou, setIsChiihou] = useState<boolean>(false);
  const [isRenhou, setIsRenhou] = useState<boolean>(false);
  const [isTsubameGaeshi, setIsTsubameGaeshi] = useState<boolean>(false);
  const [isKanburi, setIsKanburi] = useState<boolean>(false);

  const [target, setTarget] = useState<InputTarget>('closed');
  const [meldType, setMeldType] = useState<MeldType>('chi');
  const [quickCode, setQuickCode] = useState<string>('');
  const [codeError, setCodeError] = useState<string>('');

  const requiredClosed = 13 - melds.length * 3;
  const isClosed = melds.every((m) => m.type === 'ankan');
  const kanCount = melds.filter(
    (m) => m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'kakan'
  ).length;
  const isDealer = seatWind === 'east';
  const riichiActive = isClosed && (isRiichi || isDoubleRiichi);

  // Track used physical copies of every tile ID (0..33) and red fives
  const { idCounts, redUsed } = useMemo(() => {
    const counts = new Array<number>(34).fill(0);
    const reds: Record<number, boolean> = { 4: false, 13: false, 22: false };
    const all: TileInstance[] = [
      ...closedTiles,
      ...(winTile ? [winTile] : []),
      ...melds.flatMap((m) => m.tiles),
      ...doraIndicators,
      ...(riichiActive ? uraDoraIndicators : []),
    ];
    for (const t of all) {
      counts[t.id]++;
      if (t.isRed) reds[t.id] = true;
    }
    return { idCounts: counts, redUsed: reds };
  }, [closedTiles, winTile, melds, doraIndicators, uraDoraIndicators, riichiActive]);

  const remainingFor = (tile: TileInstance): number => {
    if (tile.isRed && redUsed[tile.id]) return 0;
    return Math.max(0, 4 - idCounts[tile.id]);
  };

  const canAddTile = (tile: TileInstance): boolean => {
    if (target === 'closed') {
      return closedTiles.length < requiredClosed && remainingFor(tile) >= 1;
    }
    if (target === 'win') {
      return !winTile && remainingFor(tile) >= 1;
    }
    if (target === 'dora') {
      return doraIndicators.length < 5 && remainingFor(tile) >= 1;
    }
    if (target === 'ura') {
      return riichiActive && uraDoraIndicators.length < 5 && remainingFor(tile) >= 1;
    }
    // target === 'meld'
    if (melds.length >= 4) return false;
    if (closedTiles.length > 13 - (melds.length + 1) * 3) return false;
    if (meldType === 'chi') {
      if (isHonor(tile.id) || getNumber(tile.id) > 7) return false;
      const t0 = tile;
      const t1: TileInstance = { id: tile.id + 1 };
      const t2: TileInstance = { id: tile.id + 2 };
      return remainingFor(t0) >= 1 && remainingFor(t1) >= 1 && remainingFor(t2) >= 1;
    }
    const need = meldType === 'pon' ? 3 : 4;
    if (tile.isRed && redUsed[tile.id]) return false;
    return 4 - idCounts[tile.id] >= need;
  };

  const handlePaletteClick = (tile: TileInstance) => {
    if (!canAddTile(tile)) return;

    if (target === 'closed') {
      const next = sortTiles([...closedTiles, tile]);
      setClosedTiles(next);
      if (next.length >= requiredClosed && !winTile) {
        setTarget('win');
      }
      return;
    }
    if (target === 'win') {
      setWinTile(tile);
      return;
    }
    if (target === 'dora') {
      setDoraIndicators([...doraIndicators, tile]);
      return;
    }
    if (target === 'ura') {
      setUraDoraIndicators([...uraDoraIndicators, tile]);
      return;
    }
    // Add meld
    if (meldType === 'chi') {
      const newMeld: Meld = {
        type: 'chi',
        tiles: [tile, { id: tile.id + 1 }, { id: tile.id + 2 }],
        calledIndex: 0,
        fromPlayer: 'kamicha',
      };
      setMelds([...melds, newMeld]);
      // Open meld clears riichi/first-turn flags
      setIsRiichi(false);
      setIsDoubleRiichi(false);
      setIsIppatsu(false);
      setIsTenhou(false);
      setIsChiihou(false);
      setIsRenhou(false);
      return;
    }
    const count = meldType === 'pon' ? 3 : 4;
    const meldTiles: TileInstance[] = Array.from({ length: count }, (_, idx) =>
      idx === 0 && tile.isRed ? { id: tile.id, isRed: true } : { id: tile.id }
    );
    const newMeld: Meld = {
      type: meldType,
      tiles: meldTiles,
      calledIndex: meldType === 'ankan' ? undefined : 0,
      fromPlayer: meldType === 'ankan' ? 'self' : 'kamicha',
    };
    setMelds([...melds, newMeld]);
    if (meldType !== 'ankan') {
      setIsRiichi(false);
      setIsDoubleRiichi(false);
      setIsIppatsu(false);
    }
    setIsTenhou(false);
    setIsChiihou(false);
    setIsRenhou(false);
  };

  const handleRemoveClosed = (index: number) => {
    setClosedTiles(closedTiles.filter((_, i) => i !== index));
    setTarget('closed');
  };

  const handleRemoveMeld = (index: number) => {
    const next = melds.filter((_, i) => i !== index);
    setMelds(next);
    const nextKanCount = next.filter(
      (m) => m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'kakan'
    ).length;
    if (nextKanCount === 0) setIsRinshan(false);
  };

  const handleClearAll = () => {
    setClosedTiles([]);
    setWinTile(null);
    setMelds([]);
    setDoraIndicators([]);
    setUraDoraIndicators([]);
    setHonba(0);
    setRiichiSticks(0);
    setIsRiichi(false);
    setIsDoubleRiichi(false);
    setIsIppatsu(false);
    setIsHaitei(false);
    setIsHoutei(false);
    setIsRinshan(false);
    setIsChankan(false);
    setIsTenhou(false);
    setIsChiihou(false);
    setIsRenhou(false);
    setIsTsubameGaeshi(false);
    setIsKanburi(false);
    setTarget('closed');
    setCodeError('');
  };

  const handleApplyPreset = (preset: SamplePreset) => {
    setClosedTiles(sortTiles(parseTiles(preset.closed)));
    setWinTile(parseTiles(preset.win)[0]);
    setMelds(
      (preset.melds ?? []).map((m) => ({
        type: m.type,
        tiles: parseTiles(m.tiles),
        calledIndex: m.type === 'ankan' ? undefined : 0,
        fromPlayer: m.type === 'ankan' ? 'self' : 'kamicha',
      }))
    );
    setWinType(preset.winType);
    setRoundWind(preset.roundWind);
    setSeatWind(preset.seatWind);
    setDoraIndicators(parseTiles(preset.dora));
    setUraDoraIndicators(preset.ura ? parseTiles(preset.ura) : []);
    setHonba(preset.honba ?? 0);
    setRiichiSticks(preset.riichiSticks ?? 0);
    setIsRiichi(Boolean(preset.isRiichi));
    setIsDoubleRiichi(false);
    setIsIppatsu(Boolean(preset.isIppatsu));
    setIsHaitei(false);
    setIsHoutei(false);
    setIsRinshan(false);
    setIsChankan(false);
    setIsTenhou(false);
    setIsChiihou(false);
    setIsRenhou(false);
    setIsTsubameGaeshi(false);
    setIsKanburi(false);
    setCodeError('');
  };

  const handleQuickCodeApply = () => {
    const parsed = parseTiles(quickCode);
    if (parsed.length === 0) {
      setCodeError('请输入有效的牌谱代码，例如 123m456p789s222z55z（0代表赤5）');
      return;
    }
    const maxClosedPlusWin = requiredClosed + 1;
    if (parsed.length !== maxClosedPlusWin) {
      setCodeError(`当前有 ${melds.length} 组副露，需要输入 ${maxClosedPlusWin} 张牌（最后 1 张自动作为和牌张），当前解析出 ${parsed.length} 张。`);
      return;
    }
    // Check <= 4 copies per id
    const tempCounts = new Array<number>(34).fill(0);
    for (const t of [...parsed, ...melds.flatMap((m) => m.tiles)]) {
      tempCounts[t.id]++;
      if (tempCounts[t.id] > 4) {
        setCodeError(`${tileIdToZhName(t.id)} 超过 4 张，请检查牌谱！`);
        return;
      }
    }
    setClosedTiles(sortTiles(parsed.slice(0, -1)));
    setWinTile(parsed[parsed.length - 1]);
    setQuickCode('');
    setCodeError('');
  };

  const handleWinTypeChange = (next: WinType) => {
    setWinType(next);
    if (next === 'ron') {
      setIsHaitei(false);
      setIsRinshan(false);
      setIsTenhou(false);
      setIsChiihou(false);
    } else {
      setIsHoutei(false);
      setIsChankan(false);
      setIsRenhou(false);
      setIsTsubameGaeshi(false);
      setIsKanburi(false);
    }
  };

  const handReady = closedTiles.length === requiredClosed && winTile !== null;

  const analysis = useMemo(() => {
    if (!handReady || !winTile) return null;
    const ctx: HandContext = {
      closedTiles,
      melds,
      winTile,
      winType,
      roundWind,
      seatWind,
      doraIndicators,
      uraDoraIndicators: riichiActive ? uraDoraIndicators : [],
      honba,
      isRiichi: isClosed && isRiichi,
      isDoubleRiichi: isClosed && isDoubleRiichi,
      isIppatsu: riichiActive && isIppatsu,
      isHaitei: winType === 'tsumo' && isHaitei,
      isHoutei: winType === 'ron' && isHoutei,
      isRinshan: winType === 'tsumo' && kanCount > 0 && isRinshan,
      isChankan: winType === 'ron' && isChankan,
      isTenhou: isClosed && melds.length === 0 && isDealer && winType === 'tsumo' && isTenhou,
      isChiihou: isClosed && melds.length === 0 && !isDealer && winType === 'tsumo' && isChiihou,
      isRenhou: isClosed && melds.length === 0 && !isDealer && winType === 'ron' && isRenhou,
      isTsubameGaeshi: winType === 'ron' && isTsubameGaeshi,
      isKanburi: winType === 'ron' && isKanburi,
      includeLocalYaku,
    };
    return analyzeLiveHand(ctx, riichiSticks);
  }, [
    handReady,
    closedTiles,
    melds,
    winTile,
    winType,
    roundWind,
    seatWind,
    doraIndicators,
    uraDoraIndicators,
    riichiActive,
    honba,
    isClosed,
    isRiichi,
    isDoubleRiichi,
    isIppatsu,
    isHaitei,
    isHoutei,
    kanCount,
    isRinshan,
    isChankan,
    isDealer,
    isTenhou,
    isChiihou,
    isRenhou,
    isTsubameGaeshi,
    isKanburi,
    includeLocalYaku,
    riichiSticks,
  ]);

  const formatScoreMain = () => {
    if (!analysis || !analysis.result.valid) return '';
    const p = analysis.result.payment;
    if (winType === 'ron') return `${p.ronTotal} 点`;
    if (isDealer) return `${p.tsumoAllTotal} ALL（合计 ${p.totalWon} 点）`;
    return `闲家 ${p.tsumoKoTotal} / 庄家 ${p.tsumoOyaTotal}（合计 ${p.totalWon} 点）`;
  };

  return (
    <div className="practice-layout">
      {/* Top Toolbar: Presets + Local Yaku Toggle + Reset */}
      <section className="control-strip">
        <div className="checker-presets-bar">
          <span className="presets-label">快捷示例：</span>
          <div className="mode-pills">
            {SAMPLE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="mode-pill"
                onClick={() => handleApplyPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-right">
          <label className="local-toggle" title="开启后将古役计入现场牌型算点">
            <input
              type="checkbox"
              checked={includeLocalYaku}
              onChange={() => onToggleLocalYaku(!includeLocalYaku)}
            />
            <span className="toggle-track">
              <span className="toggle-thumb" />
            </span>
            <span className="toggle-text">
              <Sparkles size={14} />
              计入古役
            </span>
          </label>

          <button type="button" className="btn-checker-clear" onClick={handleClearAll}>
            <RotateCcw size={14} />
            清空重填
          </button>
        </div>
      </section>

      {/* Interactive Live Hand Table Preview */}
      <section className="mahjong-table-card">
        <div className="table-corner tl" />
        <div className="table-corner tr" />
        <div className="table-corner bl" />
        <div className="table-corner br" />

        <div className="table-meta-bar">
          <div className="meta-left">
            <div className="wind-plate">
              <span className="wind-round">{WIND_LABEL_ZH[roundWind]}场</span>
              <span className="wind-sep">·</span>
              <span className="wind-seat">{WIND_LABEL_ZH[seatWind]}家</span>
              <span className={`dealer-badge ${isDealer ? 'is-oya' : 'is-ko'}`}>
                {isDealer ? '亲家（庄家）' : '子家（闲家）'}
              </span>
            </div>
            <div className="honba-plate">
              <strong>{honba} 本场</strong>
              {riichiSticks > 0 && <span className="honba-hint">· 供托 {riichiSticks} 根</span>}
            </div>
            <span className={`wintype-pill ${winType === 'tsumo' ? 'is-tsumo' : 'is-ron'}`}>
              {winType === 'tsumo' ? '自摸' : '荣和'}
            </span>
          </div>

          <div className={`hand-count-pill ${handReady ? 'is-ready' : ''}`}>
            手牌 {closedTiles.length}/{requiredClosed} · 和牌张 {winTile ? 1 : 0}/1
          </div>
        </div>

        {/* Interactive Dora / Ura Dora Indicators */}
        <div className="table-middle-row">
          <div className="dora-walls checker-dora-walls">
            <div
              className={`mj-dora-rack is-clickable ${target === 'dora' ? 'is-target-active' : ''}`}
              onClick={() => setTarget('dora')}
            >
              <div className="mj-dora-label">
                宝牌指示牌（点击已录牌可删除 · {doraIndicators.length}/5）
              </div>
              <div className="mj-dora-tiles">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const t = doraIndicators[idx];
                  if (t) {
                    return (
                      <button
                        key={idx}
                        type="button"
                        className="tile-remove-btn"
                        title="点击移除该宝牌指示牌"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDoraIndicators(doraIndicators.filter((_, i) => i !== idx));
                        }}
                      >
                        <MahjongTile tile={t} size="sm" highlight="dora" />
                      </button>
                    );
                  }
                  return <MahjongTile key={idx} faceDown size="sm" />;
                })}
              </div>
            </div>

            <div
              className={`mj-dora-rack is-clickable ${!riichiActive ? 'is-dimmed' : ''} ${target === 'ura' ? 'is-target-active' : ''}`}
              onClick={() => riichiActive && setTarget('ura')}
            >
              <div className="mj-dora-label">
                {riichiActive
                  ? `里宝牌指示牌（点击可删除 · ${uraDoraIndicators.length}/5）`
                  : '里宝牌（勾选立直后可录入）'}
              </div>
              <div className="mj-dora-tiles">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const t = riichiActive ? uraDoraIndicators[idx] : undefined;
                  if (t) {
                    return (
                      <button
                        key={idx}
                        type="button"
                        className="tile-remove-btn"
                        title="点击移除该里宝牌指示牌"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUraDoraIndicators(uraDoraIndicators.filter((_, i) => i !== idx));
                        }}
                      >
                        <MahjongTile tile={t} size="sm" highlight="dora" />
                      </button>
                    );
                  }
                  return <MahjongTile key={idx} faceDown size="sm" />;
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Editable Hand Display */}
        <div className="hand-stage checker-hand-stage">
          <div className="hand-stage-label">
            <span>当前录入牌型（点击单张牌或副露右上角可移除）</span>
          </div>
          <div className="hand-scroll-container">
            <div className="mj-hand-row">
              <div className="mj-primary-row">
                <div
                  className={`mj-closed-group checker-slot-zone ${target === 'closed' ? 'is-active' : ''}`}
                  onClick={() => setTarget('closed')}
                >
                  {closedTiles.map((t, i) => (
                    <button
                      key={`${t.id}-${i}`}
                      type="button"
                      className="tile-remove-btn"
                      title={`移除 ${tileIdToZhName(t.id)}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveClosed(i);
                      }}
                    >
                      <MahjongTile tile={t} size="lg" />
                    </button>
                  ))}
                  {closedTiles.length < requiredClosed && (
                    <span className="empty-tile-slot">
                      +{requiredClosed - closedTiles.length}
                    </span>
                  )}
                </div>

                <div
                  className={`mj-win-slot checker-slot-zone ${target === 'win' ? 'is-active' : ''}`}
                  onClick={() => setTarget('win')}
                >
                  <span className={`mj-win-badge ${winType === 'tsumo' ? 'is-tsumo' : 'is-ron'}`}>
                    {winType === 'tsumo' ? '自摸' : '荣和'}
                  </span>
                  {winTile ? (
                    <button
                      type="button"
                      className="tile-remove-btn"
                      title="点击移除和牌张"
                      onClick={(e) => {
                        e.stopPropagation();
                        setWinTile(null);
                        setTarget('win');
                      }}
                    >
                      <MahjongTile tile={winTile} size="lg" highlight="win" />
                    </button>
                  ) : (
                    <span className="empty-tile-slot is-win-placeholder">和牌</span>
                  )}
                </div>
              </div>

              {melds.length > 0 && (
                <div className="mj-melds-area">
                  {melds.map((m, i) => (
                    <div key={i} className="checker-meld-wrap">
                      <MeldDisplay meld={m} size="lg" />
                      <button
                        type="button"
                        className="meld-remove-x"
                        title="移除该副露"
                        onClick={() => handleRemoveMeld(i)}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Tile Picker + Situation Editor */}
      <section className="checker-editor-grid">
        {/* Left: Visual Tile Picker */}
        <div className="checker-card">
          <div className="checker-card-head">
            <h3>1. 点选录入牌面</h3>
            <div className="target-tabs">
              <button
                type="button"
                className={`target-tab ${target === 'closed' ? 'is-active' : ''}`}
                onClick={() => setTarget('closed')}
              >
                手牌 ({closedTiles.length}/{requiredClosed})
              </button>
              <button
                type="button"
                className={`target-tab ${target === 'win' ? 'is-active' : ''}`}
                onClick={() => setTarget('win')}
              >
                和牌张 ({winTile ? 1 : 0}/1)
              </button>
              <button
                type="button"
                className={`target-tab ${target === 'meld' ? 'is-active' : ''}`}
                onClick={() => setTarget('meld')}
              >
                添加副露 ({melds.length}/4)
              </button>
              <button
                type="button"
                className={`target-tab ${target === 'dora' ? 'is-active' : ''}`}
                onClick={() => setTarget('dora')}
              >
                宝牌 ({doraIndicators.length})
              </button>
              <button
                type="button"
                className={`target-tab ${target === 'ura' ? 'is-active' : ''}`}
                disabled={!riichiActive}
                onClick={() => setTarget('ura')}
              >
                里宝 ({riichiActive ? uraDoraIndicators.length : 0})
              </button>
            </div>
          </div>

          {target === 'meld' && (
            <div className="meld-type-strip">
              <span>副露类型：</span>
              {(
                [
                  ['chi', '吃（点顺子首张）'],
                  ['pon', '碰'],
                  ['daiminkan', '大明杠'],
                  ['kakan', '加杠'],
                  ['ankan', '暗杠'],
                ] as Array<[MeldType, string]>
              ).map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  className={`mini-opt-btn ${meldType === type ? 'is-active' : ''}`}
                  onClick={() => setMeldType(type)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="tile-palette">
            {PALETTE_ROWS.map((row) => (
              <div key={row.label} className="palette-row">
                <span className="palette-row-label">{row.label}</span>
                <div className="palette-tiles">
                  {row.tiles.map((t, idx) => {
                    const enabled = canAddTile(t);
                    const rem = remainingFor(t);
                    return (
                      <button
                        key={`${t.id}-${t.isRed ? 'r' : idx}`}
                        type="button"
                        className={`palette-tile-btn ${!enabled ? 'is-disabled' : ''}`}
                        disabled={!enabled}
                        onClick={() => handlePaletteClick(t)}
                        title={`${tileIdToZhName(t.id)}${t.isRed ? '(赤宝牌)' : ''} · 剩余 ${rem} 张`}
                      >
                        <MahjongTile tile={t} size="sm" />
                        {rem < 4 && <span className="palette-rem">{rem}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* MPSZ Quick Code Input */}
          <div className="quick-code-bar">
            <input
              type="text"
              placeholder="快捷牌谱输入（如 123m456p789s222z55z，0=赤5）"
              value={quickCode}
              onChange={(e) => {
                setQuickCode(e.target.value);
                setCodeError('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleQuickCodeApply()}
            />
            <button type="button" className="btn-secondary" onClick={handleQuickCodeApply}>
              解析填入
            </button>
          </div>
          {codeError && <div className="code-error-msg">{codeError}</div>}
        </div>

        {/* Right: Game Situation Controls */}
        <div className="checker-card">
          <div className="checker-card-head">
            <h3>2. 设置当局基本情况</h3>
          </div>

          <div className="situ-form">
            <div className="situ-row">
              <span className="situ-label">和牌方式</span>
              <div className="seg-group">
                <button
                  type="button"
                  className={winType === 'ron' ? 'is-active is-ron' : ''}
                  onClick={() => handleWinTypeChange('ron')}
                >
                  荣和
                </button>
                <button
                  type="button"
                  className={winType === 'tsumo' ? 'is-active is-tsumo' : ''}
                  onClick={() => handleWinTypeChange('tsumo')}
                >
                  自摸
                </button>
              </div>
            </div>

            <div className="situ-row">
              <span className="situ-label">场风</span>
              <div className="seg-group">
                {(['east', 'south', 'west', 'north'] as Wind[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={roundWind === w ? 'is-active' : ''}
                    onClick={() => setRoundWind(w)}
                  >
                    {WIND_LABEL_ZH[w]}场
                  </button>
                ))}
              </div>
            </div>

            <div className="situ-row">
              <span className="situ-label">自风（庄闲）</span>
              <div className="seg-group">
                {(['east', 'south', 'west', 'north'] as Wind[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={seatWind === w ? 'is-active' : ''}
                    onClick={() => {
                      setSeatWind(w);
                      if (w === 'east') {
                        setIsChiihou(false);
                        setIsRenhou(false);
                      } else {
                        setIsTenhou(false);
                      }
                    }}
                  >
                    {WIND_LABEL_ZH[w]}
                    {w === 'east' ? '(庄)' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="situ-row counters-row">
              <div className="counter-box">
                <span className="situ-label">本场数</span>
                <div className="stepper-mini">
                  <button
                    type="button"
                    onClick={() => setHonba((h) => Math.max(0, h - 1))}
                    aria-label="减少本场"
                  >
                    <Minus size={14} />
                  </button>
                  <strong>{honba} 本场</strong>
                  <button
                    type="button"
                    onClick={() => setHonba((h) => Math.min(12, h + 1))}
                    aria-label="增加本场"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <div className="counter-box">
                <span className="situ-label">桌面立直供托棒</span>
                <div className="stepper-mini">
                  <button
                    type="button"
                    onClick={() => setRiichiSticks((s) => Math.max(0, s - 1))}
                    aria-label="减少立直棒"
                  >
                    <Minus size={14} />
                  </button>
                  <strong>{riichiSticks} 根</strong>
                  <button
                    type="button"
                    onClick={() => setRiichiSticks((s) => Math.min(10, s + 1))}
                    aria-label="增加立直棒"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="situ-flags-block">
              <span className="situ-label">特殊场况（按门清/荣自摸自动过滤）</span>
              <div className="flag-chips">
                <button
                  type="button"
                  className={`flag-chip ${isRiichi && isClosed ? 'is-on' : ''}`}
                  disabled={!isClosed}
                  onClick={() => {
                    const next = !isRiichi;
                    setIsRiichi(next);
                    if (next) {
                      setIsDoubleRiichi(false);
                      setIsTenhou(false);
                      setIsChiihou(false);
                      setIsRenhou(false);
                    } else {
                      setIsIppatsu(false);
                    }
                  }}
                >
                  立直
                </button>
                <button
                  type="button"
                  className={`flag-chip ${isDoubleRiichi && isClosed ? 'is-on' : ''}`}
                  disabled={!isClosed}
                  onClick={() => {
                    const next = !isDoubleRiichi;
                    setIsDoubleRiichi(next);
                    if (next) {
                      setIsRiichi(false);
                      setIsTenhou(false);
                      setIsChiihou(false);
                      setIsRenhou(false);
                    } else {
                      setIsIppatsu(false);
                    }
                  }}
                >
                  两立直
                </button>
                <button
                  type="button"
                  className={`flag-chip ${riichiActive && isIppatsu ? 'is-on' : ''}`}
                  disabled={!riichiActive}
                  onClick={() => setIsIppatsu(!isIppatsu)}
                >
                  一发
                </button>
                {winType === 'tsumo' ? (
                  <>
                    <button
                      type="button"
                      className={`flag-chip ${isHaitei ? 'is-on' : ''}`}
                      onClick={() => {
                        setIsHaitei(!isHaitei);
                        if (!isHaitei) setIsRinshan(false);
                      }}
                    >
                      海底摸月
                    </button>
                    <button
                      type="button"
                      className={`flag-chip ${kanCount > 0 && isRinshan ? 'is-on' : ''}`}
                      disabled={kanCount === 0}
                      title={kanCount === 0 ? '需先添加杠子副露' : '开杠岭上牌自摸'}
                      onClick={() => {
                        setIsRinshan(!isRinshan);
                        if (!isRinshan) {
                          setIsHaitei(false);
                          setIsIppatsu(false);
                        }
                      }}
                    >
                      岭上开花
                    </button>
                    {isDealer ? (
                      <button
                        type="button"
                        className={`flag-chip ${isClosed && melds.length === 0 && isTenhou ? 'is-on' : ''}`}
                        disabled={!isClosed || melds.length > 0}
                        onClick={() => {
                          setIsTenhou(!isTenhou);
                          if (!isTenhou) {
                            setIsRiichi(false);
                            setIsDoubleRiichi(false);
                            setIsIppatsu(false);
                          }
                        }}
                      >
                        天和
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`flag-chip ${isClosed && melds.length === 0 && isChiihou ? 'is-on' : ''}`}
                        disabled={!isClosed || melds.length > 0}
                        onClick={() => {
                          setIsChiihou(!isChiihou);
                          if (!isChiihou) {
                            setIsRiichi(false);
                            setIsDoubleRiichi(false);
                            setIsIppatsu(false);
                          }
                        }}
                      >
                        地和
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`flag-chip ${isHoutei ? 'is-on' : ''}`}
                      onClick={() => {
                        setIsHoutei(!isHoutei);
                        if (!isHoutei) setIsChankan(false);
                      }}
                    >
                      河底捞鱼
                    </button>
                    <button
                      type="button"
                      className={`flag-chip ${isChankan ? 'is-on' : ''}`}
                      onClick={() => {
                        setIsChankan(!isChankan);
                        if (!isChankan) setIsHoutei(false);
                      }}
                    >
                      抢杠
                    </button>
                    {includeLocalYaku && (
                      <>
                        {!isDealer && (
                          <button
                            type="button"
                            className={`flag-chip is-local-chip ${isClosed && melds.length === 0 && isRenhou ? 'is-on' : ''}`}
                            disabled={!isClosed || melds.length > 0}
                            onClick={() => setIsRenhou(!isRenhou)}
                          >
                            人和(古役)
                          </button>
                        )}
                        <button
                          type="button"
                          className={`flag-chip is-local-chip ${isTsubameGaeshi ? 'is-on' : ''}`}
                          onClick={() => setIsTsubameGaeshi(!isTsubameGaeshi)}
                        >
                          燕返(古役)
                        </button>
                        <button
                          type="button"
                          className={`flag-chip is-local-chip ${isKanburi ? 'is-on' : ''}`}
                          onClick={() => setIsKanburi(!isKanburi)}
                        >
                          杠振(古役)
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Score Result & Boundary Case Report */}
      <section className="answer-card">
        {!handReady ? (
          <div className="checker-empty-result">
            <Trash2 size={20} style={{ opacity: 0.45 }} />
            <div>
              <strong>请完成 14 张和牌录入</strong>
              <p>
                还需录入{' '}
                {closedTiles.length < requiredClosed
                  ? `手牌 ${requiredClosed - closedTiles.length} 张`
                  : ''}
                {closedTiles.length < requiredClosed && !winTile ? ' 和 ' : ''}
                {!winTile ? '1 张和牌张' : ''}
                ，录入完成后将即时显示参考得点计算与边界情况检查。
              </p>
            </div>
          </div>
        ) : analysis && !analysis.result.valid ? (
          <div className="solution-panel">
            <div className="solution-banner is-review">
              <div className="banner-left">
                <AlertTriangle size={22} />
                <div>
                  <h4>当前牌型无法直接计分：{analysis.result.error}</h4>
                  <p>请检查手牌是否凑齐四面子一雀头 / 七对子 / 国士无双，或是否满足起和役（如断幺九、役牌、立直等）。</p>
                </div>
              </div>
            </div>

            {analysis.boundaries.length > 0 && (
              <div className="boundary-panel">
                <h5>边界与待确认提示</h5>
                {analysis.boundaries.map((b) => (
                  <div key={b.id} className={`boundary-item is-${b.level}`}>
                    {b.level === 'warning' ? <AlertTriangle size={17} /> : <Info size={17} />}
                    <div>
                      <strong>{b.title}</strong>
                      <p>{b.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          analysis && (
            <div className="solution-panel">
              {/* Hero Reference Score Banner */}
              <div className="solution-banner is-perfect">
                <div className="banner-left">
                  <CheckCircle2 size={24} />
                  <div>
                    <h4>
                      参考得点：{analysis.result.rankLabel} · {formatScoreMain()}
                    </h4>
                    <p>
                      {analysis.result.isYakuman
                        ? `${analysis.result.rankLabel}（不计普通役与宝牌）`
                        : `${analysis.result.fu.roundedFu} 符 ${analysis.result.totalHan} 番（役种 ${analysis.result.yakuHan} 番 + 宝牌 ${analysis.result.dora.totalDora} 番）`}
                      {riichiSticks > 0
                        ? ` · 另收桌面供托棒 +${riichiSticks * 1000} → 净收合计 ${analysis.totalWithKyotaku} 点`
                        : ''}
                    </p>
                  </div>
                </div>
              </div>

              {/* Boundary & Unconfirmed Edge Cases Panel */}
              <div className="boundary-panel">
                <div className="boundary-head">
                  <h5>未确认的边界情况与现场规则差异检查</h5>
                  <span className="boundary-count">
                    {analysis.boundaries.length === 0
                      ? '✓ 规则判定清晰，无待确认边界'
                      : `发现 ${analysis.boundaries.length} 项需留意`}
                  </span>
                </div>

                {analysis.boundaries.length === 0 ? (
                  <div className="boundary-clean">
                    <CheckCircle2 size={16} />
                    <span>当前手牌的宝牌、拆解与常见线下规则均无明显分歧，可直接参考下方点数结算。</span>
                  </div>
                ) : (
                  <div className="boundary-list">
                    {analysis.boundaries.map((b) => (
                      <div key={b.id} className={`boundary-item is-${b.level}`}>
                        {b.level === 'warning' ? <AlertTriangle size={17} /> : <Info size={17} />}
                        <div>
                          <strong>{b.title}</strong>
                          <p>{b.description}</p>
                          {b.altNote && <div className="boundary-alt">{b.altNote}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Detailed 3-Step Breakdown */}
              <div className="solution-steps-grid">
                <div className="sol-step-card">
                  <div className="sol-step-head">
                    <div className="sol-step-title">
                      <span className="sol-badge">第一步</span>
                      <h5>符数明细</h5>
                    </div>
                  </div>
                  <div className="sol-answer-highlight">
                    <span className="ans-main">
                      {analysis.result.decomposition.shape === 'kokushi'
                        ? '役满不计符'
                        : `${analysis.result.fu.roundedFu} 符`}
                    </span>
                    {!analysis.result.fu.isFixed && analysis.result.fu.rawFu > 0 && (
                      <span className="ans-sub">（原始 {analysis.result.fu.rawFu} 符 → 进位）</span>
                    )}
                  </div>
                  <div className="wait-note">
                    听牌判定（高点法）：
                    <strong>{WAIT_LABELS[analysis.result.decomposition.waitType]}</strong>
                  </div>
                  <ul className="fu-breakdown-list">
                    {analysis.result.fu.items.map((item, idx) => (
                      <li key={idx}>
                        <span className="fu-item-name">
                          <strong>{item.label}</strong>
                          <small>{item.detail}</small>
                        </span>
                        <span className="fu-item-val">+{item.fu} 符</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="sol-step-card">
                  <div className="sol-step-head">
                    <div className="sol-step-title">
                      <span className="sol-badge">第二步</span>
                      <h5>成立役种与宝牌</h5>
                    </div>
                  </div>
                  <div className="sol-answer-highlight">
                    <span className="ans-main">
                      {analysis.result.isYakuman
                        ? analysis.result.rankLabel
                        : `${analysis.result.totalHan} 番`}
                    </span>
                    {!analysis.result.isYakuman && (
                      <span className="ans-sub">
                        （役种 {analysis.result.yakuHan} + 宝牌 {analysis.result.dora.totalDora}）
                      </span>
                    )}
                  </div>
                  <div className="yaku-match-list">
                    {analysis.result.yaku.map((y, idx) => (
                      <div
                        key={`${y.id}-${idx}`}
                        className={`yaku-match-row ${y.isLocal ? 'is-local' : ''}`}
                      >
                        <div className="yaku-match-name">
                          <strong>{y.name}</strong>
                          <span className="jp-sub">{y.jpName}</span>
                          {y.isLocal && <span className="mini-tag local">古役</span>}
                          {y.note && <span className="mini-tag note">{y.note}</span>}
                        </div>
                        <span className="yaku-match-han">
                          {y.yakumanMultiplier
                            ? y.yakumanMultiplier === 2
                              ? '双倍役满'
                              : '役满'
                            : `${y.han} 番`}
                        </span>
                      </div>
                    ))}
                    {!analysis.result.isYakuman && (
                      <div className="dora-summary-box">
                        <div className="dora-counts">
                          <span>表宝牌：{analysis.result.dora.doraCount}</span>
                          <span>里宝牌：{analysis.result.dora.uraDoraCount}</span>
                          <span>赤宝牌：{analysis.result.dora.akaDoraCount}</span>
                        </div>
                        {doraIndicators.length > 0 && (
                          <div className="dora-mapping">
                            <span>对应宝牌：</span>
                            <div className="dora-mini-tiles">
                              {doraIndicators.map((ind, i) => (
                                <span key={i} className="dora-pair-chip">
                                  <MahjongTile tile={{ id: getDoraFromIndicator(ind.id) }} size="xs" />
                                </span>
                              ))}
                              {riichiActive &&
                                uraDoraIndicators.map((ind, i) => (
                                  <span key={`u-${i}`} className="dora-pair-chip is-ura">
                                    <MahjongTile tile={{ id: getDoraFromIndicator(ind.id) }} size="xs" />
                                  </span>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="sol-step-card full-width">
                  <div className="sol-step-head">
                    <div className="sol-step-title">
                      <span className="sol-badge">第三步</span>
                      <h5>参考得点计算过程</h5>
                    </div>
                  </div>
                  <div className="sol-answer-highlight">
                    <span className="ans-main score-accent">{formatScoreMain()}</span>
                    {riichiSticks > 0 && (
                      <span className="ans-note">
                        含 {riichiSticks} 根供托棒合计净收 {analysis.totalWithKyotaku} 点
                      </span>
                    )}
                  </div>
                  <ol className="calc-steps-list">
                    {analysis.result.payment.steps.map((line, idx) => (
                      <li key={idx}>{line}</li>
                    ))}
                    {riichiSticks > 0 && (
                      <li>
                        立直供托棒结算：桌面 {riichiSticks} 根供托棒（+{riichiSticks * 1000} 点）归和牌者所有 → 净收合计 {analysis.totalWithKyotaku} 点
                      </li>
                    )}
                  </ol>
                </div>
              </div>
            </div>
          )
        )}
      </section>
    </div>
  );
};
