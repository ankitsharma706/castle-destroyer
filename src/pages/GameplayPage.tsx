import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Star,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSET_MANIFEST, getBackdropImageStyle, getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { CHAPTERS, DYNASTIES, getChapterById, getDynastyById } from '../data/chapters';
import { LAUNCHER_ORDER, LAUNCHERS, LauncherId } from '../data/launchers';
import { PROJECTILES, PROJECTILE_ORDER, ProjectileId } from '../data/projectiles';
import {
  SiegeCompletionPayload,
  SiegeEngine,
  SiegeHudSnapshot,
} from '../engine/SiegeEngine';
import { isCampaignComplete, isChapterUnlocked, useGameStore } from '../store/useGameStore';
import { useEffectiveReducedMotion } from '../utils/useReducedMotion';

interface DecisionAssessmentResult {
  model: string;
  tacticalMastery: {
    score: number;
    maxScore: number;
    normalized: number;
    rankLabel: string;
    confidence: number;
  };
  siegeStyle: {
    choice: string;
    confidence: number;
  } | null;
  structuralCascade: {
    probability: number;
    confidence: number;
    detected: boolean;
  } | null;
  recommendedFocus: {
    choice: string;
    confidence: number;
  } | null;
}

const STYLE_LABELS: Record<string, string> = {
  surgical_strike: 'Surgical Strike',
  balanced_assault: 'Balanced Assault',
  overwhelming_force: 'Overwhelming Force',
  attrition_siege: 'Attrition Siege',
};

const FOCUS_LABELS: Record<string, string> = {
  advance_dynasty: 'Advance to the next fortress',
  conserve_ordnance: 'Conserve ammunition for higher star ratings',
  target_foundations: 'Aim lower at load-bearing piers for chain collapses',
  tune_trajectory: 'Refine launch angle and velocity on core masonry',
};

