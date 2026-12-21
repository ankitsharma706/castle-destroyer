import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, LogOut, Settings, Star, Trophy, Upload } from 'lucide-react';
import { ASSET_MANIFEST, getBackdropImageStyle } from '../assets/manifest';
import { TopNav } from '../components/TopNav';
import { ACHIEVEMENTS, CHAPTERS, DYNASTIES } from '../data/campaign';
import {
  getCampaignCompletionPercent,
  getTotalBestScore,
  getTotalStars,
  useGameStore,
} from '../store/useGameStore';

export function ProfilePage() {
  const navigate = useNavigate();
  const session = useGameStore((s) => s.session);
  const progress = useGameStore((s) => s.progress);
  const logout = useGameStore((s) => s.logout);
  const exportProgressJson = useGameStore((s) => s.exportProgressJson);
  const importProgressJson = useGameStore((s) => s.importProgressJson);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const totalStars = getTotalStars(progress);
  const totalBestScore = getTotalBestScore(progress);
  const completionPct = getCampaignCompletionPercent(progress);

  const handleExport = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `castle-destroyer-${progress.username.toLowerCase().replace(/\s+/g, '-')}-progress.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        setImportNotice({
          ok: false,
          text: 'Import file exceeds the 2 MB maximum size limit. Please select a valid progress backup.',
        });
        return;
      }
      const text = await file.text();
      const res = importProgressJson(text);
      if (res.ok) {
        setImportNotice({
          ok: true,
          text: res.warning ?? 'Campaign progress validated and restored successfully.',
        });
      } else {
        setImportNotice({ ok: false, text: res.error });
      }
    } catch {
      setImportNotice({
        ok: false,
        text: 'Unable to read the selected file. Check file permissions and try again.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav />

      {/* Atmospheric Commander Header Banner */}
      <div className="relative overflow-hidden border-b border-[var(--panel-border)] pt-24 pb-10">
        <div className="pointer-events-none absolute inset-0">
          <img
            src={ASSET_MANIFEST.dynasties[progress.currentDynasty].backdrop}
            alt={ASSET_MANIFEST.dynasties[progress.currentDynasty].alt}
            referrerPolicy="no-referrer"
            style={{
              ...getBackdropImageStyle(ASSET_MANIFEST.dynasties[progress.currentDynasty]),
              opacity: Math.min(0.24, ASSET_MANIFEST.dynasties[progress.currentDynasty].uiOpacity ?? 0.22),
            }}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/84 to-[var(--bg)]/92" />
        </div>

        <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col justify-between gap-6 px-6 md:flex-row md:items-end lg:px-10">
          <div>
            <p className="font-cinzel text-xs font-semibold tracking-[0.28em] text-[var(--accent-2-ink)]">
              COMMANDER CHRONICLE
            </p>
            <h1 className="font-cinzel mt-2 text-3xl font-semibold text-[var(--text)] sm:text-4xl">
              {progress.username}
            </h1>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              {session ? (session.isGuest ? 'Guest Profile' : session.email) : 'Local Guest Profile'}{' '}
              · Last Played {new Date(progress.lastPlayedDate).toLocaleDateString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Settings</span>
            </Link>

            {session ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--bg)] px-4 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <span>Sign In / Switch Account</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[1280px] space-y-10 px-6 py-10 lg:px-10 focus:outline-none"
      >
        {/* Campaign Summary Strip */}
        <section className="grid grid-cols-2 gap-6 border-b border-[var(--panel-border)]/70 pb-8 sm:grid-cols-4">
          <div>
            <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
              Campaign Completion
            </p>
            <p className="font-manrope mt-1 text-3xl font-semibold text-[var(--text)] tabular-nums">
              {completionPct}%
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
              {progress.completedChapters.length} of 12 chapters
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">Stars Earned</p>
            <p className="font-manrope mt-1 flex items-center gap-1.5 text-3xl font-semibold text-[var(--text)] tabular-nums">
              <Star className="h-5 w-5 fill-[var(--accent-2)] text-[var(--accent-2)]" />
              <span>{totalStars} / 36</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
              Cumulative Best Score
            </p>
            <p className="font-manrope mt-1 text-3xl font-semibold text-[var(--text)] tabular-nums">
              {totalBestScore.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
              Walls & Towers Fallen
            </p>
            <p className="font-manrope mt-1 text-3xl font-semibold text-[var(--text)] tabular-nums">
              {progress.totalWallsDestroyed + progress.totalTowersDestroyed}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
              {progress.totalWallsDestroyed} walls · {progress.totalTowersDestroyed} towers
            </p>
          </div>
        </section>

        {/* Dynasty Breakdown */}
        <section>
          <h2 className="font-cinzel text-lg tracking-wide text-[var(--text)]">Dynasty Standing</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {DYNASTIES.map((dyn) => {
              const chaps = CHAPTERS.filter((c) => c.dynastyId === dyn.id);
              const dynStars = chaps.reduce(
                (acc, c) => acc + (progress.starsByChapter[c.id] ?? 0),
                0,
              );
              const dynDone = chaps.filter((c) => progress.completedChapters.includes(c.id)).length;

              return (
                <div
                  key={dyn.id}
                  className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-cinzel text-[11px] font-semibold tracking-[0.2em] text-[var(--accent-2-ink)]">
                        {dyn.numeral}
                      </p>
                      <h3 className="font-cinzel mt-0.5 text-base text-[var(--text)]">{dyn.name}</h3>
                    </div>
                    <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                      {dynDone}/3 · {dynStars}/9 Stars
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {chaps.map((c) => {
                      const unlocked = progress.unlockedChapters.includes(c.id);
                      const best = progress.bestScoresByChapter[c.id] ?? 0;
                      const bestPct = progress.bestDestructionByChapter[c.id] ?? 0;
                      const stars = progress.starsByChapter[c.id] ?? 0;
                      return (
                        <div
                          key={c.id}
                          className="flex items-center justify-between border-t border-[var(--panel-border)]/50 pt-2 text-xs"
                        >
                          <button
                            type="button"
                            disabled={!unlocked}
                            onClick={() => navigate(`/chapter/${c.id}/briefing`)}
                            className={`text-left transition-colors ${
                              unlocked
                                ? 'font-medium text-[var(--text)] hover:text-[var(--accent)]'
                                : 'cursor-not-allowed text-[var(--text-muted)]/60'
                            }`}
                          >
                            Ch. {c.code} · {c.title}
                          </button>
                          <div className="flex items-center gap-3 tabular-nums">
                            {bestPct > 0 && (
                              <span className="text-[11px] text-[var(--text-muted)]">{bestPct.toFixed(0)}%</span>
                            )}
                            <span className="font-medium text-[var(--text)]">
                              {best > 0 ? best.toLocaleString() : '—'}
                            </span>
                            <span className="flex items-center gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-3 w-3 ${
                                    n <= stars ? 'fill-[var(--accent-2)] text-[var(--accent-2)]' : 'text-[var(--text-muted)]/35'
                                  }`}
                                />
                              ))}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Achievements & Local Backup Split */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-cinzel text-lg tracking-wide text-[var(--text)]">
              Campaign Achievements ({progress.achievements.length}/{ACHIEVEMENTS.length})
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ACHIEVEMENTS.map((ach) => {
                const earned = progress.achievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded border p-4 ${
                      earned
                        ? 'border-[var(--panel-border)] bg-[var(--panel)]'
                        : 'border-[var(--panel-border)]/50 bg-[var(--bg)]/70 opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Trophy
                        className={`h-4 w-4 ${earned ? 'text-[var(--accent-2)]' : 'text-[var(--text-muted)]'}`}
                      />
                      <h3 className="text-xs font-semibold text-[var(--text)]">{ach.title}</h3>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {ach.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            {/* Export / Validated Import */}
            <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
              <h2 className="font-cinzel text-base text-[var(--text)]">Local Progress Portability</h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                Export your LocalStorage campaign chronicle as JSON or import a validated save file.
              </p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>

              {importNotice && (
                <p
                  className={`mt-3 text-xs font-medium ${
                    importNotice.ok ? 'text-[var(--accent)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {importNotice.text}
                </p>
              )}
            </div>

            {/* Recent Siege History */}
            <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
              <h2 className="font-cinzel text-base text-[var(--text)]">Recent Siege Attempts</h2>
              {progress.attemptHistory.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  No battles recorded yet. Enter the Campaign Map to begin Chapter 01.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--panel-border)]/50 text-xs">
                  {progress.attemptHistory.slice(0, 6).map((att) => (
                    <div key={att.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-[var(--text)]">
                          Ch. {String(att.chapterId).padStart(2, '0')} · {att.chapterTitle}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {att.victory ? 'Complete' : 'Failed'} · {att.destructionPercent}%
                          destruction · {att.projectilesUsed} shots
                        </p>
                      </div>
                      <span className="font-manrope font-semibold text-[var(--text)] tabular-nums">
                        {att.score.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
