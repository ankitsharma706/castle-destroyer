import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Lock, Star } from 'lucide-react';
import { ASSET_MANIFEST } from '../assets/manifest';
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

export function EndingPage() {
  const navigate = useNavigate();
  const progress = useGameStore((s) => s.progress);
  const completedAll = isCampaignComplete(progress);
  const [montageIndex, setMontageIndex] = useState(0);

  useEffect(() => {
    if (!completedAll) return;
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience('princess');
    const timer = window.setInterval(() => {
      setMontageIndex((idx) => (idx + 1) % DYNASTIES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [completedAll, progress.settings]);

  if (!completedAll) {
    return (
      <div className="min-h-screen bg-[#071510] text-[#F0F3ED]">
        <TopNav />
        <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
          <Lock className="h-10 w-10 text-[#527563]" />
          <h1 className="font-cinzel mt-5 text-2xl text-[#F0F3ED]">
            The Final Chronicle Remains Sealed
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#A8C5B2]">
            The Fall of Dynasties finale unlocks only after all twelve chapters across all four
            dynasties have been completed. Currently completed: {progress.completedChapters.length}
            /12.
          </p>
          <button
            type="button"
            onClick={() => navigate('/campaign')}
            className="mt-7 rounded bg-[#23483A] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A]"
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
    <div className="relative min-h-screen overflow-hidden bg-[#071510] text-[#F0F3ED]">
      {/* Four-Dynasty Cinematic Montage Background */}
      <div className="pointer-events-none fixed inset-0">
        <img
          key={activeDynasty.id}
          src={ASSET_MANIFEST.dynasties[activeDynasty.id].backdrop}
          alt={ASSET_MANIFEST.dynasties[activeDynasty.id].alt}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-35 transition-opacity duration-1000"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071510] via-[#071510]/76 to-[#071510]/85" />
      </div>

      <main className="relative z-10 mx-auto max-w-4xl px-6 py-16 text-center">
        <Crown className="mx-auto h-10 w-10 text-[#B9A47A]" />
        <p className="font-cinzel mt-4 text-xs tracking-[0.34em] text-[#B9A47A]">
          THE FALL OF DYNASTIES
        </p>
        <h1 className="font-cinzel mt-3 text-4xl font-semibold tracking-[0.06em] text-[#F0F3ED] sm:text-5xl">
          THE FINAL KINGDOM HAS FALLEN
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#D3DED6]/85">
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
                montageIndex === idx ? 'border-[#B9A47A]' : 'border-[#23483A]'
              }`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden">
                <img
                  src={ASSET_MANIFEST.dynasties[dyn.id].backdrop}
                  alt={ASSET_MANIFEST.dynasties[dyn.id].alt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="bg-[#10251E]/95 px-2.5 py-2">
                <p className="font-cinzel text-[10px] tracking-[0.14em] text-[#B9A47A]">
                  {dyn.numeral}
                </p>
                <p className="truncate text-xs text-[#F0F3ED]">{dyn.name.replace('THE ', '')}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Complete Campaign Summary Metrics */}
        <div className="mt-8 grid grid-cols-2 gap-4 rounded-lg border border-[#23483A] bg-[#10251E]/90 p-6 text-left sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Dynasties Completed</p>
            <p className="font-manrope mt-1 text-2xl font-semibold text-[#F0F3ED] tabular-nums">
              04 / 04
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Chapters Completed</p>
            <p className="font-manrope mt-1 text-2xl font-semibold text-[#F0F3ED] tabular-nums">
              12 / 12
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Total Stars Earned</p>
            <p className="font-manrope mt-1 flex items-center gap-1.5 text-2xl font-semibold text-[#B9A47A] tabular-nums">
              <Star className="h-5 w-5 fill-[#B9A47A]" />
              <span>{totalStars} / 36</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Final Campaign Score</p>
            <p className="font-manrope mt-1 text-2xl font-semibold text-[#F0F3ED] tabular-nums">
              {finalScore.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Total Attempts</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[#D3DED6] tabular-nums">
              {progress.attemptHistory.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Projectiles Launched</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[#D3DED6] tabular-nums">
              {progress.totalProjectilesLaunched}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Campaign Completion</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[#D3DED6] tabular-nums">
              {completionPct}%
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#A8C5B2] uppercase">Achievements</p>
            <p className="font-manrope mt-1 text-lg font-medium text-[#D3DED6] tabular-nums">
              {progress.achievements.length} / {ACHIEVEMENTS.length}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/campaign')}
            className="rounded bg-[#23483A] px-7 py-3.5 text-xs font-semibold tracking-[0.18em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A]"
          >
            REPLAY CAMPAIGN
          </button>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="rounded border border-[#527563]/70 px-6 py-3.5 text-xs font-medium tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:border-[#A8C5B2]"
          >
            VIEW PLAYER PROFILE
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded border border-[#23483A] px-6 py-3.5 text-xs font-medium tracking-[0.16em] text-[#D3DED6] uppercase transition-colors hover:border-[#527563] hover:text-[#F0F3ED]"
          >
            RETURN HOME
          </button>
        </div>
      </main>
    </div>
  );
}
