import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Play, Star, Crown } from 'lucide-react';
import { ASSET_MANIFEST, DynastyKey, getBackdropImageStyle, getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { TopNav } from '../components/TopNav';
import { CHAPTERS, ChapterDefinition, DYNASTIES } from '../data/campaign';
import {
  getTotalStars,
  isCampaignComplete,
  isChapterUnlocked,
  isDynastyUnlocked,
  useGameStore,
} from '../store/useGameStore';

function CastleMarkerIcon({
  variant,
  state,
}: {
  variant: ChapterDefinition['markerVariant'];
  state: 'completed' | 'current' | 'unlocked' | 'locked';
}) {
  const strokeColor =
    state === 'completed'
      ? '#7D5214'
      : state === 'current'
        ? '#F3E9D2'
        : state === 'unlocked'
          ? '#2B1D14'
          : '#6B5440';
  const fillColor =
    state === 'completed'
      ? '#E8D9B5'
      : state === 'current'
        ? '#B3282D'
        : state === 'unlocked'
          ? '#F3E9D2'
          : '#DECDA8';

  if (variant === 'palace' || variant === 'citadel') {
    return (
      <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M8 40V22h6v-8l4-6 4 6v4h4v-4l4-6 4 6v8h6v18H8Z"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M20 40v-9a4 4 0 0 1 8 0v9" stroke={strokeColor} strokeWidth="1.8" />
        <path d="M24 8v6M24 8l5 2-5 2" stroke="#C8923A" strokeWidth="1.6" />
      </svg>
    );
  }

  if (variant === 'tower') {
    return (
      <svg width="42" height="44" viewBox="0 0 44 46" fill="none" aria-hidden="true">
        <path
          d="M14 40V14h-2V9h4v3h4V9h4v3h4V9h4v5h-2v26H14Z"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="19" y="20" width="6" height="8" rx="3" stroke={strokeColor} strokeWidth="1.6" />
      </svg>
    );
  }

  if (variant === 'bridge') {
    return (
      <svg width="46" height="42" viewBox="0 0 48 44" fill="none" aria-hidden="true">
        <path
          d="M6 36V18h7v7h22v-7h7v18h-8a6 6 0 0 0-12 0h-4a6 6 0 0 0-12 0H6Z"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path
        d="M9 38V17h5v-5h4v3h8v-3h4v5h5v21H9Z"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M18 38v-8a4 4 0 0 1 8 0v8" stroke={strokeColor} strokeWidth="1.8" />
    </svg>
  );
}

export function CampaignMapPage() {
  const navigate = useNavigate();
  const progress = useGameStore((s) => s.progress);
  const [selectedDynasty, setSelectedDynasty] = useState<DynastyKey | 'all'>('all');
  const [hoveredChapter, setHoveredChapter] = useState<ChapterDefinition | null>(null);

  const totalStars = getTotalStars(progress);
  const campaignCompleted = isCampaignComplete(progress);

  // Exact SVG progress overlays hugging the winding highway inside /map.png
  const pathSegments = useMemo(() => {
    const roadCurves: Record<number, string> = {
      1: 'M 15 89 C 24 89, 22 72, 13 66 C 11 63, 14 60, 17 60',
      2: 'M 17 60 C 23 60, 26 73, 33 68',
      3: 'M 33 68 C 36 62, 24 55, 26 48',
      4: 'M 26 48 C 24 41, 29 36, 27 30',
      5: 'M 27 30 C 24 23, 29 18, 34 18',
      6: 'M 34 18 C 41 18, 41 31, 46 31',
      7: 'M 46 31 Q 53 35 60 33',
      8: 'M 60 33 C 65 32, 63 17, 68 17',
      9: 'M 68 17 C 74 17, 67 50, 75 50',
      10: 'M 75 50 C 82 50, 78 27, 85 27',
      11: 'M 85 27 C 90 27, 86 46, 92 44',
    };
    const segs: Array<{
      id: string;
      d: string;
      unlocked: boolean;
      completed: boolean;
    }> = [
      {
        id: 'entry-1',
        d: 'M 0 74 Q 12 74, 15 89',
        unlocked: true,
        completed: progress.completedChapters.includes(1),
      },
    ];
    for (let i = 0; i < CHAPTERS.length - 1; i++) {
      const a = CHAPTERS[i];
      const b = CHAPTERS[i + 1];
      segs.push({
        id: `${a.id}-${b.id}`,
        d:
          roadCurves[a.id] ??
          `M ${a.mapPosition.x} ${a.mapPosition.y} L ${b.mapPosition.x} ${b.mapPosition.y}`,
        unlocked: isChapterUnlocked(progress, b.id),
        completed: progress.completedChapters.includes(a.id),
      });
    }
    return segs;
  }, [progress]);

  const handleOpenChapter = (chapter: ChapterDefinition) => {
    if (!isChapterUnlocked(progress, chapter.id)) return;
    soundEngine.startAmbience(chapter.dynastyId);
    // Show dynasty cinematic introduction automatically the first time entering a newly reached dynasty
    if (
      chapter.id === DYNASTIES.find((d) => d.id === chapter.dynastyId)?.chapterIds[0] &&
      !progress.seenDynastyIntros.includes(chapter.dynastyId)
    ) {
      navigate(`/dynasty/${chapter.dynastyId}/intro`);
      return;
    }
    navigate(`/chapter/${chapter.id}/briefing`);
  };

  const activePreview =
    hoveredChapter ??
    CHAPTERS.find((c) => c.id === progress.currentChapter) ??
    CHAPTERS[0];

  const activeDynastyInfo = DYNASTIES.find((d) => d.id === activePreview.dynastyId) ?? DYNASTIES[0];
  const activeBackdrop = getChapterBackdrop(
    activePreview.id,
    activePreview.dynastyId,
    progress.selectedBackdropByChapter[activePreview.id],
  );

  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[1280px] px-4 pt-22 pb-10 sm:px-6 lg:px-10 focus:outline-none"
      >
        {/* Compact Editorial Header Row */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[var(--panel-border)]/70 pb-4 lg:flex-row lg:items-end">
          <div>
            <p className="font-cinzel text-xs font-semibold tracking-[0.28em] text-[var(--accent-2-ink)]">
              REALM CAMPAIGN ATLAS
            </p>
            <h1 className="font-manrope mt-1 text-2xl font-light tracking-tight text-[var(--text)] sm:text-3xl">
              Four Dynasties · Twelve Fortresses
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
            <span className="tabular-nums">
              Completed: <strong className="text-[var(--text)]">{progress.completedChapters.length}/12</strong>
            </span>
            <span className="text-[var(--panel-border)]">·</span>
            <span className="tabular-nums">
              Stars Earned: <strong className="text-[var(--accent-2-ink)]">{totalStars}/36</strong>
            </span>
            {campaignCompleted && (
              <>
                <span className="text-[var(--panel-border)]">·</span>
                <button
                  type="button"
                  onClick={() => navigate('/ending')}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Crown className="h-3.5 w-3.5 text-[var(--accent-2)]" />
                  <span>View Campaign Finale</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dynasty Filter & Intro Replay Controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded border border-[var(--panel-border)] bg-[var(--panel)] p-1">
            <button
              type="button"
              onClick={() => setSelectedDynasty('all')}
              className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedDynasty === 'all'
                  ? 'border-[var(--panel-border)] bg-[var(--accent)] text-[var(--bg)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              All Dynasties
            </button>
            {DYNASTIES.map((dyn) => {
              const unlocked = isDynastyUnlocked(progress, dyn.id);
              return (
                <button
                  key={dyn.id}
                  type="button"
                  onClick={() => setSelectedDynasty(dyn.id)}
                  className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedDynasty === dyn.id
                      ? 'border-[var(--panel-border)] bg-[var(--accent)] text-[var(--bg)]'
                      : unlocked
                        ? 'border-transparent text-[var(--text)] hover:text-[var(--accent)]'
                        : 'border-transparent text-[var(--text-muted)]/75 hover:text-[var(--text-muted)]'
                  }`}
                >
                  {dyn.numeral}: {dyn.name.replace('THE ', '').replace(' DYNASTY', '')}
                </button>
              );
            })}
          </div>

          {selectedDynasty !== 'all' && isDynastyUnlocked(progress, selectedDynasty) && (
            <button
              type="button"
              onClick={() => navigate(`/dynasty/${selectedDynasty}/intro`)}
              className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Play className="h-3.5 w-3.5 text-[var(--bg)]" />
              <span>Watch Dynasty Intro</span>
            </button>
          )}
        </div>

        {/* Interactive 4:3 Campaign Progression Map */}
        <div className="relative mx-auto aspect-[4/3] w-full max-w-[920px] overflow-hidden rounded-lg border-2 border-[var(--panel-border)] bg-[var(--panel)] shadow-[0_20px_50px_rgba(43,29,20,0.18)]">
          <img
            src={ASSET_MANIFEST.campaign.realmMap}
            alt={ASSET_MANIFEST.campaign.realmMapAlt}
            referrerPolicy="no-referrer"
            style={getBackdropImageStyle(ASSET_MANIFEST.campaign)}
            className="h-full w-full object-cover object-center"
          />

          {/* Subtle warm parchment edge vignette */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(227,208,165,0.48)_100%)]" />

          {/* SVG Progress Trace Hugging the Painted Road */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Winding campaign road progress highlights */}
            {pathSegments.map((seg) => (
              <g key={seg.id}>
                <path
                  d={seg.d}
                  fill="none"
                  stroke={seg.completed || seg.unlocked ? 'rgba(43, 29, 20, 0.42)' : 'rgba(43, 29, 20, 0.22)'}
                  strokeWidth="0.95"
                  strokeLinecap="round"
                />
                <path
                  d={seg.d}
                  fill="none"
                  stroke={
                    seg.completed
                      ? '#B3282D'
                      : seg.unlocked
                        ? '#C8923A'
                        : 'rgba(107, 84, 64, 0.35)'
                  }
                  strokeWidth={seg.completed || seg.unlocked ? '0.52' : '0.28'}
                  strokeDasharray={seg.unlocked ? '1.3 0.9' : '0.7 1.3'}
                  className={seg.unlocked ? 'animate-path-flow' : ''}
                />
              </g>
            ))}

            {/* Dotted frontier spur toward the Upcoming More Dynasty bastion */}
            <path
              d="M 92 44 C 98 44, 97 31, 95 24"
              fill="none"
              stroke="rgba(179, 40, 45, 0.45)"
              strokeWidth="0.35"
              strokeDasharray="0.9 1.1"
            />
          </svg>

          {/* Compact Dynasty Progress Badges (positioned on clear stone margins without overlapping map headings) */}
          {DYNASTIES.map((dyn) => {
            const dimmed = selectedDynasty !== 'all' && selectedDynasty !== dyn.id;
            const unlocked = isDynastyUnlocked(progress, dyn.id);
            const dynCompleted = dyn.chapterIds.filter((id) =>
              progress.completedChapters.includes(id),
            ).length;
            return (
              <button
                key={dyn.id}
                type="button"
                onClick={() => setSelectedDynasty(selectedDynasty === dyn.id ? 'all' : dyn.id)}
                style={{
                  left: `${dyn.mapRegionLabelPos.x}%`,
                  top: `${dyn.mapRegionLabelPos.y}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-center shadow-md backdrop-blur-[2px] transition-all ${
                  selectedDynasty === dyn.id
                    ? 'border-[var(--panel-border)] bg-[var(--accent)] text-[var(--bg)]'
                    : 'border-[var(--panel-border)] bg-[var(--panel)]/94 text-[var(--text)] hover:bg-[var(--accent)] hover:text-[var(--bg)]'
                } ${dimmed ? 'opacity-30' : unlocked ? 'opacity-95' : 'opacity-75'}`}
              >
                <span className="font-cinzel block text-[9px] font-semibold tracking-[0.2em] sm:text-[10px]">
                  {dyn.numeral} · {dynCompleted}/3
                </span>
              </button>
            );
          })}

          {/* 12 Castle-Shaped Interactive Chapter Markers */}
          {CHAPTERS.map((chapter) => {
            const completed = progress.completedChapters.includes(chapter.id);
            const unlocked = isChapterUnlocked(progress, chapter.id);
            const isCurrent = unlocked && !completed && chapter.id === progress.currentChapter;
            const stars = progress.starsByChapter[chapter.id] ?? 0;

            const state: 'completed' | 'current' | 'unlocked' | 'locked' = completed
              ? 'completed'
              : isCurrent
                ? 'current'
                : unlocked
                  ? 'unlocked'
                  : 'locked';

            const dimmed = selectedDynasty !== 'all' && selectedDynasty !== chapter.dynastyId;

            return (
              <button
                key={chapter.id}
                type="button"
                disabled={!unlocked}
                onMouseEnter={() => setHoveredChapter(chapter)}
                onFocus={() => setHoveredChapter(chapter)}
                onClick={() => handleOpenChapter(chapter)}
                style={{
                  left: `${chapter.mapPosition.x}%`,
                  top: `${chapter.mapPosition.y}%`,
                }}
                aria-label={`Chapter ${chapter.code}: ${chapter.title} (${state})`}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-200 focus:outline-none ${
                  dimmed ? 'opacity-25' : ''
                } ${
                  unlocked
                    ? 'cursor-pointer hover:z-30 hover:scale-110'
                    : 'cursor-not-allowed grayscale opacity-75'
                }`}
              >
                <div
                  className={`relative flex items-center justify-center rounded-full p-1.5 shadow-[0_6px_16px_rgba(43,29,20,0.28)] transition-shadow ${
                    state === 'current'
                      ? 'bg-[var(--accent)] ring-2 ring-[var(--panel-border)] ring-offset-2 ring-offset-[var(--bg)] shadow-[0_0_20px_rgba(179,40,45,0.45)]'
                      : state === 'completed'
                        ? 'ring-2 ring-[var(--accent-2)] bg-[var(--panel)]'
                        : 'ring-1 ring-[var(--panel-border)] bg-[var(--bg)]/92'
                  }`}
                >
                  <CastleMarkerIcon variant={chapter.markerVariant} state={state} />

                  {/* Chapter Number Plaque */}
                  <span
                    className={`absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-sm border px-1 text-[10px] font-semibold tabular-nums ${
                      state === 'completed'
                        ? 'border-[var(--panel-border)] bg-[var(--accent-2)] text-[var(--text)]'
                        : state === 'current'
                          ? 'border-[var(--panel-border)] bg-[var(--accent)] text-[var(--bg)]'
                          : state === 'unlocked'
                            ? 'border-[var(--panel-border)] bg-[var(--panel)] text-[var(--text)]'
                            : 'border-[var(--panel-border)]/50 bg-[var(--panel)]/85 text-[var(--text-muted)]'
                    }`}
                  >
                    {chapter.code}
                  </span>

                  {/* Lock indicator for locked fortresses */}
                  {state === 'locked' && (
                    <span className="absolute -bottom-1 right-0 rounded-full border border-[var(--panel-border)] bg-[var(--panel)] p-0.5 text-[var(--text-muted)]">
                      <Lock className="h-3 w-3" />
                    </span>
                  )}
                </div>

                {/* Star rating row directly beneath marker */}
                {unlocked && (
                  <div className="mt-1 flex items-center gap-0.5 rounded border border-[var(--panel-border)]/70 bg-[var(--bg)]/92 px-1.5 py-0.5 shadow-sm">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-2.5 w-2.5 ${
                          n <= stars
                            ? 'fill-[var(--accent-2)] text-[var(--accent-2)]'
                            : 'text-[var(--text-muted)]/45'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Fortress Reconnaissance Bar below the Map */}
        <div className="mx-auto mt-5 flex max-w-[920px] flex-col justify-between gap-5 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5 shadow-sm md:flex-row md:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded border border-[var(--panel-border)] bg-[var(--bg)] sm:w-48">
              <img
                src={activeBackdrop.backdrop}
                alt={activeBackdrop.alt}
                referrerPolicy="no-referrer"
                style={getBackdropImageStyle(activeBackdrop)}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--text)]/90 via-[var(--text)]/55 to-transparent px-2 py-1">
                <p className="truncate text-[10px] font-medium text-[var(--bg)]">
                  {activeBackdrop.castleName}
                </p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-cinzel font-semibold tracking-[0.18em] text-[var(--accent-2-ink)]">
                  {activeDynastyInfo.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>Chapter {activePreview.code}</span>
                <span aria-hidden="true">·</span>
                <span>{activePreview.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Best Score: {(progress.bestScoresByChapter[activePreview.id] ?? 0).toLocaleString()}
                </span>
              </div>
              <h2 className="font-cinzel text-xl text-[var(--text)]">{activePreview.title}</h2>
              <p className="max-w-2xl text-sm text-[var(--text-muted)]">{activePreview.objectiveText}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isChapterUnlocked(progress, activePreview.id) ? (
              <button
                type="button"
                onClick={() => handleOpenChapter(activePreview)}
                className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
              >
                {progress.completedChapters.includes(activePreview.id)
                  ? 'Replay Chapter Briefing'
                  : 'Open Chapter Briefing'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Lock className="h-4 w-4 text-[var(--text-muted)]" />
                <span>Complete Chapter {String(activePreview.id - 1).padStart(2, '0')} to unlock</span>
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
