import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { CHAPTERS, getChapterById, getDynastyById } from '../data/campaign';
import { PROJECTILES, PROJECTILE_ORDER, ProjectileId } from '../data/projectiles';
import {
  SiegeCompletionPayload,
  SiegeEngine,
  SiegeHudSnapshot,
} from '../engine/SiegeEngine';
import { isCampaignComplete, useGameStore } from '../store/useGameStore';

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

  const id = Math.max(1, Math.min(12, Number(chapterId) || 1));
  const chapter = getChapterById(id);
  const dynasty = getDynastyById(chapter.dynastyId);

  const progress = useGameStore((s) => s.progress);
  const recordChapterAttempt = useGameStore((s) => s.recordChapterAttempt);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SiegeEngine | null>(null);

  const [runNonce, setRunNonce] = useState(0);
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [hud, setHud] = useState<SiegeHudSnapshot>({
    score: 0,
    destructionPercent: 0,
    ammoRemaining: {
      standard_stone: chapter.ammo.standard_stone ?? 0,
      heavy_iron: chapter.ammo.heavy_iron ?? 0,
      reinforced_stone: chapter.ammo.reinforced_stone ?? 0,
      elastic_sphere: chapter.ammo.elastic_sphere ?? 0,
      fire_orb: chapter.ammo.fire_orb ?? 0,
      frost_orb: chapter.ammo.frost_orb ?? 0,
    },
    totalAmmoRemaining: Object.values(chapter.ammo).reduce((a, b) => a + (b ?? 0), 0),
    selectedProjectile: PROJECTILE_ORDER.find((p) => (chapter.ammo[p] ?? 0) > 0) ?? 'standard_stone',
    angleDeg: 38,
    powerPercent: 68,
    canFire: true,
    hasFiredFirstShot: false,
    projectilesUsed: 0,
    chainReactions: 0,
    blocksRemaining: chapter.blocks.length,
    blocksTotal: chapter.blocks.length,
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

  // Guard: redirect back if player directly navigates to a locked chapter URL
  useEffect(() => {
    if (!progress.unlockedChapters.includes(chapter.id)) {
      navigate('/campaign', { replace: true });
    }
  }, [chapter.id, navigate, progress.unlockedChapters]);

  // Sync audio & ambience
  useEffect(() => {
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience(dynasty.audioProfile);
  }, [dynasty.audioProfile, progress.settings]);

  const requestTacticalAssessment = useCallback(
    async (result: SiegeCompletionPayload) => {
      setAssessment(null);
      setAssessmentError(null);
      setAssessmentLoading(true);
      try {
        const res = await fetch('/api/siege-assessment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dynastyName: dynasty.name,
            chapterNumber: chapter.id,
            chapterTitle: chapter.title,
            difficulty: chapter.difficulty,
            victory: result.victory,
            destructionPercent: result.destructionPercent,
            targetPercent: chapter.starThresholds[0],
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
        const data = await res.json();
        if (!res.ok) {
          setAssessmentError(data?.error || 'Calibrated tactical assessment unavailable.');
        } else {
          setAssessment(data as DecisionAssessmentResult);
        }
      } catch {
        setAssessmentError('Unable to reach tactical evaluation endpoint.');
      } finally {
        setAssessmentLoading(false);
      }
    },
    [chapter, dynasty.name],
  );

  // Mount decoupled Matter.js + HTML5 Canvas engine once per chapter/restart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setCompletion(null);
    setSaveMeta(null);
    setAssessment(null);
    setAssessmentError(null);

    const selectedBackdrop = useGameStore.getState().progress.selectedBackdropByChapter[chapter.id];
    const engine = new SiegeEngine(
      canvas,
      chapter,
      useGameStore.getState().progress.settings,
      (snapshot) => {
        setHud(snapshot);
      },
      (result) => {
        setCompletion(result);
        const saved = recordChapterAttempt({
          chapterId: chapter.id,
          victory: result.victory,
          score: result.score,
          stars: result.stars,
          destructionPercent: result.destructionPercent,
          projectilesUsed: result.projectilesUsed,
          chainReactions: result.chainReactions,
          completionSeconds: result.completionSeconds,
        });
        setSaveMeta({
          newlyUnlockedChapter: saved.newlyUnlockedChapter,
          newlyUnlockedDynasty: saved.newlyUnlockedDynasty,
          newBestScore: saved.newBestScore,
        });
        requestTacticalAssessment(result);
      },
      selectedBackdrop,
    );

    engineRef.current = engine;

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, [chapter, runNonce, recordChapterAttempt, requestTacticalAssessment]);

  // Propagate live settings changes to active engine without resetting physics
  useEffect(() => {
    engineRef.current?.updateSettings(progress.settings);
  }, [progress.settings]);

  useEffect(() => {
    engineRef.current?.setShowTrajectory(showTrajectory);
  }, [showTrajectory]);

  // Keyboard controls (Arrow keys for angle/power, 1-6 projectiles, Space/Enter fire, P/Esc pause, R restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completion) return;
      const eng = engineRef.current;
      if (!eng) return;

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        eng.setPaused(!hud.isPaused);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRunNonce((n) => n + 1);
      } else if (hud.isPaused) {
        return;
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
    if (chapter.id === CHAPTERS.length && isCampaignComplete(latestProgress)) {
      navigate('/ending');
      return;
    }
    const nextId = Math.min(CHAPTERS.length, chapter.id + 1);
    const nextChapter = getChapterById(nextId);
    if (
      nextChapter.dynastyId !== chapter.dynastyId &&
      !latestProgress.seenDynastyIntros.includes(nextChapter.dynastyId)
    ) {
      navigate(`/dynasty/${nextChapter.dynastyId}/intro`);
    } else {
      navigate(`/chapter/${nextId}/briefing`);
    }
  };

  const availableProjectileTypes = PROJECTILE_ORDER.filter(
    (pid) => (chapter.ammo[pid] ?? 0) > 0,
  );

  const canConcludeEarly =
    !hud.isFinished &&
    hud.hasFiredFirstShot &&
    hud.destructionPercent >= chapter.starThresholds[0] &&
    !hud.activeFlight;

  const activeBackdrop = getChapterBackdrop(
    chapter.id,
    chapter.dynastyId,
    progress.selectedBackdropByChapter[chapter.id],
  );

  const bestScoreForChapter = Math.max(
    progress.bestScoresByChapter[chapter.id] ?? 0,
    completion?.victory ? completion.score : 0,
  );

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#071510] text-[#F0F3ED] select-none"
    >
      {/* Full-Viewport Isolated Canvas Arena */}
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />

        {/* Minimal Perimeter Top HUD (pointer-events-none wrapper, zero backdrop-blur over Canvas) */}
        <div className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Top-Left: Dynasty & Chapter */}
          <div className="pointer-events-auto flex items-center gap-3 rounded border border-[#23483A] bg-[#071510]/88 px-3.5 py-2">
            <div>
              <p className="font-cinzel text-[10px] tracking-[0.22em] text-[#B9A47A]">
                {dynasty.name}
              </p>
              <p className="font-manrope text-xs font-medium text-[#F0F3ED]">
                Chapter {chapter.code} · {chapter.title}
                {activeBackdrop.castleName !== chapter.title && (
                  <span className="ml-2 text-[11px] font-normal text-[#A8C5B2]">
                    ({activeBackdrop.castleName})
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Top-Center: Score, Destruction %, Projectiles */}
          <div className="pointer-events-auto flex items-center gap-5 rounded border border-[#23483A] bg-[#071510]/88 px-4 py-2 text-xs">
            <div>
              <span className="text-[10px] tracking-[0.14em] text-[#A8C5B2] uppercase">Score</span>
              <p className="font-manrope text-sm font-semibold text-[#F0F3ED] tabular-nums">
                {hud.score.toLocaleString()}
              </p>
            </div>

            <div className="h-6 w-px bg-[#23483A]" />

            <div className="min-w-[110px]">
              <div className="flex items-center justify-between text-[10px] tracking-[0.12em] uppercase">
                <span className="text-[#A8C5B2]">Destruction</span>
                <span className="font-semibold text-[#F0F3ED] tabular-nums">
                  {Math.round(hud.destructionPercent)}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#10251E]">
                <div
                  style={{ width: `${Math.min(100, hud.destructionPercent)}%` }}
                  className={`h-full transition-all duration-150 ${
                    hud.destructionPercent >= chapter.starThresholds[0]
                      ? 'bg-[#A8C5B2]'
                      : 'bg-[#B9A47A]'
                  }`}
                />
              </div>
            </div>

            <div className="h-6 w-px bg-[#23483A]" />

            <div>
              <span className="text-[10px] tracking-[0.14em] text-[#A8C5B2] uppercase">
                Ordnance
              </span>
              <p className="font-manrope text-sm font-semibold text-[#F0F3ED] tabular-nums">
                {hud.totalAmmoRemaining} left
              </p>
            </div>
          </div>

          {/* Top-Right: Pause, Restart, Sound, Fullscreen */}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded border border-[#23483A] bg-[#071510]/88 p-1.5">
            {canConcludeEarly && (
              <button
                type="button"
                onClick={() => engineRef.current?.concludeSiegeEarly()}
                className="mr-1 inline-flex items-center gap-1.5 rounded bg-[#23483A] px-2.5 py-1.5 text-[11px] font-medium text-[#F0F3ED] transition-colors hover:bg-[#2E5B4A]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#B9A47A]" />
                <span>Claim Victory</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(!hud.isPaused)}
              title="Pause (P / Esc)"
              className="rounded p-2 text-[#D3DED6] transition-colors hover:bg-[#10251E] hover:text-[#F0F3ED]"
            >
              {hud.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              title="Restart Chapter (R)"
              className="rounded p-2 text-[#D3DED6] transition-colors hover:bg-[#10251E] hover:text-[#F0F3ED]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ muted: !progress.settings.muted })}
              title="Toggle Sound"
              className="rounded p-2 text-[#D3DED6] transition-colors hover:bg-[#10251E] hover:text-[#F0F3ED]"
            >
              {progress.settings.muted ? (
                <VolumeX className="h-4 w-4 text-[#A8C5B2]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#B9A47A]" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title="Toggle Fullscreen"
              className="rounded p-2 text-[#D3DED6] transition-colors hover:bg-[#10251E] hover:text-[#F0F3ED]"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Compact Bottom Siege Control Dock */}
      <div className="z-20 border-t border-[#23483A] bg-[#071510] px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          {/* Projectile Selection */}
          <div className="flex flex-wrap items-center gap-1.5">
            {availableProjectileTypes.map((pid: ProjectileId) => {
              const spec = PROJECTILES[pid];
              const count = hud.ammoRemaining[pid] ?? 0;
              const selected = hud.selectedProjectile === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  disabled={count <= 0 || hud.isFinished}
                  onClick={() => engineRef.current?.selectProjectile(pid)}
                  title={`${spec.name}: ${spec.physicalProfile}`}
                  className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs transition-colors ${
                    selected
                      ? 'border-[#B9A47A] bg-[#23483A] text-[#F0F3ED]'
                      : count > 0
                        ? 'border-[#23483A] bg-[#10251E] text-[#D3DED6] hover:border-[#527563]'
                        : 'cursor-not-allowed border-[#10251E] bg-[#0B1712] text-[#527563] opacity-55'
                  }`}
                >
                  <span
                    style={{ backgroundColor: spec.colorPrimary, borderColor: spec.colorRim }}
                    className="h-3 w-3 rounded-full border"
                  />
                  <span className="whitespace-nowrap">{spec.shortName}</span>
                  <span className="font-semibold tabular-nums">×{count}</span>
                </button>
              );
            })}
          </div>

          {/* Launch Angle & Power Controls */}
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <div className="flex items-center gap-2.5">
              <label htmlFor="launch-angle" className="text-[#A8C5B2] whitespace-nowrap">
                Angle <strong className="text-[#F0F3ED] tabular-nums">{hud.angleDeg}°</strong>
              </label>
              <input
                id="launch-angle"
                type="range"
                min={8}
                max={78}
                value={hud.angleDeg}
                onChange={(e) => engineRef.current?.setAim(Number(e.target.value), hud.powerPercent)}
                className="w-24 accent-[#A8C5B2] sm:w-28"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <label htmlFor="launch-power" className="text-[#A8C5B2] whitespace-nowrap">
                Power <strong className="text-[#F0F3ED] tabular-nums">{hud.powerPercent}%</strong>
              </label>
              <input
                id="launch-power"
                type="range"
                min={20}
                max={100}
                value={hud.powerPercent}
                onChange={(e) => engineRef.current?.setAim(hud.angleDeg, Number(e.target.value))}
                className="w-24 accent-[#B9A47A] sm:w-28"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowTrajectory((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded border border-[#23483A] bg-[#10251E] px-2.5 py-1.5 text-xs text-[#D3DED6] transition-colors hover:border-[#527563]"
            >
              {showTrajectory ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Trajectory</span>
            </button>

            <button
              type="button"
              disabled={!hud.canFire}
              onClick={() => engineRef.current?.launchProjectile()}
              className="rounded border border-[#A8C5B2]/50 bg-[#23483A] px-6 py-2 text-xs font-semibold tracking-[0.18em] text-[#F0F3ED] uppercase transition-colors hover:border-[#F0F3ED] hover:bg-[#2E5B4A] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              Launch
            </button>
          </div>
        </div>
      </div>

      {/* Pause Modal */}
      {hud.isPaused && !completion && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#071510]/85 px-4">
          <div className="w-full max-w-sm rounded-lg border border-[#23483A] bg-[#10251E] p-7 text-center">
            <p className="font-cinzel text-xs tracking-[0.28em] text-[#B9A47A]">SIEGE PAUSED</p>
            <h2 className="font-cinzel mt-2 text-2xl text-[#F0F3ED]">{chapter.title}</h2>
            <p className="mt-2 text-xs text-[#A8C5B2]">
              Drag near the trebuchet or use Arrow keys + Space to launch.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.setPaused(false)}
                className="w-full rounded bg-[#23483A] py-3 text-xs font-semibold tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A]"
              >
                Resume Siege
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full rounded border border-[#527563]/65 py-2.5 text-xs font-medium tracking-[0.14em] text-[#D3DED6] uppercase transition-colors hover:border-[#A8C5B2] hover:text-[#F0F3ED]"
              >
                Restart Chapter
              </button>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="w-full rounded border border-[#23483A] py-2.5 text-xs text-[#A8C5B2] transition-colors hover:text-[#F0F3ED]"
              >
                Audio & Graphics Settings
              </button>
              <button
                type="button"
                onClick={() => navigate('/campaign')}
                className="w-full rounded border border-[#23483A] py-2.5 text-xs text-[#A8C5B2] transition-colors hover:text-[#F0F3ED]"
              >
                Return to Campaign Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Chapter Results Overlay */}
      {completion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#071510]/90 p-4">
          <div className="my-auto w-full max-w-2xl rounded-lg border border-[#23483A] bg-[#10251E] p-7 sm:p-9">
            <div className="text-center">
              <p className="font-cinzel text-xs tracking-[0.28em] text-[#B9A47A]">
                {dynasty.name} · CHAPTER {chapter.code}
              </p>
              <h2 className="font-cinzel mt-2 text-3xl font-semibold tracking-wide text-[#F0F3ED] sm:text-4xl">
                {completion.victory ? 'CHAPTER COMPLETE' : 'MISSION FAILED'}
              </h2>
              <p className="mt-1 text-sm text-[#A8C5B2]">{chapter.title}</p>

              {/* Earned Stars */}
              <div className="mt-5 flex items-center justify-center gap-3">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-8 w-8 transition-transform ${
                      n <= completion.stars
                        ? 'scale-105 fill-[#B9A47A] text-[#B9A47A]'
                        : 'text-[#23483A]'
                    }`}
                  />
                ))}
              </div>
              {!completion.victory && (
                <p className="mt-2 text-xs text-[#D3DED6]/80">
                  Reach at least {chapter.starThresholds[0]}% structural destruction to clear this
                  fortress.
                </p>
              )}
            </div>

            {/* Key Siege Metrics */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-y border-[#23483A] py-5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">Final Score</p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[#F0F3ED] tabular-nums">
                  {completion.score.toLocaleString()}
                </p>
                {saveMeta?.newBestScore && (
                  <p className="text-[11px] text-[#B9A47A]">New Personal Best</p>
                )}
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">Destruction</p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[#F0F3ED] tabular-nums">
                  {completion.destructionPercent.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">Best Score</p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[#F0F3ED] tabular-nums">
                  {bestScoreForChapter.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  Projectiles Used
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[#D3DED6] tabular-nums">
                  {completion.projectilesUsed} / {completion.totalProjectilesAvailable}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  Chain Reactions
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[#D3DED6] tabular-nums">
                  {completion.chainReactions}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  Completion Time
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[#D3DED6] tabular-nums">
                  {Math.round(completion.completionSeconds)}s
                </p>
              </div>
            </div>

            {/* Calibrated Tactical Rubric Evaluation (Gemini Decision 1) */}
            <div className="mt-5 rounded border border-[#23483A] bg-[#071510]/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-[0.16em] text-[#B9A47A] uppercase">
                  Siege Commander Tactical Rubric
                </p>
                {assessment && (
                  <span className="text-[11px] text-[#A8C5B2] tabular-nums">
                    Calibrated Confidence: {Math.round(assessment.tacticalMastery.confidence * 100)}%
                  </span>
                )}
              </div>

              {assessmentLoading && (
                <p className="mt-2 text-xs text-[#A8C5B2]">
                  Evaluating structural impact efficiency and chain-reaction telemetry...
                </p>
              )}

              {assessmentError && (
                <p className="mt-2 text-xs text-[#A8C5B2]">{assessmentError}</p>
              )}

              {assessment && (
                <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-[#A8C5B2]">Mastery Standing</span>
                    <p className="mt-0.5 font-medium text-[#F0F3ED]">
                      {assessment.tacticalMastery.rankLabel.split(':')[0]} (
                      {assessment.tacticalMastery.score.toFixed(1)} /{' '}
                      {assessment.tacticalMastery.maxScore})
                    </p>
                  </div>
                  {assessment.siegeStyle && (
                    <div>
                      <span className="text-[#A8C5B2]">Siege Classification</span>
                      <p className="mt-0.5 font-medium text-[#F0F3ED]">
                        {STYLE_LABELS[assessment.siegeStyle.choice] ?? assessment.siegeStyle.choice}
                      </p>
                    </div>
                  )}
                  {assessment.structuralCascade && (
                    <div>
                      <span className="text-[#A8C5B2]">Foundation Cascade Impact</span>
                      <p className="mt-0.5 font-medium text-[#F0F3ED] tabular-nums">
                        {assessment.structuralCascade.detected ? 'Primary Driver' : 'Direct Impact'}{' '}
                        ({Math.round(assessment.structuralCascade.probability * 100)}%)
                      </p>
                    </div>
                  )}
                  {assessment.recommendedFocus && (
                    <div>
                      <span className="text-[#A8C5B2]">Tactical Focus</span>
                      <p className="mt-0.5 font-medium text-[#F0F3ED]">
                        {FOCUS_LABELS[assessment.recommendedFocus.choice] ??
                          assessment.recommendedFocus.choice}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {saveMeta?.newlyUnlockedChapter && (
              <p className="mt-4 text-center text-xs text-[#A8C5B2]">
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
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded bg-[#23483A] px-5 py-3 text-xs font-semibold tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A]"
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
                className="flex-1 rounded border border-[#527563]/70 px-5 py-3 text-xs font-medium tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:border-[#A8C5B2] hover:bg-[#19352B]"
              >
                REPLAY CHAPTER
              </button>

              <button
                type="button"
                onClick={() => navigate('/campaign')}
                className="flex-1 rounded border border-[#23483A] px-5 py-3 text-xs font-medium tracking-[0.16em] text-[#D3DED6] uppercase transition-colors hover:border-[#527563] hover:text-[#F0F3ED]"
              >
                RETURN TO CAMPAIGN
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
