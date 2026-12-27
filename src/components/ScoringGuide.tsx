import React, { useState } from 'react';
import { buildPayment } from '../mahjong/scorer';

const TABLE_FUS = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110];
const TABLE_HANS = [1, 2, 3, 4];

function computeCellText(fu: number, han: number, isDealer: boolean): { ron: string; tsumo: string; isMangan: boolean } {
  // Invalid combinations in standard Riichi
  if (fu === 20 && han === 1) return { ron: '—', tsumo: '—', isMangan: false };
  if (fu === 25 && han === 1) return { ron: '—', tsumo: '—', isMangan: false };

  const rawBase = fu * Math.pow(2, han + 2);
  const isMangan = rawBase >= 2000;
  const basePoints = isMangan ? 2000 : rawBase;

  const ronPay = buildPayment(isDealer, 'ron', basePoints, 0, '');
  const tsumoPay = buildPayment(isDealer, 'tsumo', basePoints, 0, '');

  // 20 Fu can ONLY happen on Pinfu Tsumo (never Ron!)
  const ronStr = fu === 20 ? '—' : String(ronPay.ronBase);
  // 25 Fu 2 Han can ONLY happen on Chiitoitsu Ron (Tsumo adds Menzen Tsumo -> >= 3 Han!)
  const tsumoStr =
    fu === 25 && han === 2
      ? '—'
      : isDealer
        ? `${tsumoPay.tsumoAllBase} ALL`
        : `${tsumoPay.tsumoKoBase}/${tsumoPay.tsumoOyaBase}`;

  return { ron: ronStr, tsumo: tsumoStr, isMangan };
}

