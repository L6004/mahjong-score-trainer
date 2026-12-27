import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  Flame,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { generateProblem, GeneratedProblem, TrainingMode } from '../mahjong/generator';
import { scoreHand } from '../mahjong/scorer';
import { getDoraFromIndicator, tileIdToZhName, WIND_LABEL_ZH } from '../mahjong/tiles';
import { WaitType } from '../mahjong/types';
import { DoraWall, HandDisplay } from './HandDisplay';
import { MahjongTile } from './MahjongTile';

interface PracticeArenaProps {
  includeLocalYaku: boolean;
  onToggleLocalYaku: (val: boolean) => void;
}

const MODE_OPTIONS: Array<{ id: TrainingMode; label: string; desc: string }> = [
  { id: 'all', label: '综合随机', desc: '全类型均衡实战' },
  { id: 'fu_focus', label: '符数精算', desc: '1~4番专练符数' },
  { id: 'open_melds', label: '副露与杠', desc: '吃碰杠与食下减番' },
  { id: 'high_score', label: '满贯役满', desc: '高打点与役满挑战' },
  { id: 'local_yaku', label: '古役专项', desc: '体验经典地方古役' },
];

const FU_PRESETS = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110];
const HAN_PRESETS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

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

interface StepCheckResult {
  fuCorrect: boolean;
  hanCorrect: boolean;
  scoreCorrect: boolean;
  allCorrect: boolean;
  userFuLabel: string;
  userHanLabel: string;
  userScoreLabel: string;
}

