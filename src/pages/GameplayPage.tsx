import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
import { ASSET_MANIFEST, getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { CHAPTERS, DYNASTIES, getChapterById, getDynastyById } from '../data/chapters';
import { LAUNCHER_ORDER, LAUNCHERS, LauncherId } from '../data/launchers';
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
  const setSelectedLauncher = useGameStore((s) => s.setSelectedLauncher);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SiegeEngine | null>(null);

  const [runNonce, setRunNonce] = useState(0);
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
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

  // Redirect back if player navigates directly to a locked chapter URL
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
        if (res.ok) {
          const data = await res.json();
          setAssessment(data as DecisionAssessmentResult);
        }
      } catch {
        // Optional rubric endpoint when server API key is not configured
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
    setDynastyConqueredTransition(null);

    const selectedBackdrop = useGameStore.getState().progress.selectedBackdropByChapter[chapter.id];
    const selectedLauncher = useGameStore.getState().progress.selectedLauncher;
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
          wallsDestroyed: result.wallsDestroyed,
          towersDestroyed: result.towersDestroyed,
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
      selectedLauncher,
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

  useEffect(() => {
    engineRef.current?.updateSettings(progress.settings);
  }, [progress.settings]);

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

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#071510] text-[#F0F3ED] select-none"
    >
      {/* Full-Viewport Isolated Canvas Arena */}
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />

        {/* TOP HUD BAR: Top-Left (Dynasty/Chapter), Top-Center (Score/Required + Destruction/Required), Top-Right (Ammo + Controls) */}
        <div className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex flex-wrap items-start justify-between gap-2.5 px-4 py-3 sm:px-6">
          {/* Top-Left: Dynasty name, Chapter number, Chapter title + Collapsible Objectives */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <div className="flex items-center gap-3 rounded border border-[#23483A] bg-[#071510]/90 px-3.5 py-2">
              <div>
                <p className="font-cinzel text-[10px] tracking-[0.22em] text-[#B9A47A]">
                  {dynasty.name}
                </p>
                <p className="font-manrope text-xs font-medium text-[#F0F3ED]">
                  Chapter {chapter.code} · {chapter.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setObjectivesOpen((v) => !v)}
                className="ml-1 inline-flex items-center gap-1 rounded border border-[#23483A] bg-[#10251E] px-2 py-1 text-[10px] tracking-wider text-[#A8C5B2] uppercase transition-colors hover:border-[#527563] hover:text-[#F0F3ED]"
              >
                <Target className="h-3 w-3 text-[#B9A47A]" />
                <span>Objectives</span>
                {objectivesOpen ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>

            {objectivesOpen && (
              <div className="w-72 rounded border border-[#23483A] bg-[#071510]/94 p-3 text-xs">
                <p className="mb-2 text-[10px] font-medium tracking-[0.16em] text-[#B9A47A] uppercase">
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
                              ? 'border-[#739B76] bg-[#739B76]/20 text-[#739B76]'
                              : 'border-[#527563]/60 text-transparent'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                        </span>
                        <span className={obj.completed ? 'text-[#F0F3ED]' : 'text-[#D3DED6]/85'}>
                          {obj.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] text-[#A8C5B2] tabular-nums">
                        {obj.progressText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Top-Center: Current Score / Required Score & Destruction % / Required Destruction % */}
          <div className="pointer-events-auto flex items-center gap-4 rounded border border-[#23483A] bg-[#071510]/90 px-4 py-2 text-xs sm:gap-5">
            <div>
              <span className="text-[10px] tracking-[0.14em] text-[#A8C5B2] uppercase">
                Score / Req
              </span>
              <p className="font-manrope text-sm font-semibold tabular-nums">
                <span
                  className={
                    hud.score >= hud.requiredScore ? 'text-[#739B76]' : 'text-[#F0F3ED]'
                  }
                >
                  {hud.score.toLocaleString()}
                </span>
                <span className="text-[#527563]"> / </span>
                <span className="text-[#A8C5B2]">{hud.requiredScore.toLocaleString()}</span>
              </p>
            </div>

            <div className="h-6 w-px bg-[#23483A]" />

            <div className="min-w-[140px]">
              <div className="flex items-center justify-between text-[10px] tracking-[0.12em] uppercase">
                <span className="text-[#A8C5B2]">Destruction</span>
                <span className="font-semibold tabular-nums">
                  <span
                    className={
                      hud.destructionPercent >= hud.requiredDestructionPercent
                        ? 'text-[#739B76]'
                        : 'text-[#F0F3ED]'
                    }
                  >
                    {Math.round(hud.destructionPercent)}%
                  </span>
                  <span className="text-[#527563]"> / {hud.requiredDestructionPercent}%</span>
                </span>
              </div>
              <div className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#10251E]">
                <div
                  style={{ width: `${Math.min(100, hud.destructionPercent)}%` }}
                  className={`h-full transition-all duration-150 ${
                    hud.destructionPercent >= hud.requiredDestructionPercent
                      ? 'bg-[#739B76]'
                      : 'bg-[#B9A47A]'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Top-Right: Remaining Projectiles, Pause, Restart, Sound, Fullscreen */}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded border border-[#23483A] bg-[#071510]/90 p-1.5">
            <div className="px-2.5 py-0.5 text-right">
              <p className="text-[9px] tracking-[0.14em] text-[#A8C5B2] uppercase">Shots</p>
              <p className="font-manrope text-xs font-semibold text-[#F0F3ED] tabular-nums">
                {hud.totalAmmoRemaining} left
              </p>
            </div>

            <div className="h-5 w-px bg-[#23483A]" />

            {canConcludeEarly && (
              <button
                type="button"
                onClick={() => engineRef.current?.concludeSiegeEarly()}
                className="mx-1 inline-flex items-center gap-1.5 rounded bg-[#23483A] px-2.5 py-1.5 text-[11px] font-medium text-[#F0F3ED] transition-colors hover:bg-[#2E5B4A]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#739B76]" />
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

      {/* BOTTOM HUD DOCK: Bottom-Left (Projectile Inventory), Bottom-Center (Angle/Power/Trajectory), Bottom-Right (LAUNCH) */}
      <div className="z-20 border-t border-[#23483A] bg-[#071510] px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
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
                    disabled={!unlocked || count <= 0 || hud.isFinished}
                    onClick={() => engineRef.current?.selectProjectile(pid)}
                    title={
                      unlocked
                        ? `${spec.name} (${spec.relativeMassLabel}, ${spec.impactMultiplier}× Impact): ${spec.physicalProfile}${spec.specialAbility ? ' — ' + spec.specialAbility : ''}`
                        : `${spec.name} — Unlocks at Chapter ${String(spec.unlockChapter).padStart(2, '0')}`
                    }
                    className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs transition-colors ${
                      !unlocked
                        ? 'cursor-not-allowed border-[#10251E] bg-[#0A1410] text-[#527563]/65'
                        : selected
                          ? 'border-[#B9A47A] bg-[#23483A] text-[#F0F3ED]'
                          : count > 0
                            ? 'border-[#23483A] bg-[#10251E] text-[#D3DED6] hover:border-[#527563]'
                            : 'cursor-not-allowed border-[#10251E] bg-[#0B1712] text-[#527563] opacity-55'
                    }`}
                  >
                    {unlocked ? (
                      <span
                        style={{ backgroundColor: spec.colorPrimary, borderColor: spec.colorRim }}
                        className="h-3 w-3 rounded-full border"
                      />
                    ) : (
                      <Lock className="h-3 w-3 text-[#527563]" />
                    )}
                    <span className="whitespace-nowrap">{spec.shortName}</span>
                    {unlocked ? (
                      <span className="font-semibold tabular-nums">×{count}</span>
                    ) : (
                      <span className="text-[10px] text-[#527563]">Ch.{spec.unlockChapter}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#A8C5B2]">
              <strong className="text-[#F0F3ED]">{selectedSpec.name}</strong> ·{' '}
              {selectedSpec.relativeMassLabel} · {selectedSpec.impactMultiplier}× Impact
              {selectedSpec.specialAbility ? (
                <span className="text-[#B9A47A]"> · Special Effect Active</span>
              ) : null}
            </p>
          </div>

          {/* Bottom-Center: Launcher, Angle, Power & Trajectory Preview */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1 rounded border border-[#23483A] bg-[#10251E] p-0.5">
              {LAUNCHER_ORDER.map((lid) => {
                const lSpec = LAUNCHERS[lid];
                const active = progress.selectedLauncher === lid;
                return (
                  <button
                    key={lid}
                    type="button"
                    disabled={hud.hasFiredFirstShot || hud.isFinished}
                    onClick={() => handleLauncherChange(lid)}
                    title={
                      hud.hasFiredFirstShot
                        ? 'Launcher locked after first shot'
                        : `${lSpec.name}: ${lSpec.tacticalStrength}`
                    }
                    className={`rounded px-2 py-1 text-[11px] transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#23483A] font-medium text-[#F0F3ED]'
                        : 'text-[#A8C5B2] hover:text-[#F0F3ED] disabled:opacity-50'
                    }`}
                  >
                    {lSpec.shortName}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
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

            <div className="flex items-center gap-2">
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
          </div>

          {/* Bottom-Right: Large LAUNCH button */}
          <button
            type="button"
            disabled={!hud.canFire}
            onClick={() => engineRef.current?.launchProjectile()}
            className="rounded border border-[#A8C5B2]/60 bg-[#23483A] px-8 py-2.5 text-sm font-semibold tracking-[0.2em] text-[#F0F3ED] uppercase transition-colors hover:border-[#F0F3ED] hover:bg-[#2E5B4A] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            LAUNCH
          </button>
        </div>
      </div>

      {/* Pause Modal */}
      {hud.isPaused && !completion && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#071510]/85 px-4">
          <div className="w-full max-w-sm rounded-lg border border-[#23483A] bg-[#10251E] p-7 text-center">
            <p className="font-cinzel text-xs tracking-[0.28em] text-[#B9A47A]">SIEGE PAUSED</p>
            <h2 className="font-cinzel mt-2 text-2xl text-[#F0F3ED]">{chapter.title}</h2>
            <p className="mt-2 text-xs text-[#A8C5B2]">
              Hover any castle component to inspect its structural health. Drag near the trebuchet or
              use Arrow keys + Space to fire.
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

      {/* Cinematic Chapter Results Overlay with Dynasty Artwork Background */}
      {completion && !dynastyConqueredTransition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#071510]/94 p-4">
          <div className="pointer-events-none fixed inset-0">
            <img
              src={activeBackdrop.backdrop}
              alt={activeBackdrop.alt}
              referrerPolicy="no-referrer"
              style={{ objectPosition: `50% ${Math.round((activeBackdrop.cropY ?? 0.5) * 100)}%` }}
              className="h-full w-full object-cover opacity-24"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071510] via-[#071510]/82 to-[#071510]/90" />
          </div>

          <div className="relative z-10 my-auto w-full max-w-2xl rounded-lg border border-[#23483A] bg-[#10251E]/95 p-7 sm:p-9">
            <div className="text-center">
              <p className="font-cinzel text-xs tracking-[0.28em] text-[#B9A47A]">
                {completion.victory
                  ? `${dynasty.name} · CHAPTER ${chapter.code}`
                  : 'THE FORTRESS STILL STANDS'}
              </p>
              <h2 className="font-cinzel mt-2 text-3xl font-semibold tracking-wide text-[#F0F3ED] sm:text-4xl">
                {completion.victory ? 'CHAPTER COMPLETE' : 'MISSION FAILED'}
              </h2>
              <p className="mt-1 text-sm text-[#A8C5B2]">{chapter.title}</p>

              {/* Three-star rating */}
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
            </div>

            {/* Failure Diagnostics: Exact Incomplete Objectives */}
            {!completion.victory && completion.incompleteReasons.length > 0 && (
              <div className="mt-5 rounded border border-[#A94B43]/60 bg-[#071510]/80 p-4 text-xs">
                <p className="font-medium tracking-[0.14em] text-[#C28D52] uppercase">
                  Incomplete Objectives
                </p>
                <ul className="mt-2 space-y-1 text-[#D3DED6]">
                  {completion.incompleteReasons.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Complete Siege Metrics */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-y border-[#23483A] py-5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  {completion.victory ? 'Final Score' : 'Achieved Score'}
                </p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[#F0F3ED] tabular-nums">
                  {completion.score.toLocaleString()}
                </p>
                <p className="text-[11px] text-[#A8C5B2] tabular-nums">
                  Required: {completion.requiredScore.toLocaleString()}
                  {saveMeta?.newBestScore ? ' · New Best' : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  Destruction Achieved
                </p>
                <p className="font-manrope mt-1 text-xl font-semibold text-[#F0F3ED] tabular-nums">
                  {completion.destructionPercent.toFixed(1)}%
                </p>
                <p className="text-[11px] text-[#A8C5B2] tabular-nums">
                  Required: {completion.requiredDestructionPercent}%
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
                  Walls Destroyed
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[#D3DED6] tabular-nums">
                  {completion.wallsDestroyed}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  Towers Destroyed
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[#D3DED6] tabular-nums">
                  {completion.towersDestroyed}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-[#A8C5B2] uppercase">
                  Projectiles Used / Left
                </p>
                <p className="font-manrope mt-1 text-base font-medium text-[#D3DED6] tabular-nums">
                  {completion.projectilesUsed} used · {completion.remainingProjectiles} left
                </p>
              </div>
            </div>

            {completion.victory && (
              <p className="mt-3 text-center text-[11px] text-[#A8C5B2] tabular-nums">
                Gameplay Score: {completion.gameplayScore.toLocaleString()} + Completion Bonus:{' '}
                +{completion.completionBonus.toLocaleString()} + Unused Ordnance Bonus:{' '}
                +{completion.unusedProjectileBonus.toLocaleString()}
              </p>
            )}

            {/* Optional Calibrated Tactical Rubric Evaluation when server key is active */}
            {(assessmentLoading || assessment) && (
              <div className="mt-4 rounded border border-[#23483A] bg-[#071510]/70 p-3.5 text-xs">
                <p className="text-[10px] font-medium tracking-[0.16em] text-[#B9A47A] uppercase">
                  Siege Commander Tactical Rubric
                </p>
                {assessmentLoading ? (
                  <p className="mt-1.5 text-[#A8C5B2]">Evaluating structural cascade telemetry...</p>
                ) : (
                  assessment && (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <span className="text-[#A8C5B2]">Mastery: </span>
                        <span className="text-[#F0F3ED]">
                          {assessment.tacticalMastery.rankLabel.split(':')[0]}
                        </span>
                      </div>
                      {assessment.siegeStyle && (
                        <div>
                          <span className="text-[#A8C5B2]">Style: </span>
                          <span className="text-[#F0F3ED]">
                            {STYLE_LABELS[assessment.siegeStyle.choice] ??
                              assessment.siegeStyle.choice}
                          </span>
                        </div>
                      )}
                      {assessment.recommendedFocus && (
                        <div className="sm:col-span-2">
                          <span className="text-[#A8C5B2]">Next Focus: </span>
                          <span className="text-[#F0F3ED]">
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
              <p className="mt-4 text-center text-xs text-[#739B76]">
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
                {completion.victory ? 'REPLAY CHAPTER' : 'RETRY CHAPTER'}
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

      {/* Cinematic DYNASTY CONQUERED Transition Screen */}
      {dynastyConqueredTransition && nextDynastyObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B08] px-6 text-center">
          <div className="pointer-events-none fixed inset-0">
            <img
              src={ASSET_MANIFEST.dynasties[dynasty.id].backdrop}
              alt={ASSET_MANIFEST.dynasties[dynasty.id].alt}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071510] via-[#071510]/75 to-[#071510]/85" />
          </div>

          <div className="relative z-10 max-w-2xl">
            <Crown className="mx-auto h-10 w-10 text-[#B9A47A]" />
            <p className="font-cinzel mt-4 text-xs tracking-[0.34em] text-[#B9A47A]">
              {dynasty.numeral} COMPLETE
            </p>
            <h2 className="font-cinzel mt-3 text-4xl font-semibold tracking-[0.08em] text-[#F0F3ED] sm:text-5xl">
              DYNASTY CONQUERED
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#D3DED6]/90">
              {dynasty.name} has fallen. Your campaign chronicle has been saved before advancing
              into the next territory.
            </p>
            <p className="font-cinzel mt-7 text-xs tracking-[0.28em] text-[#A8C5B2]">
              NEXT TERRITORY: {nextDynastyObj.name}
            </p>
            <button
              type="button"
              onClick={() => proceedToNextDynasty(nextDynastyObj.id)}
              className="mt-8 inline-flex items-center gap-3 rounded border border-[#A8C5B2]/55 bg-[#23483A] px-8 py-3.5 text-xs font-semibold tracking-[0.2em] text-[#F0F3ED] uppercase transition-colors hover:border-[#F0F3ED] hover:bg-[#2E5B4A]"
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
