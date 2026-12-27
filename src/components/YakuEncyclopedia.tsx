import React, { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { YAKU_ENCYCLOPEDIA, YakuCategory } from '../mahjong/yakuData';
import { parseTiles } from '../mahjong/tiles';
import { Meld } from '../mahjong/types';
import { HandDisplay } from './HandDisplay';

interface YakuEncyclopediaProps {
  includeLocalYaku: boolean;
}

const CATEGORIES: Array<{ id: YakuCategory | 'all'; label: string }> = [
  { id: 'all', label: '全部役种' },
  { id: '1han', label: '1 番' },
  { id: '2han', label: '2 番' },
  { id: '3han', label: '3 番' },
  { id: '6han', label: '6 番' },
  { id: 'yakuman', label: '役满 / 双倍役满' },
  { id: 'local', label: '古役（地方役）' },
];

export const YakuEncyclopedia: React.FC<YakuEncyclopediaProps> = ({ includeLocalYaku }) => {
  const [category, setCategory] = useState<YakuCategory | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return YAKU_ENCYCLOPEDIA.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.jpName.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.conditions.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="guide-container">
      <div className="guide-header-card">
        <div>
          <h2>立直麻将详细役种图鉴</h2>
          <p>
            涵盖标准日本立直麻将（雀魂/天凤标准）全部常见役种、役满/双倍役满，以及 15 种经典古役。每个役种均配有标准日麻牌面例牌。
          </p>
        </div>
        <div className={`local-status-pill ${includeLocalYaku ? 'is-on' : ''}`}>
          <Sparkles size={15} />
          训练中古役开关：{includeLocalYaku ? '已开启' : '未开启'}
        </div>
      </div>

      <div className="encyclopedia-toolbar">
        <div className="cat-tabs">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`cat-tab ${category === c.id ? 'is-active' : ''} ${c.id === 'local' ? 'is-local-tab' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="搜索役种名称、日文或关键词..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="yaku-cards-grid">
        {filtered.map((entry) => {
          const closed = parseTiles(entry.exampleClosed);
          const win = entry.exampleWin ? parseTiles(entry.exampleWin)[0] : undefined;
          const melds: Meld[] = (entry.exampleMelds ?? []).map((m) => ({
            type: m.type,
            tiles: parseTiles(m.tiles),
            calledIndex: 0,
            fromPlayer: m.type === 'ankan' ? 'self' : 'kamicha',
          }));

          return (
            <article key={entry.id} className={`yaku-doc-card ${entry.isLocal ? 'is-local-card' : ''}`}>
              <div className="yaku-doc-top">
                <div>
                  <h3>{entry.name}</h3>
                  <div className="yaku-doc-jp">
                    <span>{entry.jpName}</span>
                    <span className="reading">{entry.reading}</span>
                  </div>
                </div>
                <div className="yaku-doc-badges">
                  <span className={`han-pill cat-${entry.category}`}>{entry.hanLabel}</span>
                  {entry.menzenOnly && <span className="rule-pill menzen">门清限定</span>}
                  {entry.kuisagari && <span className="rule-pill kui">副露减1番</span>}
                  {entry.isLocal && <span className="rule-pill local">古役</span>}
                </div>
              </div>

              <div className="yaku-example-strip">
                <HandDisplay
                  closedTiles={closed}
                  winTile={win}
                  melds={melds}
                  size="xs"
                  showWinBadge={false}
                />
              </div>

              <p className="yaku-summary">{entry.summary}</p>
              <div className="yaku-cond">
                <strong>成立条件：</strong>
                {entry.conditions}
              </div>
              {entry.tips && (
                <div className="yaku-tips">
                  <strong>实战要点：</strong>
                  {entry.tips}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="empty-state">没有找到匹配的役种，请尝试更换搜索词或分类。</div>
      )}
    </div>
  );
};
