import { useState } from 'react';
import { Maximize2, RotateCcw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { TopNav } from '../components/TopNav';
import { GraphicsQuality, useGameStore } from '../store/useGameStore';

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
    <div className="min-h-screen bg-[#071510] text-[#F0F3ED]">
      <TopNav />

      <main className="mx-auto max-w-3xl px-6 pt-24 pb-16">
        <p className="font-cinzel text-xs tracking-[0.26em] text-[#B9A47A]">PREFERENCES</p>
        <h1 className="font-manrope mt-2 text-3xl font-light text-[#F0F3ED]">Game Settings</h1>
        <p className="mt-2 text-sm text-[#A8C5B2]">
          Audio, graphics quality, accessibility, and local progression settings saved automatically
          to this profile.
        </p>

        {/* Audio Section */}
        <section className="mt-8 space-y-5 rounded-lg border border-[#23483A] bg-[#10251E]/85 p-6">
          <h2 className="font-cinzel text-base text-[#F0F3ED]">Audio</h2>

          <div className="space-y-4 text-sm">
            <label className="flex items-center justify-between gap-4">
              <span className="text-[#D3DED6]">Mute All Audio</span>
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => patch({ muted: e.target.checked })}
                className="h-4 w-4 accent-[#527563]"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs text-[#A8C5B2]">
                <span>Master Volume</span>
                <span className="tabular-nums">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[#B9A47A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#A8C5B2]">
                <span>Background Music & Ambience</span>
                <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => patch({ musicVolume: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[#A8C5B2]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#A8C5B2]">
                <span>Sound Effects</span>
                <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => patch({ sfxVolume: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[#A8C5B2]"
              />
            </div>
          </div>
        </section>

        {/* Graphics & Motion */}
        <section className="mt-6 space-y-5 rounded-lg border border-[#23483A] bg-[#10251E]/85 p-6">
          <h2 className="font-cinzel text-base text-[#F0F3ED]">Display & Simulation</h2>

          <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
            <span className="text-[#D3DED6]">Graphics Quality</span>
            <div className="flex items-center gap-1 rounded border border-[#23483A] bg-[#071510] p-1">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => patch({ graphicsQuality: q })}
                  className={`rounded px-3 py-1 text-xs capitalize transition-colors ${
                    settings.graphicsQuality === q
                      ? 'bg-[#23483A] text-[#F0F3ED]'
                      : 'text-[#A8C5B2] hover:text-[#F0F3ED]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[#D3DED6]">Debris & Atmospheric Particle Effects</span>
            <input
              type="checkbox"
              checked={settings.particleEffects}
              onChange={(e) => patch({ particleEffects: e.target.checked })}
              className="h-4 w-4 accent-[#527563]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[#D3DED6]">Impact Camera Shake</span>
            <input
              type="checkbox"
              checked={settings.cameraShake}
              onChange={(e) => patch({ cameraShake: e.target.checked })}
              className="h-4 w-4 accent-[#527563]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="text-[#D3DED6]">Reduced Motion</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => patch({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-[#527563]"
            />
          </label>

          <div className="flex items-center justify-between border-t border-[#23483A] pt-4 text-sm">
            <span className="text-[#D3DED6]">Display Mode</span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-2 rounded border border-[#527563]/70 px-4 py-1.5 text-xs text-[#F0F3ED] transition-colors hover:border-[#A8C5B2]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Toggle Fullscreen</span>
            </button>
          </div>
        </section>

        {/* Keyboard Controls Reference */}
        <section className="mt-6 rounded-lg border border-[#23483A] bg-[#10251E]/85 p-6">
          <h2 className="font-cinzel text-base text-[#F0F3ED]">Keyboard Controls</h2>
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
                className="flex items-center justify-between rounded border border-[#23483A]/70 bg-[#071510]/60 px-3 py-2"
              >
                <span className="font-medium text-[#F0F3ED]">{key}</span>
                <span className="text-[#A8C5B2]">{action}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Confirmed Progress Reset */}
        <section className="mt-6 rounded-lg border border-[#23483A] bg-[#10251E]/85 p-6">
          <h2 className="font-cinzel text-base text-[#F0F3ED]">Campaign Reset</h2>
          <p className="mt-1.5 text-xs text-[#A8C5B2]">
            Resetting clears completed chapters, stars, and best scores for the active profile only
            and locks Chapters 02–12.
          </p>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                setConfirmReset(true);
                setResetDone(false);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded border border-[#B9A47A]/60 px-4 py-2 text-xs text-[#F0F3ED] transition-colors hover:bg-[#23483A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Campaign Progress</span>
            </button>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded bg-[#6E2C23] px-4 py-2 text-xs font-semibold text-[#F0F3ED] transition-colors hover:bg-[#82352A]"
              >
                Confirm Permanent Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded border border-[#527563] px-4 py-2 text-xs text-[#D3DED6]"
              >
                Cancel
              </button>
            </div>
          )}

          {resetDone && (
            <p className="mt-3 text-xs text-[#A8C5B2]">
              Active profile progression has been reset to Chapter 01.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
