import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Volume2, VolumeX, Settings, ArrowRight } from 'lucide-react';
import { ASSET_MANIFEST, getBackdropImageStyle } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { TopNav } from '../components/TopNav';
import { getTotalStars, isChapterUnlocked, useGameStore } from '../store/useGameStore';
import { useEffectiveReducedMotion } from '../utils/useReducedMotion';

const AMBIENT_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 19) % 88)}%`,
  top: `${18 + ((i * 23) % 72)}%`,
  size: 2 + (i % 3),
  duration: 11 + (i % 6) * 2.5,
  delay: (i % 7) * -1.8,
}));

export function HomePage() {
  const navigate = useNavigate();
  const progress = useGameStore((s) => s.progress);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const reducedMotion = useEffectiveReducedMotion();
  const heroImgRef = useRef<HTMLImageElement | null>(null);
  const parallaxTargetRef = useRef({ x: 0, y: 0 });
  const parallaxRafRef = useRef<number | null>(null);
  const [imgError, setImgError] = useState(false);

  const isReturningPlayer = progress.completedChapters.length > 0 || progress.attemptHistory.length > 0;
  const totalStars = getTotalStars(progress);

  useEffect(() => {
    soundEngine.syncSettings(progress.settings);
  }, [progress.settings]);

  useEffect(() => {
    if (reducedMotion && heroImgRef.current) {
      heroImgRef.current.style.transform = 'scale(1.06) translate3d(0px, 0px, 0)';
    }
    return () => {
      if (parallaxRafRef.current !== null) {
        cancelAnimationFrame(parallaxRafRef.current);
      }
    };
  }, [reducedMotion]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    parallaxTargetRef.current = { x: nx * -10, y: ny * -6 };
    if (parallaxRafRef.current !== null) return;
    parallaxRafRef.current = requestAnimationFrame(() => {
      parallaxRafRef.current = null;
      if (heroImgRef.current) {
        const { x, y } = parallaxTargetRef.current;
        heroImgRef.current.style.transform = `scale(1.06) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      }
    });
  };

  const handleEnterDynasty = () => {
    soundEngine.startAmbience('princess');
    if (!progress.seenDynastyIntros.includes('princess')) {
      navigate('/dynasty/princess/intro');
    } else {
      navigate('/campaign');
    }
  };

  const handleContinueCampaign = () => {
    const unlockedIds = progress.unlockedChapters.filter((id) => isChapterUnlocked(progress, id));
    const safeChapterId = unlockedIds.includes(progress.currentChapter)
      ? progress.currentChapter
      : (unlockedIds[unlockedIds.length - 1] ?? 1);
    soundEngine.startAmbience(progress.currentDynasty);
    navigate(`/chapter/${safeChapterId}/briefing`);
  };

  const toggleAudio = () => {
    const nextMuted = !progress.settings.muted;
    updateSettings({ muted: nextMuted });
    if (!nextMuted) {
      soundEngine.startAmbience('menu');
    }
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav transparent />

      {/* Full-screen Dynasty panoramic background with environmental parallax */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {!imgError ? (
          <img
            ref={heroImgRef}
            src={ASSET_MANIFEST.homepage.heroBackdrop}
            alt={ASSET_MANIFEST.homepage.heroAlt}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            style={{
              ...getBackdropImageStyle(ASSET_MANIFEST.homepage),
              transform: 'scale(1.06) translate3d(0px, 0px, 0)',
              transition: reducedMotion ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              opacity: ASSET_MANIFEST.homepage.uiOpacity,
            }}
            className="h-full w-full object-cover"
          />
        ) : (
          <div style={{ backgroundImage: 'var(--bg-gradient)' }} className="h-full w-full" />
        )}

        {/* Warm Parchment editorial scrims for crisp 4.5:1+ typography legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg)]/95 via-[var(--bg)]/78 to-[var(--bg)]/26" />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-transparent to-[var(--bg)]/52" />

        {/* Subtle drifting atmospheric golden motes */}
        {progress.settings.particleEffects &&
          !reducedMotion &&
          AMBIENT_PARTICLES.map((p) => (
            <span
              key={p.id}
              style={{
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size,
                animationDuration: `${p.duration}s`,
                animationDelay: `${p.delay}s`,
              }}
              className="animate-drift absolute rounded-full bg-[var(--accent-2)]/55"
            />
          ))}
      </div>

      {/* Main editorial hero composition */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-6 pt-28 pb-12 lg:px-10 focus:outline-none"
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl"
        >
          <p className="font-cinzel text-xs font-semibold tracking-[0.34em] text-[var(--accent-2-ink)] sm:text-sm">
            THE FALL OF DYNASTIES
          </p>

          <h1 className="font-manrope mt-4 text-[clamp(3.1rem,6.8vw,5.6rem)] leading-[0.94] font-light tracking-[-0.035em] text-[var(--text)]">
            castle
            <br />
            <span className="font-semibold">destroyer.</span>
          </h1>

          <div className="mt-7 space-y-1 text-lg leading-relaxed font-light text-[var(--text)] sm:text-xl">
            <p>Every kingdom has a foundation.</p>
            <p className="font-medium text-[var(--text-muted)]">Every foundation can fall.</p>
          </div>

          <p className="mt-5 max-w-lg text-sm leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
            Master the art of siege warfare, perfect your trajectory, and bring legendary
            fortresses crashing down.
          </p>

          {/* Primary & secondary CTAs */}
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleEnterDynasty}
              className="group inline-flex items-center gap-3 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-7 py-3.5 text-xs font-semibold tracking-[0.18em] text-[var(--bg)] uppercase transition-all duration-200 hover:bg-[var(--accent-hover)] whitespace-nowrap"
            >
              <span>ENTER THE DYNASTY</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            {isReturningPlayer && (
              <button
                type="button"
                onClick={handleContinueCampaign}
                className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--panel)]/95 px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)] whitespace-nowrap"
              >
                <span>CONTINUE CAMPAIGN</span>
              </button>
            )}

            <Link
              to="/how-to-play"
              className="inline-flex items-center rounded border border-[var(--panel-border)] bg-[var(--panel)]/90 px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)] whitespace-nowrap"
            >
              HOW TO PLAY
            </Link>
          </div>

          {isReturningPlayer && (
            <p className="mt-4 text-xs font-medium text-[var(--text-muted)] tabular-nums">
              Active Chronicle: Chapter {String(progress.currentChapter).padStart(2, '0')} ·{' '}
              {progress.completedChapters.length}/12 Chapters Complete · {totalStars}/36 Stars
            </p>
          )}
        </motion.div>
      </main>

      {/* Bottom Campaign Metrics Strip + Ambient Sound & Settings Controls */}
      <footer className="relative z-10 border-t border-[var(--panel-border)]/70 bg-[var(--panel)]/92">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-5 px-6 py-5 sm:flex-row sm:items-center lg:px-10">
          <div className="grid w-full grid-cols-2 gap-x-10 gap-y-3 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <div className="flex items-baseline gap-2.5">
              <span className="font-manrope text-lg font-semibold text-[var(--text)] tabular-nums">
                04
              </span>
              <span className="text-[11px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                DYNASTIES
              </span>
            </div>

            <div className="hidden h-3.5 w-px bg-[var(--panel-border)]/60 sm:block" />

            <div className="flex items-baseline gap-2.5">
              <span className="font-manrope text-lg font-semibold text-[var(--text)] tabular-nums">
                12
              </span>
              <span className="text-[11px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                CHAPTERS
              </span>
            </div>

            <div className="hidden h-3.5 w-px bg-[var(--panel-border)]/60 sm:block" />

            <div className="flex items-baseline gap-2.5">
              <span className="font-manrope text-lg font-semibold text-[var(--text)] tabular-nums">
                36
              </span>
              <span className="text-[11px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                STARS
              </span>
            </div>

            <div className="hidden h-3.5 w-px bg-[var(--panel-border)]/60 sm:block" />

            <div className="flex items-baseline gap-2.5">
              <span className="text-[11px] font-semibold tracking-[0.18em] text-[var(--accent-2-ink)] uppercase">
                REAL-TIME DESTRUCTION
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleAudio}
              aria-pressed={!progress.settings.muted}
              aria-label={progress.settings.muted ? 'Unmute Game Audio' : 'Mute Game Audio'}
              className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
            >
              {progress.settings.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent-2)]" />
              )}
              <span>{progress.settings.muted ? 'Sound Off' : 'Sound On'}</span>
            </button>

            <Link
              to="/settings"
              aria-label="Settings"
              className="inline-flex items-center gap-1.5 rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--accent-2-ink)]" />
              <span>Settings</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
