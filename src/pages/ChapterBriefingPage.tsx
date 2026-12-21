import { useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Crosshair, Lock, Star, Wind } from 'lucide-react';
import { getBackdropImageStyle, getChapterBackdrop, getDynastyGallery } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { Castle3DViewer } from '../components/Castle3DViewer';
import { TopNav } from '../components/TopNav';
import { CHAPTERS, getChapterById, getDynastyById } from '../data/campaign';
import { LAUNCHER_ORDER, LAUNCHERS } from '../data/launchers';
import { PROJECTILES, PROJECTILE_ORDER } from '../data/projectiles';
import { isChapterUnlocked, useGameStore } from '../store/useGameStore';

export function ChapterBriefingPage() {
  const { chapterId } = useParams<{ chapterId: string }>();
  const navigate = useNavigate();
  const parsedChapterId =
    chapterId && /^[1-9]\d*$/.test(chapterId) ? Number.parseInt(chapterId, 10) : NaN;
  const isValidRouteId = Number.isInteger(parsedChapterId) && parsedChapterId >= 1 && parsedChapterId <= CHAPTERS.length;
  const chapter = getChapterById(isValidRouteId ? parsedChapterId : 1);
  const dynasty = getDynastyById(chapter.dynastyId);
  const progress = useGameStore((s) => s.progress);
  const setChapterBackdrop = useGameStore((s) => s.setChapterBackdrop);
  const setSelectedLauncher = useGameStore((s) => s.setSelectedLauncher);

  const unlocked = isValidRouteId && isChapterUnlocked(progress, chapter.id);
  const bestScore = progress.bestScoresByChapter[chapter.id] ?? 0;
  const earnedStars = progress.starsByChapter[chapter.id] ?? 0;
  const selectedSrc = progress.selectedBackdropByChapter[chapter.id];
  const chapterBackdrop = getChapterBackdrop(chapter.id, chapter.dynastyId, selectedSrc);
  const dynastyGallery = getDynastyGallery(chapter.dynastyId);

  useEffect(() => {
    if (!unlocked) return;
    soundEngine.syncSettings(progress.settings);
    soundEngine.startAmbience(dynasty.audioProfile);
  }, [dynasty.audioProfile, progress.settings, unlocked]);

  if (!isValidRouteId || !unlocked) {
    return <Navigate to="/campaign" replace />;
  }

  const availableProjectiles = PROJECTILE_ORDER.filter((pid) => (chapter.ammo[pid] ?? 0) > 0);
  const totalShots = availableProjectiles.reduce((sum, pid) => sum + (chapter.ammo[pid] ?? 0), 0);

  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="relative min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav />

      {/* Subtle blurred-free tinted backdrop banner */}
      <div className="pointer-events-none fixed inset-0">
        <img
          src={chapterBackdrop.backdrop}
          alt={chapterBackdrop.alt}
          referrerPolicy="no-referrer"
          style={{
            ...getBackdropImageStyle(chapterBackdrop),
            opacity: Math.min(0.24, chapterBackdrop.uiOpacity ?? 0.22),
          }}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg)]/88 via-[var(--bg)]/84 to-[var(--bg)]" />
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto max-w-[1280px] px-6 pt-24 pb-12 lg:px-10 focus:outline-none"
      >
        {/* Breadcrumb & Return */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/campaign')}
            className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.14em] text-[var(--text-muted)] uppercase transition-colors hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Map</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-cinzel font-semibold tracking-[0.2em] text-[var(--accent-2-ink)]">{dynasty.name}</span>
            <span aria-hidden="true">·</span>
            <span>Chapter {chapter.code}</span>
            <span aria-hidden="true">·</span>
            <span>{chapter.difficulty}</span>
          </div>
        </div>

        {/* Two-column balanced mission briefing split */}
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left: Interactive 3D Architectural Reconnaissance Viewer */}
          <div className="flex flex-col lg:col-span-7">
            <Castle3DViewer chapter={chapter} className="min-h-[380px] flex-1 lg:min-h-[520px]" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>Drag to orbit architectural model · Scroll to zoom · Use layer slider to inspect load-bearing structure</span>
              {chapter.windForce !== 0 && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text)]">
                  <Wind className="h-3.5 w-3.5 text-[var(--accent-2-ink)]" />
                  <span>
                    {chapter.windForce < 0 ? 'Headwind' : 'Tailwind'} Present (
                    {Math.abs(Math.round(chapter.windForce * 100000))} kn)
                  </span>
                </span>
              )}
            </div>

            {/* Siege Launcher Type Selector (featuring /public/launcher.jpg) */}
            <div className="mt-4 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--accent-2-ink)] uppercase">
                    Siege Launcher Engine
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Active Launcher:{' '}
                    <strong className="text-[var(--text)]">
                      {LAUNCHERS[progress.selectedLauncher].name}
                    </strong>
                  </p>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {LAUNCHERS[progress.selectedLauncher].tacticalStrength}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {LAUNCHER_ORDER.map((lid) => {
                  const spec = LAUNCHERS[lid];
                  const isActive = progress.selectedLauncher === lid;
                  return (
                    <button
                      key={lid}
                      type="button"
                      onClick={() => setSelectedLauncher(lid)}
                      className={`group relative overflow-hidden rounded border text-left transition-all ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--bg)] ring-1 ring-[var(--accent)]'
                          : 'border-[var(--panel-border)] bg-[var(--bg)]/65 hover:border-[var(--accent)]'
                      }`}
                    >
                      {spec.previewImage && (
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--panel)]">
                          <img
                            src={spec.previewImage}
                            alt={spec.previewAlt}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                      )}
                      <div className="p-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-semibold text-[var(--text)]">{spec.name}</p>
                          {isActive && (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--bg)]">
                              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{spec.subtitle}</p>
                        <p className="mt-1 text-[10px] font-medium text-[var(--accent)] tabular-nums">
                          {spec.velocityMultiplier.toFixed(2)}× Muzzle Velocity
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynasty & Castle Arena Background Selector */}
            <div className="mt-4 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--accent-2-ink)] uppercase">
                    Battlefield Backdrop · {chapterBackdrop.dynastyName}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Selected Castle: <strong className="text-[var(--text)]">{chapterBackdrop.castleName}</strong>
                  </p>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Choose castle vista for siege arena
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {dynastyGallery.map((item) => {
                  const isActive = chapterBackdrop.backdrop === item.src;
                  return (
                    <button
                      key={item.src}
                      type="button"
                      onClick={() => setChapterBackdrop(chapter.id, item.src)}
                      className={`group relative overflow-hidden rounded border text-left transition-all ${
                        isActive
                          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                          : 'border-[var(--panel-border)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--bg)]">
                        <img
                          src={item.src}
                          alt={item.alt}
                          referrerPolicy="no-referrer"
                          style={getBackdropImageStyle(item)}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--text)]/45 via-transparent to-transparent" />
                        {isActive && (
                          <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--bg)]">
                            <Check className="h-3 w-3 stroke-[2.5]" />
                          </span>
                        )}
                      </div>
                      <div className="bg-[var(--bg)]/92 px-2.5 py-1.5">
                        <p className="truncate text-[11px] font-medium text-[var(--text)]">
                          {item.castleName}
                        </p>
                        <p className="truncate text-[10px] text-[var(--text-muted)]">{item.dynastyName}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Mission Parameters, Ordnance Loadout & Primary Action */}
          <div className="flex flex-col justify-between rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/95 p-6 shadow-sm sm:p-8 lg:col-span-5">
            <div>
              <p className="font-cinzel text-xs font-semibold tracking-[0.24em] text-[var(--accent-2-ink)]">
                CHAPTER {chapter.code} · {chapter.roman}
              </p>
              <h1 className="font-cinzel mt-2 text-3xl font-semibold text-[var(--text)]">
                {chapter.title}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{chapter.subtitle}</p>

              {/* Record & Star Thresholds */}
              <div className="mt-6 grid grid-cols-2 gap-4 border-y border-[var(--panel-border)]/70 py-4">
                <div>
                  <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    Previous Best
                  </p>
                  <p className="font-manrope mt-1 text-xl font-semibold text-[var(--text)] tabular-nums">
                    {bestScore > 0 ? bestScore.toLocaleString() : 'Unclaimed'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    Earned Stars
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-4 w-4 ${
                          n <= earnedStars
                            ? 'fill-[var(--accent-2)] text-[var(--accent-2)]'
                            : 'text-[var(--text-muted)]/45'
                        }`}
                      />
                    ))}
                    <span className="ml-1 text-xs font-medium text-[var(--text)] tabular-nums">{earnedStars}/3</span>
                  </div>
                </div>
              </div>

              {/* Mission Objective & Mandatory Passing Rules */}
              <div className="mt-5">
                <h2 className="text-xs font-semibold tracking-[0.16em] text-[var(--text-muted)] uppercase">
                  Mandatory Mission Objectives
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">
                  {chapter.objectiveText}
                </p>
                <div className="mt-3 space-y-1.5 rounded border border-[var(--panel-border)]/75 bg-[var(--bg)]/75 p-3 text-xs text-[var(--text-muted)]">
                  <p className="tabular-nums">
                    • Reach <strong className="text-[var(--text)]">{chapter.requiredScore.toLocaleString()}</strong> Siege Score
                  </p>
                  <p className="tabular-nums">
                    • Achieve <strong className="text-[var(--text)]">{chapter.requiredDestructionPercent}%</strong> Structural Destruction
                  </p>
                  {chapter.specialObjectives.map((obj) => (
                    <p key={obj.id}>
                      • <strong className="text-[var(--text)]">{obj.label}</strong>
                    </p>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-[var(--text-muted)] tabular-nums">
                  Stars: 1★ Objectives Met · 2★ {Math.max(85, chapter.requiredDestructionPercent + 5)}%+ · 3★ 95%+ & {chapter.advancedScoreTarget.toLocaleString()}+ Score
                </p>
              </div>

              {/* Available Ordnance (Physical Properties vs Fictional Special Effects) */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold tracking-[0.16em] text-[var(--text-muted)] uppercase">
                    Available Projectiles
                  </h2>
                  <span className="text-xs font-medium text-[var(--text)] tabular-nums">{totalShots} Total Shots</span>
                </div>

                <div className="mt-3 space-y-2.5">
                  {availableProjectiles.map((pid) => {
                    const spec = PROJECTILES[pid];
                    const count = chapter.ammo[pid] ?? 0;
                    return (
                      <div
                        key={pid}
                        className="flex items-start justify-between gap-3 rounded border border-[var(--panel-border)]/75 bg-[var(--bg)]/75 px-3.5 py-2.5"
                      >
                        <div className="flex items-start gap-3">
                          <span
                            style={{ backgroundColor: spec.colorPrimary, borderColor: spec.colorRim }}
                            className="mt-1 h-4 w-4 shrink-0 rounded-full border"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs font-semibold text-[var(--text)]">{spec.name}</p>
                              <span className="text-[10px] text-[var(--text-muted)]">
                                {spec.relativeMassLabel} · {spec.impactMultiplier}× Impact
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                              {spec.physicalProfile}
                            </p>
                            {spec.specialAbility && (
                              <p className="mt-0.5 text-[11px] font-medium leading-snug text-[var(--danger)]">
                                {spec.specialAbility}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-manrope text-sm font-semibold text-[var(--text)] tabular-nums">
                          ×{count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-7 flex flex-col gap-3 pt-4 sm:flex-row">
              {unlocked ? (
                <button
                  type="button"
                  onClick={() => navigate(`/chapter/${chapter.id}/play`)}
                  className="inline-flex flex-1 items-center justify-center gap-2.5 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-6 py-3.5 text-xs font-semibold tracking-[0.18em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                >
                  <Crosshair className="h-4 w-4 text-[var(--bg)]" />
                  <span>BEGIN CHAPTER</span>
                </button>
              ) : (
                <div className="flex flex-1 items-center justify-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--bg)]/80 px-5 py-3.5 text-xs text-[var(--text-muted)]">
                  <Lock className="h-4 w-4 text-[var(--text-muted)]" />
                  <span>Complete previous chapter to unlock</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate('/campaign')}
                className="rounded border border-[var(--panel-border)] bg-[var(--bg)]/85 px-5 py-3.5 text-xs font-semibold tracking-[0.15em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)] whitespace-nowrap"
              >
                RETURN TO MAP
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
