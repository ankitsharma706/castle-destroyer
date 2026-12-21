import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, Pause, Play, SkipForward } from 'lucide-react';
import { ASSET_MANIFEST, getBackdropImageStyle } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { DYNASTIES, getDynastyById } from '../data/campaign';
import { isChapterUnlocked, isDynastyUnlocked, useGameStore } from '../store/useGameStore';
import { useEffectiveReducedMotion } from '../utils/useReducedMotion';

/**
 * Full-screen cinematic 6-stage Dynasty Introduction sequence:
 * 1. Fade from black -> 2. Reveal dynasty environment -> 3. Dynasty title ->
 * 4. Narrative -> 5. Chapter range -> 6. Enter Dynasty button (with Skip option).
 */
export function DynastyIntroPage() {
  const { dynastyId } = useParams<{ dynastyId: string }>();
  const navigate = useNavigate();
  const isKnownDynasty = Boolean(dynastyId && DYNASTIES.some((d) => d.id === dynastyId));
  const dynasty = getDynastyById(dynastyId);
  const progress = useGameStore((s) => s.progress);
  const markDynastyIntroSeen = useGameStore((s) => s.markDynastyIntroSeen);
  const reducedMotion = useEffectiveReducedMotion();

  const [stage, setStage] = useState(0);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [galleryInteracting, setGalleryInteracting] = useState(false);
  const gallery = ASSET_MANIFEST.dynasties[dynasty.id].gallery;
  const dynastyUnlocked = isKnownDynasty && isDynastyUnlocked(progress, dynasty.id);

  useEffect(() => {
    setGalleryIndex(0);
  }, [dynasty.id]);

  useEffect(() => {
    if (
      !dynastyUnlocked ||
      reducedMotion ||
      galleryPaused ||
      galleryInteracting ||
      gallery.length <= 1
    ) {
      return;
    }
    const cycle = window.setInterval(() => {
      setGalleryIndex((idx) => (idx + 1) % gallery.length);
    }, 3600);
    return () => window.clearInterval(cycle);
  }, [dynastyUnlocked, gallery.length, reducedMotion, galleryPaused, galleryInteracting]);

  useEffect(() => {
    if (!dynastyUnlocked) return;
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience(dynasty.audioProfile);

    if (reducedMotion) {
      setStage(5);
      return;
    }

    const timers = [
      window.setTimeout(() => setStage(1), 450),
      window.setTimeout(() => setStage(2), 1450),
      window.setTimeout(() => setStage(3), 2450),
      window.setTimeout(() => setStage(4), 3550),
      window.setTimeout(() => setStage(5), 4450),
    ];

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [dynasty.audioProfile, dynastyUnlocked, progress.settings, reducedMotion]);

  if (!isKnownDynasty || !dynastyUnlocked) {
    return <Navigate to="/campaign" replace />;
  }

  const handleEnter = () => {
    markDynastyIntroSeen(dynasty.id);
    const firstChapterId = dynasty.chapterIds[0];
    if (isChapterUnlocked(progress, firstChapterId)) {
      navigate(`/chapter/${firstChapterId}/briefing`);
    } else {
      navigate('/campaign');
    }
  };

  const handleSkip = () => {
    markDynastyIntroSeen(dynasty.id);
    navigate('/campaign');
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[var(--bg)] text-[var(--text)] focus:outline-none"
    >
      {/* Stage 1->2: Reveal dynasty environment with slow Ken Burns drift & gallery cycle */}
      <motion.div
        initial={{ opacity: 0, scale: 1.09 }}
        animate={{ opacity: stage >= 1 ? 1 : 0, scale: stage >= 1 ? 1.0 : 1.09 }}
        transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-0"
      >
        {gallery.map((item, idx) => (
          <img
            key={item.src}
            src={item.src}
            alt={item.alt}
            referrerPolicy="no-referrer"
            style={getBackdropImageStyle(item)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              idx === galleryIndex ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)]/95 via-[var(--bg)]/78 to-[var(--bg)]/88" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(248,240,220,0.45)_0%,rgba(243,233,210,0.72)_100%)]" />
      </motion.div>

      {/* Top-right Skip button */}
      <button
        type="button"
        onClick={handleSkip}
        className="fixed top-6 right-6 z-30 inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--panel)]/92 px-4 py-2 text-xs font-semibold tracking-[0.16em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
      >
        <span>Skip</span>
        <SkipForward className="h-3.5 w-3.5" />
      </button>

      {/* Bottom Dynasty · Castle Backdrop Label & Selector */}
      {gallery.length > 0 && (
        <div
          onMouseEnter={() => setGalleryInteracting(true)}
          onMouseLeave={() => setGalleryInteracting(false)}
          onFocusCapture={() => setGalleryInteracting(true)}
          onBlurCapture={() => setGalleryInteracting(false)}
          className="fixed bottom-6 left-6 z-30 flex items-center gap-3 rounded border border-[var(--panel-border)] bg-[var(--panel)]/95 px-3.5 py-2 text-xs shadow-sm"
        >
          <div>
            <p className="font-cinzel text-[10px] font-semibold tracking-[0.18em] text-[var(--accent-2-ink)]">
              {gallery[galleryIndex]?.dynastyName}
            </p>
            <p className="text-[11px] font-medium text-[var(--text)]">
              {gallery[galleryIndex]?.castleName}
            </p>
          </div>
          {gallery.length > 1 && (
            <div className="flex items-center gap-1.5 pl-2">
              <button
                type="button"
                onClick={() => setGalleryPaused((p) => !p)}
                aria-pressed={galleryPaused}
                aria-label={galleryPaused ? 'Play backdrop carousel' : 'Pause backdrop carousel'}
                title={galleryPaused ? 'Resume slideshow' : 'Pause slideshow'}
                className="mr-1 rounded border border-[var(--panel-border)] bg-[var(--bg)] p-1 text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
              >
                {galleryPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
              {gallery.map((item, idx) => (
                <button
                  key={item.src}
                  type="button"
                  aria-current={idx === galleryIndex ? 'true' : undefined}
                  aria-label={`View ${item.castleName}`}
                  onClick={() => setGalleryIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === galleryIndex
                      ? 'w-5 bg-[var(--accent)]'
                      : 'w-2 bg-[var(--panel-border)]/55 hover:bg-[var(--accent)]'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Centered Cinematic Typography Reveal */}
      <div className="relative z-20 mx-auto max-w-3xl px-6 text-center">
        <AnimatePresence>
          {stage >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="text-xs font-semibold tracking-[0.38em] text-[var(--text-muted)] uppercase">
                YOU ARE ENTERING
              </p>
              <h1 className="font-cinzel mt-4 text-4xl font-semibold tracking-[0.08em] text-[var(--text)] sm:text-6xl">
                {dynasty.name}
              </h1>
              <p className="font-cinzel mt-3 text-lg font-medium tracking-[0.14em] text-[var(--accent)] sm:text-xl">
                {dynasty.epithet}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {stage >= 3 && (
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.95 }}
            className="mx-auto mt-7 max-w-xl text-sm leading-relaxed font-medium text-[var(--text)] sm:text-base"
          >
            {dynasty.narrative}
          </motion.p>
        )}

        {stage >= 4 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            className="mt-8 flex items-center justify-center gap-4 text-xs font-semibold tracking-[0.28em] text-[var(--accent-2-ink)] uppercase"
          >
            <span className="h-px w-10 bg-[var(--panel-border)]" />
            <span>{dynasty.chapterRangeLabel}</span>
            <span className="h-px w-10 bg-[var(--panel-border)]" />
          </motion.div>
        )}

        {stage >= 5 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75 }}
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <button
              type="button"
              onClick={handleEnter}
              className="group inline-flex items-center gap-3 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-8 py-3.5 text-xs font-semibold tracking-[0.2em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>ENTER DYNASTY</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </motion.div>
        )}
      </div>
    </main>
  );
}
