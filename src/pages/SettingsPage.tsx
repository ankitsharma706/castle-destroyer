import { useState } from 'react';
import { Maximize2, RotateCcw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { TopNav } from '../components/TopNav';
import { GraphicsQuality, MusicThemeId, useGameStore } from '../store/useGameStore';

const MUSIC_THEMES: Array<{ id: MusicThemeId; label: string; desc: string }> = [
  {
    id: 'miami_sunshine',
    label: 'Miami Sunshine Synth-Pop',
    desc: 'Warm sunlit Juno pads, golden arpeggios, bouncy bass & retro groove (108 BPM)',
  },
  {
    id: 'here_it_comes_again',
    label: 'Here It Comes Again',
    desc: 'Uplifting anthemic retro synth chorus, soaring lead & 4-on-the-floor pulse (118 BPM)',
  },
  {
    id: 'medieval_ambient',
    label: 'Medieval Ambience',
    desc: 'Restrained castle wind, rain & harmonic drone',
  },
];

export function SettingsPage() {
  const settings = useGameStore((s) => s.progress.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetProgress = useGameStore((s) => s.resetProgress);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const patch = (partial: Partial<typeof settings>) => {
    updateSettings(partial);
    soundEngine.syncSettings({ ...settings, ...partial });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore iframe restriction
    }
  };

  const handleConfirmReset = () => {
    resetProgress();
    setConfirmReset(false);
    setResetDone(true);
  };

  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-6 pt-24 pb-16 focus:outline-none">
        <p className="font-cinzel text-xs font-semibold tracking-[0.26em] text-[var(--accent-2-ink)]">PREFERENCES</p>
        <h1 className="font-manrope mt-2 text-3xl font-light text-[var(--text)]">Game Settings</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Audio, graphics quality, accessibility, and local progression settings saved automatically
          to this profile.
        </p>

        {/* Audio Section */}
        <section className="mt-8 space-y-5 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-6 shadow-sm">
          <h2 className="font-cinzel text-base text-[var(--text)]">Audio</h2>

          <div className="space-y-4 text-sm">
            <label className="flex items-center justify-between gap-4">
              <span className="text-[var(--text)]">Mute All Audio</span>
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => patch({ muted: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs text-[var(--text-muted)]">
                <label htmlFor="master-volume">Master Volume</label>
                <span className="tabular-nums">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                id="master-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[var(--text-muted)]">
                <label htmlFor="music-volume">Background Music &amp; Ambience</label>
                <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                id="music-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => patch({ musicVolume: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[var(--accent-2)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[var(--text-muted)]">
                <label htmlFor="sfx-volume">Sound Effects</label>
                <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                id="sfx-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => patch({ sfxVolume: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[var(--accent)]"
              />
            </div>

            <div className="border-t border-[var(--panel-border)]/65 pt-4">
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--accent-2-ink)] uppercase">
                Soundtrack Style
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {MUSIC_THEMES.map((theme) => {
                  const active = (settings.musicTheme ?? 'miami_sunshine') === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        patch({ musicTheme: theme.id, muted: false });
                        soundEngine.startAmbience('princess');
                      }}
                      className={`rounded border p-3 text-left transition-colors ${
                        active
                          ? 'border-[var(--panel-border)] bg-[var(--accent)] text-[var(--bg)]'
                          : 'border-[var(--panel-border)] bg-[var(--bg)]/80 text-[var(--text)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{theme.label}</p>
                      <p
                        className={`mt-1 text-[11px] leading-snug ${
                          active ? 'text-[var(--bg)]/90' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {theme.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Graphics & Motion */}
        <section className="mt-6 space-y-5 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-6 shadow-sm">
          <h2 className="font-cinzel text-base text-[var(--text)]">Display & Simulation</h2>

          <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
            <span className="text-[var(--text)]">Graphics Quality</span>
            <div className="flex items-center gap-1 rounded border border-[var(--panel-border)] bg-[var(--bg)] p-1">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={settings.graphicsQuality === q}
                  onClick={() => patch({ graphicsQuality: q })}
                  className={`rounded px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    settings.graphicsQuality === q
                      ? 'bg-[var(--accent)] text-[var(--bg)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[var(--text)]">Debris & Atmospheric Particle Effects</span>
            <input
              type="checkbox"
              checked={settings.particleEffects}
              onChange={(e) => patch({ particleEffects: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent)]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[var(--text)]">Impact Camera Shake</span>
            <input
              type="checkbox"
              checked={settings.cameraShake}
              onChange={(e) => patch({ cameraShake: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent)]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[var(--text)]">Reduced Motion</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => patch({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent)]"
            />
          </label>

          <div className="flex items-center justify-between border-t border-[var(--panel-border)]/65 pt-4 text-sm">
            <span className="text-[var(--text)]">Display Mode</span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Toggle Fullscreen</span>
            </button>
          </div>
        </section>

        {/* Keyboard Controls Reference */}
        <section className="mt-6 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-6 shadow-sm">
          <h2 className="font-cinzel text-base text-[var(--text)]">Keyboard Controls</h2>
          <div className="mt-4 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            {[
              ['Up / Down (or W / S)', 'Adjust Launch Angle'],
              ['Left / Right (or A / D)', 'Adjust Launch Power'],
              ['Space / Enter', 'Launch Selected Projectile'],
              ['Keys 1 – 6', 'Switch Projectile Type'],
              ['R', 'Restart Current Chapter'],
              ['P / Escape', 'Pause or Resume Siege'],
            ].map(([key, action]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded border border-[var(--panel-border)]/70 bg-[var(--bg)]/80 px-3 py-2"
              >
                <span className="font-semibold text-[var(--text)]">{key}</span>
                <span className="text-[var(--text-muted)]">{action}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Confirmed Progress Reset */}
        <section className="mt-6 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-6 shadow-sm">
          <h2 className="font-cinzel text-base text-[var(--text)]">Campaign Reset</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            Resetting permanently clears completed chapters, unlocked progression (locking Chapters
            02–12), stars, best scores, best destruction records, achievements, battle attempt
            history, launcher and backdrop selections, and destruction statistics for the active
            profile while keeping audio and display preferences intact.
          </p>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                setConfirmReset(true);
                setResetDone(false);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded border border-[var(--panel-border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Campaign Progress</span>
            </button>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Confirm Permanent Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded border border-[var(--panel-border)] bg-[var(--bg)] px-4 py-2 text-xs font-medium text-[var(--text)]"
              >
                Cancel
              </button>
            </div>
          )}

          {resetDone && (
            <p className="mt-3 text-xs font-medium text-[var(--accent)]">
              Active profile progression has been reset to Chapter 01.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