export const PracticeArena: React.FC<PracticeArenaProps> = ({
  includeLocalYaku,
  onToggleLocalYaku,
}) => {
  const [mode, setMode] = useState<TrainingMode>('all');
  const [problem, setProblem] = useState<GeneratedProblem>(() =>
    generateProblem('all', includeLocalYaku)
  );

  // Active input step: 1 = Fu, 2 = Han, 3 = Final Score
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);

  // Step 1: Fu input
  const [fuInput, setFuInput] = useState<string>('');
  const [fuSkippedMangan, setFuSkippedMangan] = useState<boolean>(false);

  // Step 2: Han / Yakuman input
  const [hanInput, setHanInput] = useState<string>('');
  const [yakumanMultInput, setYakumanMultInput] = useState<number | null>(null);

  // Step 3: Score input
  const [ronScoreInput, setRonScoreInput] = useState<string>('');
  const [tsumoAllInput, setTsumoAllInput] = useState<string>('');
  const [tsumoKoInput, setTsumoKoInput] = useState<string>('');
  const [tsumoOyaInput, setTsumoOyaInput] = useState<string>('');

  // Mobile hand zoom toggle
  const [mobileZoomed, setMobileZoomed] = useState<boolean>(false);

  // Submission & stats
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [revealedOnly, setRevealedOnly] = useState<boolean>(false);
  const [stats, setStats] = useState({ total: 0, perfect: 0, streak: 0 });

  // Always re-evaluate current problem with active includeLocalYaku toggle
  const effectiveContext = useMemo(
    () => ({ ...problem.context, includeLocalYaku }),
    [problem.context, includeLocalYaku]
  );

  const solution = useMemo(() => {
    const res = scoreHand(effectiveContext);
    return res.valid ? res : problem.solution;
  }, [effectiveContext, problem.solution]);

  const isDealer = effectiveContext.seatWind === 'east';
  const winType = effectiveContext.winType;

  const resetInputs = () => {
    setActiveStep(1);
    setFuInput('');
    setFuSkippedMangan(false);
    setHanInput('');
    setYakumanMultInput(null);
    setRonScoreInput('');
    setTsumoAllInput('');
    setTsumoKoInput('');
    setTsumoOyaInput('');
    setSubmitted(false);
    setRevealedOnly(false);
  };

  const handleNextProblem = (nextMode = mode, nextLocal = includeLocalYaku) => {
    const effectiveMode = nextMode === 'local_yaku' && !nextLocal ? 'all' : nextMode;
    setProblem(generateProblem(effectiveMode, nextLocal));
    resetInputs();
  };

  const handleModeChange = (newMode: TrainingMode) => {
    let nextLocal = includeLocalYaku;
    if (newMode === 'local_yaku' && !includeLocalYaku) {
      nextLocal = true;
      onToggleLocalYaku(true);
    }
    setMode(newMode);
    handleNextProblem(newMode, nextLocal);
  };

  const handleToggleLocal = () => {
    const next = !includeLocalYaku;
    onToggleLocalYaku(next);
    if (!next && mode === 'local_yaku') {
      setMode('all');
      handleNextProblem('all', false);
    } else if (submitted) {
      // Keep viewing with new toggle or regenerate cleanly
      handleNextProblem(mode, next);
    }
  };

  // Compute check result when submitted
  const checkResult: StepCheckResult | null = useMemo(() => {
    if (!submitted) return null;

    // 1. Check Fu
    const parsedFu = parseInt(fuInput, 10);
    let fuCorrect = false;
    let userFuLabel = '未填写';
    if (fuSkippedMangan) {
      userFuLabel = '满贯以上（不计符）';
      fuCorrect = solution.fuIrrelevant;
    } else if (!Number.isNaN(parsedFu)) {
      userFuLabel = `${parsedFu} 符`;
      fuCorrect = parsedFu === solution.fu.roundedFu;
    }

    // 2. Check Han
    let hanCorrect = false;
    let userHanLabel = '未填写';
    if (yakumanMultInput !== null) {
      userHanLabel = yakumanMultInput === 1 ? '役满' : `${yakumanMultInput}倍役满`;
      hanCorrect = solution.isYakuman && solution.yakumanMultiplier === yakumanMultInput;
    } else if (hanInput.trim() !== '') {
      const parsedHan = parseInt(hanInput, 10);
      if (!Number.isNaN(parsedHan)) {
        userHanLabel = `${parsedHan} 番`;
        if (solution.isYakuman) {
          hanCorrect = parsedHan === 13 * solution.yakumanMultiplier;
        } else {
          hanCorrect = parsedHan === solution.totalHan;
        }
      }
    }

    // 3. Check Final Score
    let scoreCorrect = false;
    let userScoreLabel = '未填写';
    const p = solution.payment;
    if (winType === 'ron') {
      const v = parseInt(ronScoreInput, 10);
      if (!Number.isNaN(v)) {
        userScoreLabel = `${v} 点`;
        scoreCorrect = v === p.ronTotal;
      }
    } else if (isDealer) {
      const v = parseInt(tsumoAllInput, 10);
      if (!Number.isNaN(v)) {
        userScoreLabel = `${v} ALL（合计 ${v * 3}）`;
        scoreCorrect = v === p.tsumoAllTotal;
      }
    } else {
      const ko = parseInt(tsumoKoInput, 10);
      const oya = parseInt(tsumoOyaInput, 10);
      if (!Number.isNaN(ko) && !Number.isNaN(oya)) {
        userScoreLabel = `${ko} / ${oya}（合计 ${ko * 2 + oya}）`;
        scoreCorrect = ko === p.tsumoKoTotal && oya === p.tsumoOyaTotal;
      }
    }

    return {
      fuCorrect,
      hanCorrect,
      scoreCorrect,
      allCorrect: fuCorrect && hanCorrect && scoreCorrect,
      userFuLabel,
      userHanLabel,
      userScoreLabel,
    };
  }, [
    submitted,
    fuInput,
    fuSkippedMangan,
    hanInput,
    yakumanMultInput,
    ronScoreInput,
    tsumoAllInput,
    tsumoKoInput,
    tsumoOyaInput,
    solution,
    winType,
    isDealer,
  ]);

  const handleSubmit = () => {
    if (submitted) return;
    setSubmitted(true);
    setRevealedOnly(false);

    // Evaluate immediately for stats
    const parsedFu = parseInt(fuInput, 10);
    const fuOk = fuSkippedMangan ? solution.fuIrrelevant : parsedFu === solution.fu.roundedFu;

    let hanOk = false;
    if (yakumanMultInput !== null) {
      hanOk = solution.isYakuman && solution.yakumanMultiplier === yakumanMultInput;
    } else {
      const parsedHan = parseInt(hanInput, 10);
      hanOk = solution.isYakuman
        ? parsedHan === 13 * solution.yakumanMultiplier
        : parsedHan === solution.totalHan;
    }

    let scoreOk = false;
    const p = solution.payment;
    if (winType === 'ron') {
      scoreOk = parseInt(ronScoreInput, 10) === p.ronTotal;
    } else if (isDealer) {
      scoreOk = parseInt(tsumoAllInput, 10) === p.tsumoAllTotal;
    } else {
      scoreOk =
        parseInt(tsumoKoInput, 10) === p.tsumoKoTotal &&
        parseInt(tsumoOyaInput, 10) === p.tsumoOyaTotal;
    }

    const perfect = fuOk && hanOk && scoreOk;
    setStats((prev) => ({
      total: prev.total + 1,
      perfect: prev.perfect + (perfect ? 1 : 0),
      streak: perfect ? prev.streak + 1 : 0,
    }));
  };

  const handleReveal = () => {
    setSubmitted(true);
    setRevealedOnly(true);
  };

  // Situational badges
  const situBadges: Array<{ text: string; tone: 'gold' | 'crimson' | 'emerald' | 'purple' }> = [];
  if (effectiveContext.isDoubleRiichi) situBadges.push({ text: '两立直', tone: 'crimson' });
  else if (effectiveContext.isRiichi) situBadges.push({ text: '立直', tone: 'crimson' });
  if (effectiveContext.isIppatsu) situBadges.push({ text: '一发', tone: 'gold' });
  if (effectiveContext.isHaitei) situBadges.push({ text: '海底摸月', tone: 'emerald' });
  if (effectiveContext.isHoutei) situBadges.push({ text: '河底捞鱼', tone: 'emerald' });
  if (effectiveContext.isRinshan) situBadges.push({ text: '岭上开花', tone: 'gold' });
  if (effectiveContext.isChankan) situBadges.push({ text: '抢杠', tone: 'crimson' });
  if (effectiveContext.isTenhou) situBadges.push({ text: '天和（庄家首巡）', tone: 'gold' });
  if (effectiveContext.isChiihou) situBadges.push({ text: '地和（闲家首巡）', tone: 'gold' });
  if (effectiveContext.isRenhou && includeLocalYaku)
    situBadges.push({ text: '人和（首巡荣和·古役）', tone: 'purple' });
  if (effectiveContext.isTsubameGaeshi && includeLocalYaku)
    situBadges.push({ text: '荣和立直宣言牌（燕返）', tone: 'purple' });
  if (effectiveContext.isKanburi && includeLocalYaku)
    situBadges.push({ text: '荣和开杠后舍牌（杠振）', tone: 'purple' });

  const isClosed = effectiveContext.melds.every((m) => m.type === 'ankan');

  const step1Done = fuSkippedMangan || fuInput.trim() !== '';
  const step2Done = yakumanMultInput !== null || hanInput.trim() !== '';
  const step3Done =
    winType === 'ron'
      ? ronScoreInput.trim() !== ''
      : isDealer
        ? tsumoAllInput.trim() !== ''
        : tsumoKoInput.trim() !== '' && tsumoOyaInput.trim() !== '';

  const accuracy = stats.total > 0 ? Math.round((stats.perfect / stats.total) * 100) : 0;

  const formatCorrectScore = () => {
    const p = solution.payment;
    if (winType === 'ron') return `${p.ronTotal} 点`;
    if (isDealer) return `${p.tsumoAllTotal} ALL（总计 ${p.totalWon} 点）`;
    return `闲家 ${p.tsumoKoTotal} / 庄家 ${p.tsumoOyaTotal}（总计 ${p.totalWon} 点）`;
  };

  return (
    <div className="practice-layout">
      {/* Control Toolbar */}
      <section className="control-strip">
        <div className="mode-pills" role="tablist" aria-label="训练模式">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`mode-pill ${mode === opt.id ? 'is-active' : ''}`}
              onClick={() => handleModeChange(opt.id)}
              title={opt.desc}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="control-right">
          <label className="local-toggle" title="开启后将古役（大车轮、五门齐、三连刻等）计入役种">
            <input
              type="checkbox"
              checked={includeLocalYaku}
              onChange={handleToggleLocal}
            />
            <span className="toggle-track">
              <span className="toggle-thumb" />
            </span>
            <span className="toggle-text">
              <Sparkles size={14} />
              计入古役
            </span>
          </label>

          <div className="stats-chip" title="本次练习统计">
            <span className="stat-item">
              <Award size={14} />
              {stats.perfect}/{stats.total} ({accuracy}%)
            </span>
            <span className="stat-divider" />
            <span className="stat-item streak">
              <Flame size={14} />
              {stats.streak} 连胜
            </span>
          </div>
        </div>
      </section>

      {/* Main Mahjong Table Card */}
      <section className="mahjong-table-card">
        <div className="table-corner tl" />
        <div className="table-corner tr" />
        <div className="table-corner bl" />
        <div className="table-corner br" />

        {/* Table Situation Header */}
        <div className="table-meta-bar">
          <div className="meta-left">
            <div className="wind-plate">
              <span className="wind-round">{WIND_LABEL_ZH[effectiveContext.roundWind]}场</span>
              <span className="wind-sep">·</span>
              <span className="wind-seat">{WIND_LABEL_ZH[effectiveContext.seatWind]}家</span>
              <span className={`dealer-badge ${isDealer ? 'is-oya' : 'is-ko'}`}>
                {isDealer ? '亲家（庄家）' : '子家（闲家）'}
              </span>
            </div>

            <div className="honba-plate" title="本场棒：荣和+300×本场，自摸每人+100×本场">
              <span className="honba-stick" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <strong>{effectiveContext.honba} 本场</strong>
              {effectiveContext.honba > 0 && (
                <span className="honba-hint">
                  ({winType === 'ron'
                    ? `+${effectiveContext.honba * 300}`
                    : `每人+${effectiveContext.honba * 100}`})
                </span>
              )}
            </div>

            <span className={`wintype-pill ${winType === 'tsumo' ? 'is-tsumo' : 'is-ron'}`}>
              {winType === 'tsumo' ? '自摸和牌' : '荣和和牌'}
            </span>

            <span className="menzen-pill">{isClosed ? '门前清' : '副露'}</span>
          </div>

          <button
            type="button"
            className="btn-refresh-hand"
            onClick={() => handleNextProblem()}
            title="随机生成新牌例"
          >
            <RefreshCw size={15} />
            换一题
          </button>
        </div>

        {/* Situational Yaku Badges + Dora Wall */}
        <div className="table-middle-row">
          <div className="situ-box">
            <div className="box-caption">场况与特殊条件</div>
            <div className="situ-badges">
              {situBadges.length > 0 ? (
                situBadges.map((b, i) => (
                  <span key={i} className={`situ-badge tone-${b.tone}`}>
                    {b.text}
                  </span>
                ))
              ) : (
                <span className="situ-none">无特殊场况（非立直 / 非海河底 / 非岭上抢杠）</span>
              )}
            </div>
          </div>

          <div className="dora-walls">
            <DoraWall indicators={effectiveContext.doraIndicators} label="宝牌指示牌" size="sm" />
            <DoraWall
              indicators={effectiveContext.uraDoraIndicators}
              label={
                effectiveContext.isRiichi || effectiveContext.isDoubleRiichi
                  ? '里宝牌指示牌'
                  : '里宝牌（未立直）'
              }
              dimmed={!(effectiveContext.isRiichi || effectiveContext.isDoubleRiichi)}
              size="sm"
            />
          </div>
        </div>

        {/* Winning Hand Display */}
        <div className={`hand-stage ${mobileZoomed ? 'is-mobile-zoomed' : ''}`}>
          <div className="hand-stage-label">
            <span>和牌牌型</span>
            <div className="hand-stage-actions">
              <button
                type="button"
                className="btn-mobile-zoom"
                onClick={() => setMobileZoomed((z) => !z)}
              >
                {mobileZoomed ? '适配全览' : '放大滑动'}
              </button>
              <span className="stage-tag">{problem.tag}</span>
            </div>
          </div>
          <div className="hand-scroll-container">
            <HandDisplay
              closedTiles={effectiveContext.closedTiles}
              winTile={effectiveContext.winTile}
              melds={effectiveContext.melds}
              winType={winType}
              size="lg"
              showWinBadge
            />
          </div>
        </div>
      </section>

      {/* 3-Step Interactive Answer Panel */}
      <section className="answer-card">
        <div className="stepper-header">
          <button
            type="button"
            className={`step-tab ${activeStep === 1 ? 'is-current' : ''} ${step1Done ? 'is-filled' : ''}`}
            onClick={() => setActiveStep(1)}
          >
            <span className="step-num">1</span>
            <span className="step-info">
              <strong>第一步 · 符数</strong>
              <small>
                {fuSkippedMangan
                  ? '满贯以上(不计符)'
                  : fuInput
                    ? `${fuInput} 符`
                    : '选择或输入符数'}
              </small>
            </span>
          </button>

          <div className="step-connector" />

          <button
            type="button"
            className={`step-tab ${activeStep === 2 ? 'is-current' : ''} ${step2Done ? 'is-filled' : ''}`}
            onClick={() => setActiveStep(2)}
          >
            <span className="step-num">2</span>
            <span className="step-info">
              <strong>第二步 · 番数</strong>
              <small>
                {yakumanMultInput !== null
                  ? yakumanMultInput === 1
                    ? '役满'
                    : `${yakumanMultInput}倍役满`
                  : hanInput
                    ? `${hanInput} 番`
                    : '选择总番数/役满'}
              </small>
            </span>
          </button>

          <div className="step-connector" />

          <button
            type="button"
            className={`step-tab ${activeStep === 3 ? 'is-current' : ''} ${step3Done ? 'is-filled' : ''}`}
            onClick={() => setActiveStep(3)}
          >
            <span className="step-num">3</span>
            <span className="step-info">
              <strong>第三步 · 最终得点</strong>
              <small>
                {step3Done
                  ? winType === 'ron'
                    ? `${ronScoreInput} 点`
                    : isDealer
                      ? `${tsumoAllInput} ALL`
                      : `${tsumoKoInput} / ${tsumoOyaInput}`
                  : `含 ${effectiveContext.honba} 本场`}
              </small>
            </span>
          </button>
        </div>

        {/* Step Content Area */}
        {!submitted && (
          <div className="step-body">
            {activeStep === 1 && (
              <div className="step-pane">
                <div className="pane-title">
                  <h3>第一步：计算符数（Fu）</h3>
                  <p>
                    请算出进位后的符数（平和自摸 20 符、七对子 25 符、食平和荣和 30 符）。若确定为 5 番满贯及以上，可直接点击「满贯以上不计符」。
                  </p>
                </div>

                <div className="preset-grid">
                  {FU_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`preset-btn ${!fuSkippedMangan && fuInput === String(val) ? 'is-selected' : ''}`}
                      onClick={() => {
                        setFuSkippedMangan(false);
                        setFuInput(String(val));
                      }}
                    >
                      {val} 符
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`preset-btn preset-special ${fuSkippedMangan ? 'is-selected' : ''}`}
                    onClick={() => {
                      setFuSkippedMangan(true);
                      setFuInput('');
                    }}
                  >
                    满贯以上（不计符）
                  </button>
                </div>

                <div className="custom-input-row">
                  <label htmlFor="fu-custom">自定义符数：</label>
                  <input
                    id="fu-custom"
                    type="number"
                    inputMode="numeric"
                    min={20}
                    max={170}
                    step={5}
                    placeholder="如 40"
                    value={fuInput}
                    onChange={(e) => {
                      setFuSkippedMangan(false);
                      setFuInput(e.target.value);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveStep(2)}
                  />
                  <span className="unit-text">符</span>
                </div>
              </div>
            )}

            {activeStep === 2 && (
              <div className="step-pane">
                <div className="pane-title">
                  <h3>第二步：计算总番数（含宝牌 / 里宝牌 / 赤宝牌）</h3>
                  <p>
                    统计所有成立的役种番数 + 宝牌总数；若为役满牌型（忽略普通役与宝牌），请直接选择对应的役满倍数。
                  </p>
                </div>

                <div className="preset-grid">
                  {HAN_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`preset-btn ${yakumanMultInput === null && hanInput === String(val) ? 'is-selected' : ''}`}
                      onClick={() => {
                        setYakumanMultInput(null);
                        setHanInput(String(val));
                      }}
                    >
                      {val === 13 ? '13番 (累计役满)' : `${val} 番`}
                    </button>
                  ))}
                </div>

                <div className="yakuman-row">
                  <span className="yakuman-row-label">役满牌型：</span>
                  {[1, 2, 3, 4, 5].map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      className={`preset-btn preset-yakuman ${yakumanMultInput === mult ? 'is-selected' : ''}`}
                      onClick={() => {
                        setYakumanMultInput(mult);
                        setHanInput('');
                      }}
                    >
                      {mult === 1 ? '役满' : `${mult}倍役满`}
                    </button>
                  ))}
                </div>

                <div className="custom-input-row">
                  <label htmlFor="han-custom">自定义番数（14+累计役满等）：</label>
                  <input
                    id="han-custom"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    placeholder="如 4"
                    value={hanInput}
                    onChange={(e) => {
                      setYakumanMultInput(null);
                      setHanInput(e.target.value);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveStep(3)}
                  />
                  <span className="unit-text">番</span>
                </div>
              </div>
            )}

            {activeStep === 3 && (
              <div className="step-pane">
                <div className="pane-title">
                  <h3>
                    第三步：填写最终得点（
                    {isDealer ? '亲家' : '子家'}
                    {winType === 'ron' ? '荣和' : '自摸'}
                    {effectiveContext.honba > 0 ? ` · 含 ${effectiveContext.honba} 本场` : ' · 0 本场'}）
                  </h3>
                  <p>
                    {winType === 'ron'
                      ? `请输入放铳者最终支付的总点数（${effectiveContext.honba > 0 ? `需加上本场棒 +${effectiveContext.honba * 300} 点` : '0本场无额外加分'}）。`
                      : isDealer
                        ? `亲家自摸由三家闲家均摊，请输入每人支付的点数（${effectiveContext.honba > 0 ? `需加上每人 +${effectiveContext.honba * 100} 点` : '0本场无额外加分'}）。`
                        : `子家自摸由两家闲家与一家庄家分别支付，请输入最终每人支付点数（${effectiveContext.honba > 0 ? `各加 +${effectiveContext.honba * 100} 点` : '0本场无额外加分'}）。`}
                  </p>
                </div>

                {winType === 'ron' && (
                  <div className="score-input-group">
                    <div className="score-field">
                      <label htmlFor="score-ron">放铳者支付（荣和得点）</label>
                      <div className="score-input-box">
                        <input
                          id="score-ron"
                          type="number"
                          inputMode="numeric"
                          step={100}
                          min={0}
                          placeholder="例如 8000"
                          value={ronScoreInput}
                          onChange={(e) => setRonScoreInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                        />
                        <span>点</span>
                      </div>
                    </div>
                  </div>
                )}

                {winType === 'tsumo' && isDealer && (
                  <div className="score-input-group">
                    <div className="score-field">
                      <label htmlFor="score-all">闲家每人支付（ALL）</label>
                      <div className="score-input-box">
                        <input
                          id="score-all"
                          type="number"
                          inputMode="numeric"
                          step={100}
                          min={0}
                          placeholder="例如 4000"
                          value={tsumoAllInput}
                          onChange={(e) => setTsumoAllInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                        />
                        <span>ALL</span>
                      </div>
                      {tsumoAllInput && !Number.isNaN(parseInt(tsumoAllInput, 10)) && (
                        <div className="score-preview">
                          预计总收入：{parseInt(tsumoAllInput, 10) * 3} 点
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {winType === 'tsumo' && !isDealer && (
                  <div className="score-input-group two-col">
                    <div className="score-field">
                      <label htmlFor="score-ko">闲家（子家）每人支付</label>
                      <div className="score-input-box">
                        <input
                          id="score-ko"
                          type="number"
                          inputMode="numeric"
                          step={100}
                          min={0}
                          placeholder="例如 2000"
                          value={tsumoKoInput}
                          onChange={(e) => setTsumoKoInput(e.target.value)}
                        />
                        <span>点</span>
                      </div>
                    </div>
                    <div className="score-slash">/</div>
                    <div className="score-field">
                      <label htmlFor="score-oya">庄家（亲家）支付</label>
                      <div className="score-input-box">
                        <input
                          id="score-oya"
                          type="number"
                          inputMode="numeric"
                          step={100}
                          min={0}
                          placeholder="例如 4000"
                          value={tsumoOyaInput}
                          onChange={(e) => setTsumoOyaInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                        />
                        <span>点</span>
                      </div>
                    </div>
                    {tsumoKoInput &&
                      tsumoOyaInput &&
                      !Number.isNaN(parseInt(tsumoKoInput, 10)) &&
                      !Number.isNaN(parseInt(tsumoOyaInput, 10)) && (
                        <div className="score-preview full-span">
                          预计总收入：
                          {parseInt(tsumoKoInput, 10) * 2 + parseInt(tsumoOyaInput, 10)} 点
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}

            {/* Step Footer Controls */}
            <div className="step-actions">
              <div className="step-actions-left">
                {activeStep > 1 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setActiveStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
                  >
                    <ArrowLeft size={16} />
                    上一步
                  </button>
                )}
                <button type="button" className="btn-ghost" onClick={handleReveal}>
                  <Eye size={15} />
                  直接看解析
                </button>
              </div>

              <div className="step-actions-right">
                {activeStep < 3 ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setActiveStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : 3))}
                  >
                    下一步
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button type="button" className="btn-submit" onClick={handleSubmit}>
                    <CheckCircle2 size={17} />
                    提交三步答案
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3-Step Detailed Solution & Verification */}
        {submitted && checkResult && (
          <div className="solution-panel">
            <div
              className={`solution-banner ${
                revealedOnly
                  ? 'is-info'
                  : checkResult.allCorrect
                    ? 'is-perfect'
                    : 'is-review'
              }`}
            >
              <div className="banner-left">
                {revealedOnly ? (
                  <Eye size={22} />
                ) : checkResult.allCorrect ? (
                  <CheckCircle2 size={22} />
                ) : (
                  <XCircle size={22} />
                )}
                <div>
                  <h4>
                    {revealedOnly
                      ? '三步标准解析'
                      : checkResult.allCorrect
                        ? '三步全部准确！计算精准无误'
                        : '核对完成，请查看以下三步详细解析'}
                  </h4>
                  <p>
                    最终判定：<strong>{solution.rankLabel}</strong> · {formatCorrectScore()}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => handleNextProblem()}
              >
                下一题
                <ArrowRight size={16} />
              </button>
            </div>

            <div className="solution-steps-grid">
              {/* SOLUTION STEP 1: FU */}
              <div className="sol-step-card">
                <div className="sol-step-head">
                  <div className="sol-step-title">
                    <span className="sol-badge">第一步</span>
                    <h5>符数计算</h5>
                  </div>
                  {!revealedOnly && (
                    <span className={`judge-pill ${checkResult.fuCorrect ? 'ok' : 'err'}`}>
                      {checkResult.fuCorrect ? '✓ 正确' : `✗ 你的答案：${checkResult.userFuLabel}`}
                    </span>
                  )}
                </div>

                <div className="sol-answer-highlight">
                  <span className="ans-main">
                    {solution.decomposition.shape === 'kokushi'
                      ? '役满不计符'
                      : `${solution.fu.roundedFu} 符`}
                  </span>
                  {!solution.fu.isFixed && solution.fu.rawFu > 0 && (
                    <span className="ans-sub">（原始合计 {solution.fu.rawFu} 符 → 进位）</span>
                  )}
                  {solution.fuIrrelevant && solution.decomposition.shape !== 'kokushi' && (
                    <span className="ans-note">5番及以上满贯封顶，符数不影响得点</span>
                  )}
                </div>

                <div className="sol-detail-block">
                  <div className="wait-note">
                    听牌判定（高点法）：<strong>{WAIT_LABELS[solution.decomposition.waitType]}</strong>
                  </div>
                  <ul className="fu-breakdown-list">
                    {solution.fu.items.map((item, idx) => (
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
              </div>

              {/* SOLUTION STEP 2: HAN & YAKU */}
              <div className="sol-step-card">
                <div className="sol-step-head">
                  <div className="sol-step-title">
                    <span className="sol-badge">第二步</span>
                    <h5>番数与役种明细</h5>
                  </div>
                  {!revealedOnly && (
                    <span className={`judge-pill ${checkResult.hanCorrect ? 'ok' : 'err'}`}>
                      {checkResult.hanCorrect ? '✓ 正确' : `✗ 你的答案：${checkResult.userHanLabel}`}
                    </span>
                  )}
                </div>

                <div className="sol-answer-highlight">
                  <span className="ans-main">
                    {solution.isYakuman
                      ? solution.rankLabel
                      : `${solution.totalHan} 番`}
                  </span>
                  {!solution.isYakuman && (
                    <span className="ans-sub">
                      （役种 {solution.yakuHan} 番 + 宝牌 {solution.dora.totalDora} 番 · {solution.rankLabel}）
                    </span>
                  )}
                </div>

                <div className="yaku-match-list">
                  {solution.yaku.map((y, idx) => (
                    <div key={`${y.id}-${idx}`} className={`yaku-match-row ${y.isLocal ? 'is-local' : ''}`}>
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

                  {!solution.isYakuman && (
                    <div className="dora-summary-box">
                      <div className="dora-counts">
                        <span>宝牌：{solution.dora.doraCount}</span>
                        <span>里宝牌：{solution.dora.uraDoraCount}</span>
                        <span>赤宝牌：{solution.dora.akaDoraCount}</span>
                      </div>
                      <div className="dora-mapping">
                        <span>本局实际宝牌：</span>
                        <div className="dora-mini-tiles">
                          {effectiveContext.doraIndicators.map((ind, i) => {
                            const doraId = getDoraFromIndicator(ind.id);
                            return (
                              <span key={i} className="dora-pair-chip" title={`指示牌 ${tileIdToZhName(ind.id)} → 宝牌 ${tileIdToZhName(doraId)}`}>
                                <MahjongTile tile={{ id: doraId }} size="xs" />
                              </span>
                            );
                          })}
                          {(effectiveContext.isRiichi || effectiveContext.isDoubleRiichi) &&
                            effectiveContext.uraDoraIndicators.map((ind, i) => {
                              const uraId = getDoraFromIndicator(ind.id);
                              return (
                                <span
                                  key={`u-${i}`}
                                  className="dora-pair-chip is-ura"
                                  title={`里宝指示牌 ${tileIdToZhName(ind.id)} → 里宝牌 ${tileIdToZhName(uraId)}`}
                                >
                                  <MahjongTile tile={{ id: uraId }} size="xs" />
                                </span>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  )}

                  {solution.isYakuman && (
                    <div className="yakuman-dora-note">
                      役满牌型不计普通役种，且不计表宝牌、里宝牌与赤宝牌。
                    </div>
                  )}
                </div>
              </div>

              {/* SOLUTION STEP 3: FINAL SCORE */}
              <div className="sol-step-card full-width">
                <div className="sol-step-head">
                  <div className="sol-step-title">
                    <span className="sol-badge">第三步</span>
                    <h5>最终得点计算过程</h5>
                  </div>
                  {!revealedOnly && (
                    <span className={`judge-pill ${checkResult.scoreCorrect ? 'ok' : 'err'}`}>
                      {checkResult.scoreCorrect
                        ? '✓ 正确'
                        : `✗ 你的答案：${checkResult.userScoreLabel}`}
                    </span>
                  )}
                </div>

                <div className="sol-answer-highlight">
                  <span className="ans-main score-accent">{formatCorrectScore()}</span>
                  <span className="ans-sub">
                    （基本点 {solution.payment.basePoints} · {isDealer ? '亲家' : '子家'}
                    {winType === 'ron' ? '荣和' : '自摸'} · {effectiveContext.honba}本场）
                  </span>
                </div>

                <ol className="calc-steps-list">
                  {solution.payment.steps.map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
