import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Lock, Star } from 'lucide-react';
import { ASSET_MANIFEST, getBackdropImageStyle } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { TopNav } from '../components/TopNav';
import { ACHIEVEMENTS, DYNASTIES } from '../data/campaign';
import {
  getCampaignCompletionPercent,
  getTotalBestScore,
  getTotalStars,
  isCampaignComplete,
  useGameStore,
} from '../store/useGameStore';
import { useEffectiveReducedMotion } from '../utils/useReducedMotion';

export function EndingPage() {
  const navigate = useNavigate();
  const progress = useGameStore((s) => s.progress);
  const completedAll = isCampaignComplete(progress);
  const reducedMotion = useEffectiveReducedMotion();
  const [montageIndex, setMontageIndex] = useState(0);

  useEffect(() => {
    if (!completedAll) return;
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience('princess');
    if (reducedMotion) return;
    const timer = window.setInterval(() => {
      setMontageIndex((idx) => (idx + 1) % DYNASTIES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [completedAll, progress.settings, reducedMotion]);

  if (!completedAll) {
    return (
      <div
        style={{ backgroundImage: 'var(--bg-gradient)' }}
        className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
      >
        <TopNav />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center focus:outline-none"
        >
          <Lock className="h-10 w-10 text-[var(--accent-2)]" />
          <h1 className="font-cinzel mt-5 text-2xl text-[var(--text)]">
            The Final Chronicle Remains Sealed
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
            The Fall of Dynasties finale unlocks only after all twelve chapters across all four
            dynasties have been completed. Currently completed: {progress.completedChapters.length}
            /12.
          </p>
          <button
            type="button"
            onClick={() => navigate('/campaign')}
            className="mt-7 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
          >
            Return to Campaign Map
          </button>
        </main>
      </div>
    );
  }

  const totalStars = getTotalStars(progress);
  const finalScore = getTotalBestScore(progress);
  const completionPct = getCampaignCompletionPercent(progress);
  const activeDynasty = DYNASTIES[montageIndex];

  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="relative min-h-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]"
    >
      {/* Four-Dynasty Cinematic Montage Background */}
      <div className="pointer-events-none fixed inset-0">
        <img
          key={activeDynasty.id}
          src={ASSET_MANIFEST.dynasties[activeDynasty.id].backdrop}
          alt={ASSET_MANIFEST.dynasties[activeDynasty.id].alt}
          referrerPolicy="no-referrer"
          style={{
            ...getBackdropImageStyle(ASSET_MANIFEST.dynasties[activeDynasty.id]),
            opacity: ASSET_MANIFEST.dynasties[activeDynasty.id].uiOpacity ?? 0.3,
          }}
          className="h-full w-full object-cover transition-opacity duration-1000"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/82 to-[var(--bg)]/90" />
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto max-w-4xl px-6 py-16 text-center focus:outline-none"
      >
        <Crown className="mx-auto h-10 w-10 text-[var(--accent-2)]" />
        <p className="font-cinzel mt-4 text-xs font-semibold tracking-[0.34em] text-[var(--accent-2-ink)]">
          THE FALL OF DYNASTIES
        </p>
        <h1 className="font-cinzel mt-3 text-4xl font-semibold tracking-[0.06em] text-[var(--text)] sm:text-5xl">
          THE FINAL KINGDOM HAS FALLEN
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
          From the royal gardens of Eternal Bloom to the storm-swept cliffs of the Shadow Coast,
          every fortress has yielded to precision, gravity, and siegecraft.
        </p>

        {/* Four-Dynasty Visual Strip */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DYNASTIES.map((dyn, idx) => (
            <button
              key={dyn.id}
              type="button"
              onClick={() => setMontageIndex(idx)}
              className={`group overflow-hidden rounded border text-left transition-colors ${
                montageIndex === idx
                  ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                  : 'border-[var(--panel-border)]'
              }`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--panel)]">
                <img
                  src={ASSET_MANIFEST.dynasties[dyn.id].backdrop}
                  alt={ASSET_MANIFEST.dynasties[dyn.id].alt}
                  referrerPolicy="no-referrer"
                  style={getBackdropImageStyle(ASSET_MANIFEST.dynasties[dyn.id])}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="bg-[var(--panel)]/95 px-2.5 py-2">
                <p className="font-cinzel text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-2-ink)]">
                  {dyn.numeral}
                </p>
                <p className="truncate text-xs font-medium text-[var(--text)]">
                  {dyn.name.replace('THE ', '')}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Complete Campaign Summary Metrics */}
        <div className="mt-8 grid grid-cols-2 gap-4 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/92 p-6 text-left shadow-sm sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Dynasties Completed</p>
            <p className="font-manrope mt-1 text-2xl font-semibold text-[var(--text)] tabular-nums">
              04 / 04
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Chapters Completed</p>
            <p className="font-manrope mt-1 text-2xl font-semibold text-[var(--text)] tabular-nums">
              12 / 12
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Total Stars Earned</p>
            <p className="font-manrope mt-1 flex items-center gap-1.5 text-2xl font-semibold text-[var(--text)] tabular-nums">
              <Star className="h-5 w-5 fill-[var(--accent-2)] text-[var(--accent-2)]" />
              <span>{totalStars} / 36</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Final Campaign Score</p>
            <p className="font-manrope mt-1 text-2xl font-semibold text-[var(--text)] tabular-nums">
              {finalScore.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Total Attempts</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[var(--text)] tabular-nums">
              {progress.attemptHistory.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Projectiles Launched</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[var(--text)] tabular-nums">
              {progress.totalProjectilesLaunched}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Campaign Completion</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[var(--text)] tabular-nums">
              {completionPct}%
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase">Achievements</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[var(--text)] tabular-nums">
              {progress.achievements.length} / {ACHIEVEMENTS.length}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/campaign')}
            className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-7 py-3.5 text-xs font-semibold tracking-[0.18em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
          >
            REPLAY CAMPAIGN
          </button>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="rounded border border-[var(--panel-border)] bg-[var(--panel)] px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
          >
            VIEW PLAYER PROFILE
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded border border-[var(--panel-border)] bg-[var(--panel)] px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
          >
            RETURN HOME
          </button>
        </div>
      </main>
    </div>
  );
}
