import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Play, Star, Crown } from 'lucide-react';
import { ASSET_MANIFEST, DynastyKey, getChapterBackdrop } from '../assets/manifest';
import { soundEngine } from '../audio/soundEngine';
import { TopNav } from '../components/TopNav';
import { CHAPTERS, ChapterDefinition, DYNASTIES } from '../data/campaign';
import {
  getTotalStars,
  isCampaignComplete,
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
      ? '#A8C5B2'
      : state === 'current'
        ? '#F0F3ED'
        : state === 'unlocked'
          ? '#B9A47A'
          : '#527563';
  const fillColor =
    state === 'completed'
      ? '#1A3E31'
      : state === 'current'
        ? '#23483A'
        : state === 'unlocked'
          ? '#10251E'
          : '#101714';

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
        <path d="M24 8v6M24 8l5 2-5 2" stroke="#B9A47A" strokeWidth="1.4" />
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

  // Build smooth quadratic SVG path segments connecting Chapters 01 -> 12
  const pathSegments = useMemo(() => {
    const segs: Array<{
      id: string;
      d: string;
      unlocked: boolean;
      completed: boolean;
    }> = [];
    for (let i = 0; i < CHAPTERS.length - 1; i++) {
      const a = CHAPTERS[i];
      const b = CHAPTERS[i + 1];
      const mx = (a.mapPosition.x + b.mapPosition.x) / 2;
      const my = (a.mapPosition.y + b.mapPosition.y) / 2 - (i % 2 === 0 ? 3.5 : -3.5);
      segs.push({
        id: `${a.id}-${b.id}`,
        d: `M ${a.mapPosition.x} ${a.mapPosition.y} Q ${mx} ${my} ${b.mapPosition.x} ${b.mapPosition.y}`,
        unlocked: progress.unlockedChapters.includes(b.id),
        completed: progress.completedChapters.includes(a.id),
      });
    }
    return segs;
  }, [progress.unlockedChapters, progress.completedChapters]);

  const handleOpenChapter = (chapter: ChapterDefinition) => {
    if (!progress.unlockedChapters.includes(chapter.id)) return;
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
    <div className="min-h-screen bg-[#071510] text-[#F0F3ED]">
      <TopNav />

      <main className="mx-auto max-w-[1440px] px-4 pt-22 pb-10 sm:px-6 lg:px-10">
        {/* Compact Editorial Header Row */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#23483A]/70 pb-4 lg:flex-row lg:items-end">
          <div>
            <p className="font-cinzel text-xs tracking-[0.28em] text-[#B9A47A]">
              REALM CAMPAIGN ATLAS
            </p>
            <h1 className="font-manrope mt-1 text-2xl font-light tracking-tight text-[#F0F3ED] sm:text-3xl">
              Four Dynasties · Twelve Fortresses
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#D3DED6]">
            <span className="tabular-nums">
              Completed: <strong className="text-[#F0F3ED]">{progress.completedChapters.length}/12</strong>
            </span>
            <span className="text-[#527563]">·</span>
            <span className="tabular-nums">
              Stars Earned: <strong className="text-[#B9A47A]">{totalStars}/36</strong>
            </span>
            {campaignCompleted && (
              <>
                <span className="text-[#527563]">·</span>
                <button
                  type="button"
                  onClick={() => navigate('/ending')}
                  className="inline-flex items-center gap-1.5 rounded border border-[#B9A47A]/70 bg-[#10251E] px-3 py-1.5 text-xs font-medium text-[#F0F3ED] transition-colors hover:bg-[#23483A]"
                >
                  <Crown className="h-3.5 w-3.5 text-[#B9A47A]" />
                  <span>View Campaign Finale</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dynasty Filter & Intro Replay Controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded border border-[#23483A] bg-[#10251E]/85 p-1">
            <button
              type="button"
              onClick={() => setSelectedDynasty('all')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedDynasty === 'all'
                  ? 'bg-[#23483A] text-[#F0F3ED]'
                  : 'text-[#A8C5B2] hover:text-[#F0F3ED]'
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
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedDynasty === dyn.id
                      ? 'bg-[#23483A] text-[#F0F3ED]'
                      : unlocked
                        ? 'text-[#D3DED6] hover:text-[#F0F3ED]'
                        : 'text-[#527563] hover:text-[#A8C5B2]'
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
              className="inline-flex items-center gap-2 rounded border border-[#527563]/60 bg-[#10251E] px-3.5 py-1.5 text-xs text-[#D3DED6] transition-colors hover:border-[#A8C5B2] hover:text-[#F0F3ED]"
            >
              <Play className="h-3.5 w-3.5 text-[#B9A47A]" />
              <span>Watch Dynasty Intro</span>
            </button>
          )}
        </div>

        {/* Interactive Painterly Medieval Realm Campaign Map */}
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-[#23483A] bg-[#0B1C16]">
          <img
            src={ASSET_MANIFEST.campaign.realmMap}
            alt={ASSET_MANIFEST.campaign.realmMapAlt}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center brightness-[0.82] contrast-[1.04]"
          />

          {/* Subtle forest atmospheric edge vignette */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(7,21,16,0.72)_100%)]" />

          {/* SVG Connected Chapter Pathways & Dynasty Boundaries */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Subtle dashed dynasty region borders */}
            <path
              d="M 44 100 Q 43 60 47 44 Q 52 28 48 0"
              fill="none"
              stroke="rgba(168, 197, 178, 0.22)"
              strokeWidth="0.28"
              strokeDasharray="1.2 1.2"
            />
            <path
              d="M 0 56 Q 28 53 48 52 Q 74 54 100 58"
              fill="none"
              stroke="rgba(168, 197, 178, 0.22)"
              strokeWidth="0.28"
              strokeDasharray="1.2 1.2"
            />

            {/* Winding campaign road segments */}
            {pathSegments.map((seg) => (
              <g key={seg.id}>
                <path
                  d={seg.d}
                  fill="none"
                  stroke="rgba(7, 21, 16, 0.72)"
                  strokeWidth="0.85"
                  strokeLinecap="round"
                />
                <path
                  d={seg.d}
                  fill="none"
                  stroke={
                    seg.completed
                      ? '#A8C5B2'
                      : seg.unlocked
                        ? '#B9A47A'
                        : 'rgba(82, 117, 99, 0.45)'
                  }
                  strokeWidth={seg.completed || seg.unlocked ? '0.45' : '0.32'}
                  strokeDasharray={seg.unlocked ? '1.4 0.9' : '0.8 1.2'}
                  className={seg.unlocked ? 'animate-path-flow' : ''}
                />
              </g>
            ))}
          </svg>

          {/* Dynasty Region Labels */}
          {DYNASTIES.map((dyn) => {
            const dimmed = selectedDynasty !== 'all' && selectedDynasty !== dyn.id;
            const unlocked = isDynastyUnlocked(progress, dyn.id);
            return (
              <div
                key={dyn.id}
                style={{
                  left: `${dyn.mapRegionLabelPos.x}%`,
                  top: `${dyn.mapRegionLabelPos.y}%`,
                }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center transition-opacity ${
                  dimmed ? 'opacity-25' : unlocked ? 'opacity-95' : 'opacity-60'
                }`}
              >
                <p className="font-cinzel text-[10px] tracking-[0.26em] text-[#B9A47A] drop-shadow sm:text-xs">
                  {dyn.numeral}
                </p>
                <p className="font-cinzel text-xs font-semibold tracking-[0.12em] text-[#F0F3ED] drop-shadow sm:text-sm">
                  {dyn.name.replace('THE ', '')}
                </p>
              </div>
            );
          })}

          {/* 12 Castle-Shaped Interactive Chapter Markers */}
          {CHAPTERS.map((chapter) => {
            const completed = progress.completedChapters.includes(chapter.id);
            const unlocked = progress.unlockedChapters.includes(chapter.id);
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
                  className={`relative flex items-center justify-center rounded-full p-1.5 transition-shadow ${
                    state === 'current'
                      ? 'ring-2 ring-[#F0F3ED] ring-offset-2 ring-offset-[#071510]/80 shadow-[0_0_22px_rgba(240,243,237,0.35)]'
                      : state === 'completed'
                        ? 'ring-1 ring-[#A8C5B2]/80 bg-[#071510]/55'
                        : 'bg-[#071510]/55'
                  }`}
                >
                  <CastleMarkerIcon variant={chapter.markerVariant} state={state} />

                  {/* Chapter Number Plaque */}
                  <span
                    className={`absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-sm px-1 text-[10px] font-semibold tabular-nums ${
                      state === 'completed'
                        ? 'bg-[#23483A] text-[#F0F3ED]'
                        : state === 'current'
                          ? 'bg-[#F0F3ED] text-[#071510]'
                          : state === 'unlocked'
                            ? 'bg-[#10251E] text-[#B9A47A] border border-[#527563]'
                            : 'bg-[#101714] text-[#527563]'
                    }`}
                  >
                    {chapter.code}
                  </span>

                  {/* Lock indicator for locked fortresses */}
                  {state === 'locked' && (
                    <span className="absolute -bottom-1 right-0 rounded-full bg-[#071510] p-0.5 text-[#527563]">
                      <Lock className="h-3 w-3" />
                    </span>
                  )}
                </div>

                {/* Star rating row directly beneath marker */}
                {unlocked && (
                  <div className="mt-1 flex items-center gap-0.5 rounded bg-[#071510]/80 px-1.5 py-0.5">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-2.5 w-2.5 ${
                          n <= stars
                            ? 'fill-[#B9A47A] text-[#B9A47A]'
                            : 'text-[#527563]/60'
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
        <div className="mt-5 flex flex-col justify-between gap-5 rounded-lg border border-[#23483A] bg-[#10251E]/90 p-5 md:flex-row md:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded border border-[#23483A] bg-[#071510] sm:w-48">
              <img
                src={activeBackdrop.backdrop}
                alt={activeBackdrop.alt}
                referrerPolicy="no-referrer"
                style={{ objectPosition: `50% ${Math.round((activeBackdrop.cropY ?? 0.5) * 100)}%` }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071510]/95 via-[#071510]/70 to-transparent px-2 py-1">
                <p className="truncate text-[10px] font-medium text-[#F0F3ED]">
                  {activeBackdrop.castleName}
                </p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8C5B2]">
                <span className="font-cinzel tracking-[0.18em] text-[#B9A47A]">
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
              <h2 className="font-cinzel text-xl text-[#F0F3ED]">{activePreview.title}</h2>
              <p className="max-w-2xl text-sm text-[#D3DED6]/80">{activePreview.objectiveText}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {progress.unlockedChapters.includes(activePreview.id) ? (
              <button
                type="button"
                onClick={() => handleOpenChapter(activePreview)}
                className="rounded bg-[#23483A] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A] whitespace-nowrap"
              >
                {progress.completedChapters.includes(activePreview.id)
                  ? 'Replay Chapter Briefing'
                  : 'Open Chapter Briefing'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-xs text-[#A8C5B2]">
                <Lock className="h-4 w-4 text-[#527563]" />
                <span>Complete Chapter {String(activePreview.id - 1).padStart(2, '0')} to unlock</span>
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
