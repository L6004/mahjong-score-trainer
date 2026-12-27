import React, { useEffect, useState } from 'react';
import { BookOpen, Calculator, Download, ScanSearch, ScrollText } from 'lucide-react';
import { PracticeArena } from './components/PracticeArena';
import { HandChecker } from './components/HandChecker';
import { YakuEncyclopedia } from './components/YakuEncyclopedia';
import { ScoringGuide } from './components/ScoringGuide';
import { MahjongTile } from './components/MahjongTile';

type NavTab = 'practice' | 'checker' | 'yaku' | 'guide';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('practice');
  const [includeLocalYaku, setIncludeLocalYaku] = useState<boolean>(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand-block" onClick={() => handleTabChange('practice')} role="button" tabIndex={0}>
            <div className="brand-tile-icon">
              <MahjongTile tile={{ id: 33 }} size="xs" />
            </div>
            <div className="brand-titles">
              <h1>立直麻将点数道场</h1>
              <span>Riichi Mahjong Score Trainer</span>
            </div>
          </div>

          <div className="top-nav-right">
            <nav className="nav-tabs desktop-nav" aria-label="主导航">
              <button
                type="button"
                className={`nav-tab ${activeTab === 'practice' ? 'is-active' : ''}`}
                onClick={() => handleTabChange('practice')}
              >
                <Calculator size={17} />
                <span>点数训练</span>
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'checker' ? 'is-active' : ''}`}
                onClick={() => handleTabChange('checker')}
              >
                <ScanSearch size={17} />
                <span>现场算点</span>
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'yaku' ? 'is-active' : ''}`}
                onClick={() => handleTabChange('yaku')}
              >
                <ScrollText size={17} />
                <span>役种图鉴</span>
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'guide' ? 'is-active' : ''}`}
                onClick={() => handleTabChange('guide')}
              >
                <BookOpen size={17} />
                <span>符番与点数表</span>
              </button>
            </nav>

            {installPrompt && (
              <button
                type="button"
                className="btn-pwa-install"
                onClick={handleInstallClick}
                title="安装到主屏幕，支持离线刷题"
              >
                <Download size={15} />
                <span>安装应用</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'practice' && (
          <PracticeArena
            includeLocalYaku={includeLocalYaku}
            onToggleLocalYaku={setIncludeLocalYaku}
          />
        )}
        {activeTab === 'checker' && (
          <HandChecker
            includeLocalYaku={includeLocalYaku}
            onToggleLocalYaku={setIncludeLocalYaku}
          />
        )}
        {activeTab === 'yaku' && <YakuEncyclopedia includeLocalYaku={includeLocalYaku} />}
        {activeTab === 'guide' && <ScoringGuide />}
      </main>

      <footer className="app-footer">
        <span>日本立直麻将标准规则（食断有 · 无切上满贯 · 连风雀头4符 · 支持双倍/复合役满与可选古役）</span>
      </footer>

      {/* Mobile Native-Style Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="移动端底部导航">
        <button
          type="button"
          className={`mobile-tab ${activeTab === 'practice' ? 'is-active' : ''}`}
          onClick={() => handleTabChange('practice')}
        >
          <Calculator size={19} />
          <span>点数训练</span>
        </button>
        <button
          type="button"
          className={`mobile-tab ${activeTab === 'checker' ? 'is-active' : ''}`}
          onClick={() => handleTabChange('checker')}
        >
          <ScanSearch size={19} />
          <span>现场算点</span>
        </button>
        <button
          type="button"
          className={`mobile-tab ${activeTab === 'yaku' ? 'is-active' : ''}`}
          onClick={() => handleTabChange('yaku')}
        >
          <ScrollText size={19} />
          <span>役种图鉴</span>
        </button>
        <button
          type="button"
          className={`mobile-tab ${activeTab === 'guide' ? 'is-active' : ''}`}
          onClick={() => handleTabChange('guide')}
        >
          <BookOpen size={19} />
          <span>规则点数</span>
        </button>
      </nav>
    </div>
  );
};

export default App;