export const ScoringGuide: React.FC = () => {
  const [tableRole, setTableRole] = useState<'ko' | 'oya'>('ko');
  const isDealer = tableRole === 'oya';

  return (
    <div className="guide-container">
      <div className="guide-header-card">
        <div>
          <h2>符数、番数与点数计算帮助文档</h2>
          <p>
            本工具遵循主流日本立直麻将规则（雀魂 / 天凤标准：食断有、后付有、无切上满贯、连风雀头 4 符、支持双倍及复合多倍役满）。
          </p>
        </div>
      </div>

      {/* Section 1: Fu Calculation */}
      <section className="doc-section">
        <div className="doc-section-title">
          <span className="sec-num">01</span>
          <h3>第一步：符数（Fu）计算方法</h3>
        </div>

        <div className="highlight-callouts">
          <div className="callout-box">
            <strong>平和自摸 = 固定 20 符</strong>
            <span>不加自摸 2 符，唯一能出现 20 符的情况。</span>
          </div>
          <div className="callout-box">
            <strong>七对子 = 固定 25 符</strong>
            <span>不进位到 30 符，不加雀头、听牌与自摸符。</span>
          </div>
          <div className="callout-box">
            <strong>副露平和形荣和 = 固定 30 符</strong>
            <span>食平和形（副露 0 加符荣和）按规则直接补正为 30 符。</span>
          </div>
        </div>

        <p className="doc-lead">
          除上述特殊情况外，普通牌型均按 <strong>底符 20 符 + 和牌方式符 + 面子符 + 雀头符 + 听牌形符</strong> 累加，最后<strong>个位向上进位到十位</strong>（例如 32 符 → 40 符，40 符保持 40 符）。
        </p>

        <div className="doc-tables-two">
          <div className="doc-table-wrap">
            <h4>面子加符速查表</h4>
            <table className="doc-table">
              <thead>
                <tr>
                  <th>面子类型</th>
                  <th>中张牌 (2~8)</th>
                  <th>幺九 / 字牌 (1,9,字)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>顺子（吃 / 暗顺）</td>
                  <td>0 符</td>
                  <td>0 符</td>
                </tr>
                <tr>
                  <td>明刻（碰 / 荣和成刻）</td>
                  <td>+2 符</td>
                  <td>+4 符</td>
                </tr>
                <tr>
                  <td>暗刻（手牌自带 / 自摸成刻）</td>
                  <td>+4 符</td>
                  <td>+8 符</td>
                </tr>
                <tr>
                  <td>明杠（大明杠 / 加杠）</td>
                  <td>+8 符</td>
                  <td>+16 符</td>
                </tr>
                <tr>
                  <td>暗杠（不破门清）</td>
                  <td>+16 符</td>
                  <td>+32 符</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="doc-table-wrap">
            <h4>和牌方式、雀头与听牌加符</h4>
            <table className="doc-table">
              <thead>
                <tr>
                  <th>项目</th>
                  <th>条件说明</th>
                  <th>加符</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>副底（底符）</td>
                  <td>所有标准牌型基础符</td>
                  <td>+20 符</td>
                </tr>
                <tr>
                  <td>门前清荣和</td>
                  <td>门清状态下荣和（暗杠不破门清）</td>
                  <td>+10 符</td>
                </tr>
                <tr>
                  <td>自摸符</td>
                  <td>非平和牌型自摸和牌</td>
                  <td>+2 符</td>
                </tr>
                <tr>
                  <td>役牌雀头</td>
                  <td>白 / 发 / 中 / 场风 / 自风作雀头</td>
                  <td>+2 符</td>
                </tr>
                <tr>
                  <td>连风雀头</td>
                  <td>同时为场风与自风（如东场东家东雀头）</td>
                  <td>+4 符</td>
                </tr>
                <tr>
                  <td>单骑 / 嵌张 / 边张听</td>
                  <td>听雀头、听顺子中张、12等3或89等7</td>
                  <td>+2 符</td>
                </tr>
                <tr>
                  <td>两面 / 双碰听</td>
                  <td>如 45 等 36 或双对碰听</td>
                  <td>0 符</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="doc-tip-banner">
          <strong>容易出错的 3 个细节：</strong>
          <ul>
            <li><strong>双碰荣和算明刻：</strong>手中已有对子，荣和第三张凑成刻子时，该刻子视为<strong>明刻</strong>（加 2/4 符，且不计入三暗刻/四暗刻）。</li>
            <li><strong>高点法原则：</strong>若同一副手牌存在多种拆法（例如既可算平和两面听，又可算单骑+2符；或既可算七对子又可算二杯口），必须选择<strong>最终得点最高</strong>的拆法。</li>
            <li><strong>暗杠不破门清：</strong>开暗杠后依然保留门清状态，可立直、可计门清荣和 +10 符，也不触发副露减番。</li>
          </ul>
        </div>
      </section>

      {/* Section 2: Han, Dora & Formula */}
      <section className="doc-section">
        <div className="doc-section-title">
          <span className="sec-num">02</span>
          <h3>第二步 &amp; 第三步：番数、基本点与本场结算</h3>
        </div>

        <div className="formula-card">
          <div className="formula-main">
            <span className="f-label">基本点公式</span>
            <code>基本点 B = 符数 × 2^(番数 + 2)</code>
          </div>
          <div className="formula-grid">
            <div className="f-item">
              <strong>子家（闲家）荣和</strong>
              <span>B × 4（百位进位）+ 300 × 本场</span>
            </div>
            <div className="f-item">
              <strong>子家（闲家）自摸</strong>
              <span>闲家 B × 1 / 庄家 B × 2（各进位）+ 每人 100 × 本场</span>
            </div>
            <div className="f-item">
              <strong>亲家（庄家）荣和</strong>
              <span>B × 6（百位进位）+ 300 × 本场</span>
            </div>
            <div className="f-item">
              <strong>亲家（庄家）自摸</strong>
              <span>三家各付 B × 2（百位进位）+ 每人 100 × 本场</span>
            </div>
          </div>
        </div>

        <div className="doc-table-wrap">
          <h4>满贯及以上固定基本点与速查表（0 本场）</h4>
          <table className="doc-table">
            <thead>
              <tr>
                <th>称呼</th>
                <th>条件</th>
                <th>基本点</th>
                <th>子家荣和 / 自摸</th>
                <th>亲家荣和 / 自摸</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>满贯</strong></td>
                <td>5番，或 4番40符+，或 3番70符+</td>
                <td>2000</td>
                <td>8000 / 2000-4000</td>
                <td>12000 / 4000 ALL</td>
              </tr>
              <tr>
                <td><strong>跳满</strong></td>
                <td>6 ~ 7 番</td>
                <td>3000</td>
                <td>12000 / 3000-6000</td>
                <td>18000 / 6000 ALL</td>
              </tr>
              <tr>
                <td><strong>倍满</strong></td>
                <td>8 ~ 10 番</td>
                <td>4000</td>
                <td>16000 / 4000-8000</td>
                <td>24000 / 8000 ALL</td>
              </tr>
              <tr>
                <td><strong>三倍满</strong></td>
                <td>11 ~ 12 番</td>
                <td>6000</td>
                <td>24000 / 6000-12000</td>
                <td>36000 / 12000 ALL</td>
              </tr>
              <tr>
                <td><strong>累计役满 / 役满</strong></td>
                <td>13 番以上，或 1 倍役满</td>
                <td>8000</td>
                <td>32000 / 8000-16000</td>
                <td>48000 / 16000 ALL</td>
              </tr>
              <tr>
                <td><strong>双倍役满</strong></td>
                <td>2 倍役满（大四喜、国士十三面等）</td>
                <td>16000</td>
                <td>64000 / 16000-32000</td>
                <td>96000 / 32000 ALL</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="doc-tip-banner">
          <strong>宝牌（Dora）规则提醒：</strong>
          <ul>
            <li>宝牌是<strong>指示牌的下一张牌</strong>：数牌 1→2→…→9→1，风牌 东→南→西→北→东，三元牌 白→发→中→白。</li>
            <li>每开一组杠增加 1 张宝牌指示牌（最多 5 张）；只有<strong>立直 / 两立直</strong>和牌才能计入里宝牌。</li>
            <li>赤5万、赤5筒、赤5索每张计 1 番赤宝牌，可与表/里宝牌叠加。<strong>宝牌不可作为起和役，役满时不计宝牌。</strong></li>
          </ul>
        </div>
      </section>

      {/* Section 3: Full Score Table */}
      <section className="doc-section">
        <div className="doc-section-title score-table-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="sec-num">03</span>
            <h3>1~4 番完整点数速查表（0 本场）</h3>
          </div>
          <div className="role-switcher">
            <button
              type="button"
              className={tableRole === 'ko' ? 'is-active' : ''}
              onClick={() => setTableRole('ko')}
            >
              子家（闲家）表
            </button>
            <button
              type="button"
              className={tableRole === 'oya' ? 'is-active' : ''}
              onClick={() => setTableRole('oya')}
            >
              亲家（庄家）表
            </button>
          </div>
        </div>

        <p className="doc-lead">
          每格上方为<strong>荣和</strong>点数，下方括号内为<strong>自摸</strong>支付明细（{isDealer ? '三家每人支付' : '闲家/庄家支付'}）。注意：4番30符（7700 / 11600）与 3番60符在本工具标准规则中不采用切上满贯。
        </p>

        <div className="doc-table-wrap">
          <table className="doc-table score-matrix">
            <thead>
              <tr>
                <th>符 \ 番</th>
                {TABLE_HANS.map((h) => (
                  <th key={h}>{h} 番</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TABLE_FUS.map((fu) => (
                <tr key={fu}>
                  <th>{fu} 符</th>
                  {TABLE_HANS.map((han) => {
                    const cell = computeCellText(fu, han, isDealer);
                    return (
                      <td key={han} className={cell.isMangan ? 'cell-mangan' : ''}>
                        {cell.isMangan ? (
                          <div className="cell-mangan-text">
                            <strong>满贯</strong>
                            <small>
                              {isDealer ? '12000 (4000 ALL)' : '8000 (2000/4000)'}
                            </small>
                          </div>
                        ) : (
                          <div className="cell-normal-text">
                            <strong>{cell.ron}</strong>
                            <small>({cell.tsumo})</small>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
