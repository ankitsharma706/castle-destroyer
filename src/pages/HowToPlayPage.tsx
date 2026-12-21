import { Link } from 'react-router-dom';
import { ASSET_MANIFEST, getBackdropImageStyle } from '../assets/manifest';
import { TopNav } from '../components/TopNav';
import { LAUNCHER_ORDER, LAUNCHERS } from '../data/launchers';
import { MATERIAL_LIST, MATERIALS } from '../data/materials';
import { PROJECTILES, PROJECTILE_ORDER } from '../data/projectiles';
import { WALL_TYPE_LIST } from '../data/walls';

export function HowToPlayPage() {
  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-5xl space-y-12 px-6 pt-24 pb-16 focus:outline-none"
      >
        <header className="relative overflow-hidden rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/92 p-6 shadow-sm sm:p-8">
          <div className="pointer-events-none absolute inset-0">
            <img
              src={ASSET_MANIFEST.howToPlay.backdrop}
              alt={ASSET_MANIFEST.howToPlay.alt}
              referrerPolicy="no-referrer"
              style={{
                ...getBackdropImageStyle(ASSET_MANIFEST.howToPlay),
                opacity: Math.min(0.24, ASSET_MANIFEST.howToPlay.uiOpacity ?? 0.22),
              }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--panel)]/95 via-[var(--panel)]/85 to-[var(--panel)]/70" />
          </div>
          <div className="relative z-10">
            <p className="font-cinzel text-xs font-semibold tracking-[0.26em] text-[var(--accent-2-ink)]">SIEGE FIELD MANUAL</p>
            <h1 className="font-manrope mt-2 text-3xl font-light text-[var(--text)] sm:text-4xl">
              How to Command Your Siege
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              Every castle across the four dynasties is assembled from individually simulated rigid-body
              walls, gates, pillars, and towers. Target load-bearing supports and outer layers to trigger
              natural chain-reaction collapses.
            </p>
          </div>
        </header>

        {/* Step-by-step Aiming & Passing Rules */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
            <p className="font-cinzel text-xs font-semibold tracking-[0.2em] text-[var(--accent-2-ink)]">01 · AIM</p>
            <h2 className="mt-2 text-base font-semibold text-[var(--text)]">
              Direct Pull or Precision Sliders
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              Drag backward near the trebuchet and release to fire, or adjust Angle (8°–78°) and
              Power (20%–100%) using the bottom dock or Arrow keys. Hover any castle block to inspect
              its remaining HP.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
            <p className="font-cinzel text-xs font-semibold tracking-[0.2em] text-[var(--accent-2-ink)]">02 · STRIKE</p>
            <h2 className="mt-2 text-base font-semibold text-[var(--text)]">
              Kinetic Damage & Progressive Cracks
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              Damage depends on projectile mass, relative impact velocity, collision direction, and
              material resistance. Walls crack progressively through 75%, 50%, and 25% thresholds before
              shattering into debris.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
            <p className="font-cinzel text-xs font-semibold tracking-[0.2em] text-[var(--accent-2-ink)]">03 · CONQUER</p>
            <h2 className="mt-2 text-base font-semibold text-[var(--text)]">
              Score, Destruction & Objectives
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              A chapter completes only when BOTH its required score and required destruction % (plus
              any mandatory gate, tower, or layer objective) are met before the scene settles.
            </p>
          </div>
        </section>

        {/* Siege Launcher Types */}
        <section>
          <h2 className="font-cinzel text-xl text-[var(--text)]">Siege Launcher Types</h2>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Select your siege engine before opening fire in any chapter briefing or the bottom HUD dock.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {LAUNCHER_ORDER.map((lid) => {
              const l = LAUNCHERS[lid];
              return (
                <div
                  key={lid}
                  className="overflow-hidden rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 shadow-sm"
                >
                  {l.previewImage && (
                    <div className="aspect-[16/9] w-full overflow-hidden border-b border-[var(--panel-border)]">
                      <img
                        src={l.previewImage}
                        alt={l.previewAlt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-cinzel text-base text-[var(--text)]">{l.name}</h3>
                      <span className="text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                        {l.velocityMultiplier.toFixed(2)}× Speed
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">{l.subtitle}</p>
                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--text)]">
                      {l.mechanicalProfile}
                    </p>
                    <p className="mt-2 text-xs font-medium text-[var(--accent-2-ink)]">{l.tacticalStrength}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Projectiles: Physical Properties vs. Fictional Special Abilities */}
        <section>
          <h2 className="font-cinzel text-xl text-[var(--text)]">Ordnance Arsenal</h2>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Six projectiles unlock progressively at Chapters 01, 03, 05, 07, 09, and 11. Physical
            rigid-body parameters are listed separately from fictional siege effects.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {PROJECTILE_ORDER.map((pid) => {
              const p = PROJECTILES[pid];
              return (
                <div
                  key={pid}
                  className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        style={{ backgroundColor: p.colorPrimary, borderColor: p.colorRim }}
                        className="h-5 w-5 rounded-full border-2"
                      />
                      <h3 className="font-cinzel text-base text-[var(--text)]">{p.name}</h3>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Unlocks Chapter {String(p.unlockChapter).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-[var(--accent-2-ink)] tabular-nums">
                    {p.relativeMassLabel} · {p.impactMultiplier}× Impact Multiplier · Restitution e ={' '}
                    {p.restitution}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text)]">
                    <strong className="text-[var(--text-muted)]">Physical Properties:</strong>{' '}
                    {p.physicalProfile}
                  </p>
                  {p.specialAbility && (
                    <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--danger)]">
                      {p.specialAbility}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Twelve Defensive Wall Types */}
        <section>
          <h2 className="font-cinzel text-xl text-[var(--text)]">Twelve Defensive Wall Types</h2>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Fortifications scale from 100 HP Timber Palisades in Chapter 01 to 2,500 HP Imperial
            Dynasty Walls in Chapter 12. Health and reward values are gameplay balancing parameters.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--panel-border)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--panel-border)] bg-[var(--panel)] text-[var(--text)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tier & Wall Type</th>
                  <th className="px-4 py-3 font-semibold">Max Health</th>
                  <th className="px-4 py-3 font-semibold">Reward</th>
                  <th className="px-4 py-3 font-semibold">Resistance</th>
                  <th className="px-4 py-3 font-semibold">Structural Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--panel-border)]/50 bg-[var(--bg)]/85">
                {WALL_TYPE_LIST.map((w) => {
                  const mat = MATERIALS[w.material];
                  return (
                    <tr key={w.id}>
                      <td className="px-4 py-3 font-medium text-[var(--text)]">
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            style={{ backgroundColor: mat.colors.base }}
                            className="h-3 w-3 rounded-xs border border-[var(--panel-border)]"
                          />
                          <span>
                            {String(w.tier).padStart(2, '0')}. {w.name}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--text)] tabular-nums">{w.maxHealth.toLocaleString()} HP</td>
                      <td className="px-4 py-3 font-semibold text-[var(--accent)] tabular-nums">+{w.destructionReward.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--text)] tabular-nums">{w.damageResistance}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{w.structuralNotes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Architectural Materials */}
        <section>
          <h2 className="font-cinzel text-xl text-[var(--text)]">Architectural Materials</h2>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--panel-border)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--panel-border)] bg-[var(--panel)] text-[var(--text)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Material</th>
                  <th className="px-4 py-3 font-semibold">Density</th>
                  <th className="px-4 py-3 font-semibold">Friction</th>
                  <th className="px-4 py-3 font-semibold">Tactical Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--panel-border)]/50 bg-[var(--bg)]/85">
                {MATERIAL_LIST.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-[var(--text)]">
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: m.colors.base }}
                          className="h-3 w-3 rounded-xs border border-[var(--panel-border)]"
                        />
                        {m.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--text)] tabular-nums">{m.density}</td>
                    <td className="px-4 py-3 text-[var(--text)] tabular-nums">{m.friction}</td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {m.flammable
                        ? 'Vulnerable to Fire ignition'
                        : m.cryoVulnerable
                          ? 'Brittle when weakened by Frost shockwaves'
                          : 'Heavy structural masonry'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex flex-wrap gap-4 pt-2">
          <Link
            to="/campaign"
            className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[var(--bg)] uppercase transition-colors hover:bg-[var(--accent-hover)]"
          >
            Enter Campaign Map
          </Link>
          <Link
            to="/about"
            className="rounded border border-[var(--panel-border)] bg-[var(--panel)] px-6 py-3 text-xs font-semibold tracking-[0.14em] text-[var(--text)] uppercase transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)]"
          >
            Read Academic Project Documentation
          </Link>
        </div>
      </main>
    </div>
  );
}