export function GameplayPage() {
  const { chapterId } = useParams<{ chapterId: string }>();
  const navigate = useNavigate();

  const parsedChapterId =
    chapterId && /^[1-9]\d*$/.test(chapterId) ? Number.parseInt(chapterId, 10) : NaN;
  const isValidRouteId =
    Number.isInteger(parsedChapterId) && parsedChapterId >= 1 && parsedChapterId <= CHAPTERS.length;
  const chapter = getChapterById(isValidRouteId ? parsedChapterId : 1);
  const dynasty = getDynastyById(chapter.dynastyId);

  const progress = useGameStore((s) => s.progress);
  const recordChapterAttempt = useGameStore((s) => s.recordChapterAttempt);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setSelectedLauncher = useGameStore((s) => s.setSelectedLauncher);
  const reducedMotion = useEffectiveReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SiegeEngine | null>(null);
  const pauseModalRef = useRef<HTMLDivElement | null>(null);
  const resumeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const activeRunTokenRef = useRef(0);
  const assessmentAbortRef = useRef<AbortController | null>(null);

  const [runNonce, setRunNonce] = useState(0);
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(typeof document !== 'undefined' && document.fullscreenElement));
  const [dynastyConqueredTransition, setDynastyConqueredTransition] = useState<string | null>(null);

  const initialAmmoTotal = Object.values(chapter.ammo).reduce((a, b) => a + (b ?? 0), 0);

  const [hud, setHud] = useState<SiegeHudSnapshot>({
    score: 0,
    requiredScore: chapter.requiredScore,
    destructionPercent: 0,
    requiredDestructionPercent: chapter.requiredDestructionPercent,
    structuralDamagePercent: 0,
    ammoRemaining: {
      standard_stone: chapter.ammo.standard_stone ?? 0,
      heavy_iron: chapter.ammo.heavy_iron ?? 0,
      reinforced_stone: chapter.ammo.reinforced_stone ?? 0,
      elastic_sphere: chapter.ammo.elastic_sphere ?? 0,
      fire_orb: chapter.ammo.fire_orb ?? 0,
      frost_orb: chapter.ammo.frost_orb ?? 0,
    },
    totalAmmoRemaining: initialAmmoTotal,
    selectedProjectile: PROJECTILE_ORDER.find((p) => (chapter.ammo[p] ?? 0) > 0) ?? 'standard_stone',
    angleDeg: 38,
    powerPercent: 68,
    canFire: true,
    hasFiredFirstShot: false,
    projectilesUsed: 0,
    chainReactions: 0,
    blocksRemaining: chapter.blocks.length,
    blocksTotal: chapter.blocks.length,
    wallsDestroyed: 0,
    towersDestroyed: 0,
    allObjectivesMet: false,
    objectives: [],
    isPaused: false,
    isFinished: false,
    activeFlight: false,
  });

  const [completion, setCompletion] = useState<SiegeCompletionPayload | null>(null);
  const [saveMeta, setSaveMeta] = useState<{
    newlyUnlockedChapter: number | null;
    newlyUnlockedDynasty: string | null;
    newBestScore: boolean;
  } | null>(null);

  const [assessment, setAssessment] = useState<DecisionAssessmentResult | null>(null);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const [assessmentError, setAssessmentError] = useState<string | null>(null);

  const canPlayChapter = isValidRouteId && isChapterUnlocked(progress, chapter.id);

  // Sync audio & ambience only when chapter is legitimately unlocked
  useEffect(() => {
    if (!canPlayChapter) return;
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience(dynasty.audioProfile);
  }, [canPlayChapter, dynasty.audioProfile, progress.settings]);

  const requestTacticalAssessment = useCallback(
    async (result: SiegeCompletionPayload, expectedRunToken: number) => {
      assessmentAbortRef.current?.abort();
      const controller = new AbortController();
      assessmentAbortRef.current = controller;

      setAssessment(null);
      setAssessmentError(null);
      setAssessmentLoading(true);
      try {
        const res = await fetch('/api/siege-assessment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            dynastyName: dynasty.name,
            chapterNumber: chapter.id,
            chapterTitle: chapter.title,
            difficulty: chapter.difficulty,
            victory: result.victory,
            destructionPercent: result.destructionPercent,
            targetPercent: chapter.requiredDestructionPercent,
            starsEarned: result.stars,
            score: result.score,
            projectilesUsed: result.projectilesUsed,
            totalProjectilesAvailable: result.totalProjectilesAvailable,
            chainReactions: result.chainReactions,
            completionSeconds: result.completionSeconds,
            materialsDestroyed: result.materialsDestroyed,
            projectilesFiredByType: result.projectilesFiredByType,
          }),
        });
        if (controller.signal.aborted || expectedRunToken !== activeRunTokenRef.current) return;
        if (res.ok) {
          const data = await res.json();
          if (!controller.signal.aborted && expectedRunToken === activeRunTokenRef.current) {
            setAssessment(data as DecisionAssessmentResult);
          }
        } else {
          let errMsg = 'Tactical rubric evaluation is currently unavailable.';
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson?.error) errMsg = errJson.error;
          } catch {
            // Keep generic error message when response body is non-JSON.
          }
          if (!controller.signal.aborted && expectedRunToken === activeRunTokenRef.current) {
            setAssessmentError(errMsg);
          }
        }
      } catch (err) {
        if (
          (err instanceof DOMException && err.name === 'AbortError') ||
          controller.signal.aborted ||
          expectedRunToken !== activeRunTokenRef.current
        ) {
          return;
        }
        setAssessmentError('Unable to reach the tactical rubric service. You can retry below.');
      } finally {
        if (!controller.signal.aborted && expectedRunToken === activeRunTokenRef.current) {
          setAssessmentLoading(false);
        }
      }
    },
    [chapter, dynasty.name],
  );

  // Mount decoupled Matter.js + HTML5 Canvas engine once per chapter/restart
  useEffect(() => {
    if (!canPlayChapter) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    activeRunTokenRef.current += 1;
    const runToken = activeRunTokenRef.current;
    assessmentAbortRef.current?.abort();

    setCompletion(null);
    setSaveMeta(null);
    setAssessment(null);
    setAssessmentError(null);
    setAssessmentLoading(false);
    setObjectivesOpen(false);
    setDynastyConqueredTransition(null);

    const storeProgress = useGameStore.getState().progress;
    const selectedBackdrop = storeProgress.selectedBackdropByChapter[chapter.id];
    const selectedLauncher = storeProgress.selectedLauncher;
    const engine = new SiegeEngine(
      canvas,
      chapter,
      { ...storeProgress.settings, reducedMotion },
      (snapshot) => {
        setHud(snapshot);
      },
      (result) => {
        if (runToken !== activeRunTokenRef.current) return;
        setCompletion(result);
        const saved = recordChapterAttempt({
          chapterId: chapter.id,
          victory: result.victory,
          score: result.score,
          stars: result.stars,
          destructionPercent: result.destructionPercent,
          projectilesUsed: result.projectilesUsed,
          chainReactions: result.chainReactions,
          wallsDestroyed: result.wallsDestroyed,
          towersDestroyed: result.towersDestroyed,
          completionSeconds: result.completionSeconds,
        });
        setSaveMeta({
          newlyUnlockedChapter: saved.newlyUnlockedChapter,
          newlyUnlockedDynasty: saved.newlyUnlockedDynasty,
          newBestScore: saved.newBestScore,
        });
        requestTacticalAssessment(result, runToken);
      },
      selectedBackdrop,
      selectedLauncher,
    );

    engineRef.current = engine;

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      activeRunTokenRef.current += 1;
      assessmentAbortRef.current?.abort();
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, [canPlayChapter, chapter, runNonce, recordChapterAttempt, requestTacticalAssessment]);

  useEffect(() => {
    engineRef.current?.updateSettings({ ...progress.settings, reducedMotion });
  }, [progress.settings, reducedMotion]);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  // Accessible dialog focus management for Pause modal
  useEffect(() => {
    const modalOpen = hud.isPaused && !completion;
    if (!modalOpen) {
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    resumeBtnRef.current?.focus();

    const handleFocusTrap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !pauseModalRef.current) return;
      const focusables = pauseModalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleFocusTrap);
    return () => document.removeEventListener('keydown', handleFocusTrap);
  }, [hud.isPaused, completion]);

  useEffect(() => {
    engineRef.current?.setShowTrajectory(showTrajectory);
  }, [showTrajectory]);

  const handleLauncherChange = (lid: LauncherId) => {
    if (hud.hasFiredFirstShot || hud.isFinished) return;
    setSelectedLauncher(lid);
    engineRef.current?.setLauncher(lid);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completion) return;
      const eng = engineRef.current;
      if (!eng) return;

      const target = e.target instanceof HTMLElement ? e.target : null;
      const isControlFocused =
        target !== null &&
        target !== document.body &&
        target !== canvasRef.current &&
        Boolean(target.closest('button, input, select, textarea, a, [role="button"], [contenteditable="true"]'));

      if (e.key === 'Escape' || ((e.key === 'p' || e.key === 'P') && !isControlFocused)) {
        e.preventDefault();
        eng.setPaused(!hud.isPaused);
      } else if (hud.isPaused || isControlFocused) {
        return;
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRunNonce((n) => n + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        eng.adjustAim(2, 0);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        eng.adjustAim(-2, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        eng.adjustAim(0, 3);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        eng.adjustAim(0, -3);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        eng.launchProjectile();
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const pid = PROJECTILE_ORDER[idx];
        if (pid) eng.selectProjectile(pid);
      }
    };

    const onBlur = () => {
      if (engineRef.current && !completion) {
        engineRef.current.setPaused(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
    };
  }, [completion, hud.isPaused]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore iframe fullscreen restrictions gracefully
    }
  };

  const handleRestart = () => {
    setRunNonce((n) => n + 1);
  };

  const handleNextChapter = () => {
    const latestProgress = useGameStore.getState().progress;
    if (!completion?.victory || !latestProgress.completedChapters.includes(chapter.id)) {
      return;
    }
    if (chapter.id === CHAPTERS.length && isCampaignComplete(latestProgress)) {
      navigate('/ending');
      return;
    }
    const nextId = Math.min(CHAPTERS.length, chapter.id + 1);
    if (!isChapterUnlocked(latestProgress, nextId)) {
      navigate('/campaign');
      return;
    }
    const nextChapter = getChapterById(nextId);

    // When completing the final chapter of a dynasty, show the DYNASTY CONQUERED transition
    // before entering the next dynasty intro!
    if (nextChapter.dynastyId !== chapter.dynastyId) {
      setDynastyConqueredTransition(nextChapter.dynastyId);
      return;
    }

    navigate(`/chapter/${nextId}/briefing`);
  };

  const proceedToNextDynasty = (nextDynastyId: string) => {
    const nextDyn = DYNASTIES.find((d) => d.id === nextDynastyId);
    const latestProgress = useGameStore.getState().progress;
    if (nextDyn && !latestProgress.seenDynastyIntros.includes(nextDyn.id)) {
      navigate(`/dynasty/${nextDyn.id}/intro`);
    } else if (nextDyn) {
      navigate(`/chapter/${nextDyn.chapterIds[0]}/briefing`);
    } else {
      navigate('/campaign');
    }
  };

  const activeBackdrop = getChapterBackdrop(
    chapter.id,
    chapter.dynastyId,
    progress.selectedBackdropByChapter[chapter.id],
  );

  const canConcludeEarly =
    !hud.isFinished &&
    hud.hasFiredFirstShot &&
    hud.allObjectivesMet &&
    !hud.activeFlight;

  const bestScoreForChapter = Math.max(
    progress.bestScoresByChapter[chapter.id] ?? 0,
    completion?.victory ? completion.score : 0,
  );

  const selectedSpec = PROJECTILES[hud.selectedProjectile];
  const nextDynastyObj = dynastyConqueredTransition
    ? getDynastyById(dynastyConqueredTransition)
    : null;

  if (!canPlayChapter) {
    return <Navigate to="/campaign" replace />;
  }

  return (
    <div
      ref={containerRef}
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)] select-none"
    >
      {/* DEDICATED TOP HUD HEADER: sits cleanly above the battlefield without covering fortresses */}
      <header className="relative z-20 border-b border-[var(--panel-border)] bg-[var(--panel)]/96 px-3 py-2 shadow-sm sm:px-5">
        <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-2.5">
          {/* Top-Left: Dynasty name, Chapter number, Chapter title + Collapsible Objectives */}
          <div className="relative flex items-center gap-2.5">
            <div>
              <p className="font-cinzel text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-2-ink)]">
                {dynasty.name}
              </p>
              <p className="font-manrope text-xs font-semibold text-[var(--text)]">
                Chapter {chapter.code} · {chapter.title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setObjectivesOpen((v) => !v)}
              aria-expanded={objectivesOpen}
              aria-controls="hud-objectives-popover"
              className="inline-flex items-center gap-1 rounded border border-[var(--panel-border)] bg-[var(--bg)] px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
            >
              <Target className="h-3 w-3 text-[var(--accent)]" />
              <span>Objectives</span>
              {objectivesOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            {objectivesOpen && (
              <div
                id="hud-objectives-popover"
                className="absolute top-full left-0 z-30 mt-2 w-76 rounded border border-[var(--panel-border)] bg-[var(--panel)] p-3 text-xs shadow-xl"
              >
                <p className="mb-2 text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-2-ink)] uppercase">
                  Mandatory Siege Objectives
                </p>
                <div className="space-y-1.5">
                  {hud.objectives.map((obj) => (
                    <div
                      key={obj.id}
                      className="flex items-start justify-between gap-2 text-[11px]"
                    >
                      <span className="flex items-start gap-1.5">
                        <span
                          className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs border ${
                            obj.completed
                              ? 'border-[var(--panel-border)] bg-[var(--accent-2)] text-[var(--text)]'
                              : 'border-[var(--panel-border)]/70 text-transparent'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                        </span>
                        <span className={obj.completed ? 'font-semibold text-[var(--text)]' : 'text-[var(--text-muted)]'}>
                          {obj.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                        {obj.progressText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Top-Center: Current Score / Required Score & Destruction % / Required Destruction % */}
          <div className="flex items-center gap-4 rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 px-3.5 py-1.5 text-xs sm:gap-5">
            <div>
              <span className="text-[10px] font-medium tracking-[0.14em] text-[var(--text-muted)] uppercase">
                Score / Req
              </span>
              <p className="font-manrope text-sm font-semibold tabular-nums">
                <span
                  className={
                    hud.score >= hud.requiredScore ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                  }
                >
                  {hud.score.toLocaleString()}
                </span>
                <span className="text-[var(--text-muted)]"> / </span>
                <span className="text-[var(--text-muted)]">{hud.requiredScore.toLocaleString()}</span>
              </p>
            </div>

            <div className="h-6 w-px bg-[var(--panel-border)]/65" />

            <div className="min-w-[132px]">
              <div className="flex items-center justify-between text-[10px] tracking-[0.12em] uppercase">
                <span className="font-medium text-[var(--text-muted)]">Destruction</span>
                <span className="font-semibold tabular-nums">
                  <span
                    className={
                      hud.destructionPercent >= hud.requiredDestructionPercent
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--text)]'
                    }
                  >
                    {Math.round(hud.destructionPercent)}%
                  </span>
                  <span className="text-[var(--text-muted)]"> / {hud.requiredDestructionPercent}%</span>
                </span>
              </div>
              <div className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--panel)]">
                <div
                  style={{ width: `${Math.min(100, hud.destructionPercent)}%` }}
                  className={`h-full transition-all duration-150 ${
                    hud.destructionPercent >= hud.requiredDestructionPercent
                      ? 'bg-[var(--accent)]'
                      : 'bg-[var(--accent-2)]'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Top-Right: Remaining Projectiles, Pause, Restart, Sound, Fullscreen */}
          <div className="flex items-center gap-1 rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 p-1">
            <div className="px-2.5 py-0.5 text-right">
              <p className="text-[9px] font-medium tracking-[0.14em] text-[var(--text-muted)] uppercase">Shots</p>
              <p className="font-manrope text-xs font-semibold text-[var(--text)] tabular-nums">
                {hud.totalAmmoRemaining} left
              </p>
            </div>

            <div className="h-5 w-px bg-[var(--panel-border)]/65" />

            {canConcludeEarly && (
              <button
                type="button"
                onClick={() => engineRef.current?.concludeSiegeEarly()}
                className="mx-1 inline-flex items-center gap-1.5 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--bg)]" />
                <span>Claim Victory</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(!hud.isPaused)}
              aria-pressed={hud.isPaused}
              aria-label={hud.isPaused ? 'Resume Siege' : 'Pause Siege'}
              title={hud.isPaused ? 'Resume (P / Esc)' : 'Pause (P / Esc)'}
              className="rounded p-1.5 text-[var(--text)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--accent)]"
            >
              {hud.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart Chapter"
              title="Restart Chapter (R)"
              className="rounded p-1.5 text-[var(--text)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--accent)]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ muted: !progress.settings.muted })}
              aria-pressed={progress.settings.muted}
              aria-label={progress.settings.muted ? 'Unmute Sound' : 'Mute Sound'}
              title={progress.settings.muted ? 'Unmute Sound' : 'Mute Sound'}
              className="rounded p-1.5 text-[var(--text)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--accent)]"
            >
              {progress.settings.muted ? (
                <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[var(--accent)]" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="rounded p-1.5 text-[var(--text)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--accent)]"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Unobstructed Framed Canvas Arena */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 overflow-hidden border-x border-[var(--panel-border)]/50 bg-[var(--bg)] focus:outline-none"
      >
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label={`Siege simulation canvas for Chapter ${chapter.code} ${chapter.title}. Launch angle ${hud.angleDeg} degrees, power ${hud.powerPercent} percent, ${hud.totalAmmoRemaining} shots remaining, ${hud.blocksRemaining} of ${hud.blocksTotal} blocks standing.`}
          className="block h-full w-full touch-none focus:outline-none"
        />
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          Chapter {chapter.code} {chapter.title}: {hud.destructionPercent.toFixed(1)} percent
          destruction of {hud.requiredDestructionPercent} percent required. Score{' '}
          {hud.score.toLocaleString()} of {hud.requiredScore.toLocaleString()} required.{' '}
          {hud.blocksRemaining} structural components remaining.
          {hud.allObjectivesMet ? ' All mandatory siege objectives satisfied.' : ''}
        </div>
      </main>

      {/* BOTTOM HUD DOCK: Bottom-Left (Projectile Inventory), Bottom-Center (Angle/Power/Trajectory), Bottom-Right (LAUNCH) */}
      <div className="z-20 border-t border-[var(--panel-border)] bg-[var(--panel)] px-3 py-2 sm:px-5">
        <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-2.5 xl:flex-nowrap">
          {/* Bottom-Left: Projectile Inventory (Unlocked & Locked status, Quantity, Mass, Multiplier) */}
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {PROJECTILE_ORDER.map((pid: ProjectileId) => {
                const spec = PROJECTILES[pid];
                const unlocked = spec.unlockChapter <= chapter.id;
                const count = hud.ammoRemaining[pid] ?? 0;
                const selected = hud.selectedProjectile === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    aria-pressed={selected}
                    disabled={!unlocked || count <= 0 || hud.isFinished}
                    onClick={() => engineRef.current?.selectProjectile(pid)}
                    title={
                      unlocked
                        ? `${spec.name} (${spec.relativeMassLabel}, ${spec.impactMultiplier}× Impact): ${spec.physicalProfile}${spec.specialAbility ? ' — ' + spec.specialAbility : ''}`
                        : `${spec.name} — Unlocks at Chapter ${String(spec.unlockChapter).padStart(2, '0')}`
                    }
                    className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs transition-colors ${
                      !unlocked
                        ? 'cursor-not-allowed border-[var(--panel-border)]/45 bg-[var(--bg)]/50 text-[var(--text-muted)]/70'
                        : selected
                          ? 'border-[var(--panel-border)] bg-[var(--accent)] font-medium text-[var(--bg)]'
                          : count > 0
                            ? 'border-[var(--panel-border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--accent)]'
                            : 'cursor-not-allowed border-[var(--panel-border)]/45 bg-[var(--bg)]/55 text-[var(--text-muted)] opacity-55'
                    }`}
                  >
                    {unlocked ? (
                      <span
                        style={{ backgroundColor: spec.colorPrimary, borderColor: spec.colorRim }}
                        className="h-3 w-3 rounded-full border"
                      />
                    ) : (
                      <Lock className="h-3 w-3 text-[var(--text-muted)]" />
                    )}
                    <span className="whitespace-nowrap">{spec.shortName}</span>
                    {unlocked ? (
                      <span className="font-semibold tabular-nums">×{count}</span>
                    ) : (
                      <span className="text-[10px] opacity-80">Ch.{spec.unlockChapter}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[var(--text-muted)]">
              <strong className="text-[var(--text)]">{selectedSpec.name}</strong> ·{' '}
              {selectedSpec.relativeMassLabel} · {selectedSpec.impactMultiplier}× Impact
              {selectedSpec.specialAbility ? (
                <span className="font-semibold text-[var(--danger)]"> · Special Effect Active</span>
              ) : null}
            </p>
          </div>

          {/* Bottom-Center: Launcher, Angle, Power & Trajectory Preview */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1 rounded border border-[var(--panel-border)] bg-[var(--bg)] p-0.5">
              {LAUNCHER_ORDER.map((lid) => {
                const lSpec = LAUNCHERS[lid];
                const active = progress.selectedLauncher === lid;
                return (
                  <button
                    key={lid}
                    type="button"
                    aria-pressed={active}
                    disabled={hud.hasFiredFirstShot || hud.isFinished}
                    onClick={() => handleLauncherChange(lid)}
                    title={
                      hud.hasFiredFirstShot
                        ? 'Launcher locked after first shot'
                        : `${lSpec.name}: ${lSpec.tacticalStrength}`
                    }
                    className={`rounded px-2 py-1 text-[11px] transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--accent)] font-semibold text-[var(--bg)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-50'
                    }`}
                  >
                    {lSpec.shortName}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="launch-angle" className="text-[var(--text-muted)] whitespace-nowrap">
                Angle <strong className="text-[var(--text)] tabular-nums">{hud.angleDeg}°</strong>
              </label>
              <input
                id="launch-angle"
                type="range"
                min={8}
                max={78}
                value={hud.angleDeg}
                onChange={(e) => engineRef.current?.setAim(Number(e.target.value), hud.powerPercent)}
                className="w-24 accent-[var(--accent)] sm:w-28"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="launch-power" className="text-[var(--text-muted)] whitespace-nowrap">
                Power <strong className="text-[var(--text)] tabular-nums">{hud.powerPercent}%</strong>
              </label>
              <input
                id="launch-power"
                type="range"
                min={20}
                max={100}
                value={hud.powerPercent}
                onChange={(e) => engineRef.current?.setAim(hud.angleDeg, Number(e.target.value))}
                className="w-24 accent-[var(--accent-2)] sm:w-28"
              />
            </div>

            <button
              type="button"
              aria-pressed={showTrajectory}
              onClick={() => setShowTrajectory((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--panel-border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
            >
              {showTrajectory ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Trajectory</span>
            </button>
          </div>

          {/* Bottom-Right: Large LAUNCH button */}
          <button
            type="button"
            disabled={!hud.canFire}
            onClick={() => engineRef.current?.launchProjectile()}
            className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-8 py-2.5 text-sm font-semibold tracking-[0.2em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            LAUNCH
          </button>
        </div>
      </div>

      {/* Pause Modal */}
      {hud.isPaused && !completion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-dialog-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[var(--text)]/55 px-4 backdrop-blur-[2px]"
        >
          <div
            ref={pauseModalRef}
            className="w-full max-w-sm rounded-lg border-2 border-[var(--panel-border)] bg-[var(--panel)] p-7 text-center shadow-2xl"
          >
            <p className="font-cinzel text-xs font-semibold tracking-[0.28em] text-[var(--accent-2-ink)]">SIEGE PAUSED</p>
            <h2 id="pause-dialog-title" className="font-cinzel mt-2 text-2xl text-[var(--text)]">{chapter.title}</h2>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Hover any castle component to inspect its structural health. Drag near the trebuchet or
              use Arrow keys + Space to fire.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                ref={resumeBtnRef}
                type="button"
                onClick={() => engineRef.current?.setPaused(false)}
                className="w-full rounded border border-[var(--panel-border)] bg-[var(--accent)] py-3 text-xs font-semibold tracking-[0.16em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
              >
                Resume Siege
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full rounded border border-[var(--panel-border)] bg-[var(--bg)] py-2.5 text-xs font-semibold tracking-[0.14em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
              >
                Restart Chapter
              </button>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="w-full rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 py-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
              >
                Audio & Graphics Settings
              </button>
              <button
                type="button"
                onClick={() => navigate('/campaign')}
                className="w-full rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 py-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
              >
                Return to Campaign Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Chapter Results Overlay with Dynasty Artwork Background */}
      {completion && !dynastyConqueredTransition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--bg)]/95 p-4">
          <div className="pointer-events-none fixed inset-0">
            <img
              src={activeBackdrop.backdrop}
              alt={activeBackdrop.alt}
              referrerPolicy="no-referrer"
              style={{
                ...getBackdropImageStyle(activeBackdrop),
                opacity: Math.min(0.28, activeBackdrop.uiOpacity ?? 0.25),
              }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg)]/85 via-[var(--bg)]/78 to-[var(--bg)]/94" />
          </div>

          <div className="relative z-10 my-auto w-full max-w-2xl rounded-lg border-2 border-[var(--panel-border)] bg-[var(--panel)]/96 p-7 shadow-2xl sm:p-9">
            <div className="text-center">
              <p className={`font-cinzel text-xs font-semibold tracking-[0.28em] ${completion.victory ? 'text-[var(--accent-2-ink)]' : 'text-[var(--danger)]'}`}>
                {completion.victory
                  ? `${dynasty.name} · CHAPTER ${chapter.code}`
                  : 'THE FORTRESS STILL STANDS'}
              </p>
              <h2 className="font-cinzel mt-2 text-3xl font-semibold tracking-wide text-[var(--text)] sm:text-4xl">
                {completion.victory ? 'CHAPTER COMPLETE' : 'MISSION FAILED'}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{chapter.title}</p>

              {/* Three-star rating */}
              <div className="mt-5 flex items-center justify-center gap-3">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-8 w-8 transition-transform ${
                      n <= completion.stars
                        ? 'scale-105 fill-[var(--accent-2)] text-[var(--accent-2)]'
                        : 'text-[var(--text-muted)]/35'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Failure Diagnostics: Exact Incomplete Objectives */}
            {!completion.victory && completion.incompleteReasons.length > 0 && (
              <div className="mt-5 rounded border border-[var(--danger)] bg-[var(--bg)]/90 p-4 text-xs">
                <p className="font-semibold tracking-[0.14em] text-[var(--danger)] uppercase">
                  Incomplete Objectives
                </p>
                <ul className="mt-2 space-y-1 text-[var(--text)]">
                  {completion.incompleteReasons.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Complete Siege Metrics */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-y border-[var(--panel-border)]/70 py-5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
                  {completion.victory ? 'Final Score' : 'Achieved Score'}
                </p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[var(--text)] tabular-nums">
                  {completion.score.toLocaleString()}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  Required: {completion.requiredScore.toLocaleString()}
                  {saveMeta?.newBestScore ? ' · New Best' : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
                  Destruction Achieved
                </p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[var(--text)] tabular-nums">
                  {completion.destructionPercent.toFixed(1)}%
                </p>
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  Required: {completion.requiredDestructionPercent}%
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[var(--text-muted)] uppercase">Best Score</p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[var(--text)] tabular-nums">
                  {bestScoreForChapter.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
                  Walls Destroyed
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[var(--text)] tabular-nums">
                  {completion.wallsDestroyed}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
                  Towers Destroyed
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[var(--text)] tabular-nums">
                  {completion.towersDestroyed}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
                  Projectiles Used / Left
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[var(--text)] tabular-nums">
                  {completion.projectilesUsed} used · {completion.remainingProjectiles} left
                </p>
              </div>
            </div>

            {completion.victory && (
              <p className="mt-3 text-center text-[11px] text-[var(--text-muted)] tabular-nums">
                Gameplay Score: {completion.gameplayScore.toLocaleString()} + Completion Bonus:{' '}
                +{completion.completionBonus.toLocaleString()} + Unused Ordnance Bonus:{' '}
                +{completion.unusedProjectileBonus.toLocaleString()}
              </p>
            )}

            {/* Optional Calibrated Tactical Rubric Evaluation when server key is active */}
            {(assessmentLoading || assessment || assessmentError) && (
              <div className="mt-4 rounded border border-[var(--panel-border)]/75 bg-[var(--bg)]/80 p-3.5 text-xs">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-2-ink)] uppercase">
                  Siege Commander Tactical Rubric
                </p>
                {assessmentLoading ? (
                  <p className="mt-1.5 text-[var(--text-muted)]">Evaluating structural cascade telemetry...</p>
                ) : assessmentError ? (
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[var(--danger)]">{assessmentError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (completion) {
                          requestTacticalAssessment(completion, activeRunTokenRef.current);
                        }
                      }}
                      className="rounded border border-[var(--panel-border)] bg-[var(--panel)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:bg-[var(--accent)] hover:text-[var(--bg)]"
                    >
                      Retry Assessment
                    </button>
                  </div>
                ) : (
                  assessment && (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <span className="text-[var(--text-muted)]">Mastery: </span>
                        <span className="font-medium text-[var(--text)]">
                          {assessment.tacticalMastery.rankLabel.split(':')[0]}
                        </span>
                      </div>
                      {assessment.siegeStyle && (
                        <div>
                          <span className="text-[var(--text-muted)]">Style: </span>
                          <span className="font-medium text-[var(--text)]">
                            {STYLE_LABELS[assessment.siegeStyle.choice] ??
                              assessment.siegeStyle.choice}
                          </span>
                        </div>
                      )}
                      {assessment.recommendedFocus && (
                        <div className="sm:col-span-2">
                          <span className="text-[var(--text-muted)]">Next Focus: </span>
                          <span className="font-medium text-[var(--text)]">
                            {FOCUS_LABELS[assessment.recommendedFocus.choice] ??
                              assessment.recommendedFocus.choice}
                          </span>
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            )}

            {saveMeta?.newlyUnlockedChapter && (
              <p className="mt-4 text-center text-xs font-semibold text-[var(--accent)]">
                Unlocked Chapter {String(saveMeta.newlyUnlockedChapter).padStart(2, '0')}
                {saveMeta.newlyUnlockedDynasty ? ' and a new Dynasty territory.' : '.'}
              </p>
            )}

            {/* Primary & Secondary Action Buttons */}
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              {completion.victory && (
                <button
                  type="button"
                  onClick={handleNextChapter}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-5 py-3 text-xs font-semibold tracking-[0.16em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <span>
                    {chapter.id === CHAPTERS.length ? 'VIEW CAMPAIGN FINALE' : 'NEXT CHAPTER'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handleRestart}
                className="flex-1 rounded border border-[var(--panel-border)] bg-[var(--bg)] px-5 py-3 text-xs font-semibold tracking-[0.16em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
              >
                {completion.victory ? 'REPLAY CHAPTER' : 'RETRY CHAPTER'}
              </button>

              <button
                type="button"
                onClick={() => navigate('/campaign')}
                className="flex-1 rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 px-5 py-3 text-xs font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
              >
                RETURN TO CAMPAIGN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic DYNASTY CONQUERED Transition Screen */}
      {dynastyConqueredTransition && nextDynastyObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg)] px-6 text-center">
          <div className="pointer-events-none fixed inset-0">
            <img
              src={ASSET_MANIFEST.dynasties[dynasty.id].backdrop}
              alt={ASSET_MANIFEST.dynasties[dynasty.id].alt}
              referrerPolicy="no-referrer"
              style={{
                ...getBackdropImageStyle(ASSET_MANIFEST.dynasties[dynasty.id]),
                opacity: ASSET_MANIFEST.dynasties[dynasty.id].uiOpacity ?? 0.34,
              }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/80 to-[var(--bg)]/90" />
          </div>

          <div className="relative z-10 max-w-2xl rounded-lg border-2 border-[var(--panel-border)] bg-[var(--panel)]/92 p-8 shadow-2xl">
            <Crown className="mx-auto h-10 w-10 text-[var(--accent-2)]" />
            <p className="font-cinzel mt-4 text-xs font-semibold tracking-[0.34em] text-[var(--accent-2-ink)]">
              {dynasty.numeral} COMPLETE
            </p>
            <h2 className="font-cinzel mt-3 text-4xl font-semibold tracking-[0.08em] text-[var(--text)] sm:text-5xl">
              DYNASTY CONQUERED
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
              {dynasty.name} has fallen. Your campaign chronicle has been saved before advancing
              into the next territory.
            </p>
            <p className="font-cinzel mt-7 text-xs font-semibold tracking-[0.28em] text-[var(--accent-2-ink)]">
              NEXT TERRITORY: {nextDynastyObj.name}
            </p>
            <button
              type="button"
              onClick={() => proceedToNextDynasty(nextDynastyObj.id)}
              className="mt-8 inline-flex items-center gap-3 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-8 py-3.5 text-xs font-semibold tracking-[0.2em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>ENTER {nextDynastyObj.name}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
