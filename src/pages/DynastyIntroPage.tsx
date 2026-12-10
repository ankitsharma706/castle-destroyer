import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, SkipForward } from 'lucide-react';
import { ASSET_MANIFEST } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { getDynastyById } from '../data/campaign';
import { useGameStore } from '../store/useGameStore';

/**
 * Full-screen cinematic 6-stage Dynasty Introduction sequence:
 * 1. Fade from black -> 2. Reveal dynasty environment -> 3. Dynasty title ->
 * 4. Narrative -> 5. Chapter range -> 6. Enter Dynasty button (with Skip option).
 */
export function DynastyIntroPage() {
  const { dynastyId } = useParams<{ dynastyId: string }>();
  const navigate = useNavigate();
  const dynasty = getDynastyById(dynastyId);
  const progress = useGameStore((s) => s.progress);
  const markDynastyIntroSeen = useGameStore((s) => s.markDynastyIntroSeen);

  const [stage, setStage] = useState(0);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const gallery = ASSET_MANIFEST.dynasties[dynasty.id].gallery;

  useEffect(() => {
    setGalleryIndex(0);
  }, [dynasty.id]);

  useEffect(() => {
    if (progress.settings.reducedMotion || gallery.length <= 1) return;
    const cycle = window.setInterval(() => {
      setGalleryIndex((idx) => (idx + 1) % gallery.length);
    }, 3600);
    return () => window.clearInterval(cycle);
  }, [gallery.length, progress.settings.reducedMotion]);

  useEffect(() => {
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience(dynasty.audioProfile);

    if (progress.settings.reducedMotion) {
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
  }, [dynasty.audioProfile, progress.settings]);

  const handleEnter = () => {
    markDynastyIntroSeen(dynasty.id);
    const firstChapterId = dynasty.chapterIds[0];
    if (progress.unlockedChapters.includes(firstChapterId)) {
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
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#040B08] text-[#F0F3ED]">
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
            style={{
              objectPosition: `50% ${Math.round((item.cropY ?? 0.5) * 100)}%`,
            }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              idx === galleryIndex ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-[#071510]/94 via-[#071510]/58 to-[#071510]/72" />
      </motion.div>

      {/* Top-right Skip button */}
      <button
        type="button"
        onClick={handleSkip}
        className="fixed top-6 right-6 z-30 inline-flex items-center gap-2 rounded border border-[#527563]/60 bg-[#071510]/75 px-4 py-2 text-xs tracking-[0.16em] text-[#D3DED6] uppercase transition-colors hover:border-[#A8C5B2] hover:text-[#F0F3ED]"
      >
        <span>Skip</span>
        <SkipForward className="h-3.5 w-3.5" />
      </button>

      {/* Bottom Dynasty · Castle Backdrop Label & Selector */}
      {gallery.length > 0 && (
        <div className="fixed bottom-6 left-6 z-30 flex items-center gap-3 rounded border border-[#23483A]/80 bg-[#071510]/78 px-3.5 py-2 text-xs">
          <div>
            <p className="font-cinzel text-[10px] tracking-[0.18em] text-[#B9A47A]">
              {gallery[galleryIndex]?.dynastyName}
            </p>
            <p className="text-[11px] text-[#F0F3ED]">{gallery[galleryIndex]?.castleName}</p>
          </div>
          {gallery.length > 1 && (
            <div className="flex items-center gap-1.5 pl-2">
              {gallery.map((item, idx) => (
                <button
                  key={item.src}
                  type="button"
                  aria-label={`View ${item.castleName}`}
                  onClick={() => setGalleryIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === galleryIndex ? 'w-5 bg-[#B9A47A]' : 'w-2 bg-[#527563] hover:bg-[#A8C5B2]'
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
              <p className="text-xs tracking-[0.38em] text-[#A8C5B2] uppercase">
                YOU ARE ENTERING
              </p>
              <h1 className="font-cinzel mt-4 text-4xl font-semibold tracking-[0.08em] text-[#F0F3ED] sm:text-6xl">
                {dynasty.name}
              </h1>
              <p className="font-cinzel mt-3 text-lg tracking-[0.14em] text-[#B9A47A] sm:text-xl">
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
            className="mx-auto mt-7 max-w-xl text-sm leading-relaxed text-[#D3DED6]/90 sm:text-base"
          >
            {dynasty.narrative}
          </motion.p>
        )}

        {stage >= 4 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            className="mt-8 flex items-center justify-center gap-4 text-xs tracking-[0.28em] text-[#A8C5B2] uppercase"
          >
            <span className="h-px w-10 bg-[#527563]" />
            <span>{dynasty.chapterRangeLabel}</span>
            <span className="h-px w-10 bg-[#527563]" />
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
              className="group inline-flex items-center gap-3 rounded border border-[#A8C5B2]/55 bg-[#23483A] px-8 py-3.5 text-xs font-semibold tracking-[0.2em] text-[#F0F3ED] uppercase transition-colors hover:border-[#F0F3ED] hover:bg-[#2E5B4A]"
            >
              <span>ENTER DYNASTY</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
