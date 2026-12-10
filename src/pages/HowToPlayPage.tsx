import { Link } from 'react-router-dom';
import { ASSET_MANIFEST } from '../assets/manifest';
import { TopNav } from '../components/TopNav';
import { LAUNCHER_ORDER, LAUNCHERS } from '../data/launchers';
import { MATERIAL_LIST, MATERIALS } from '../data/materials';
import { PROJECTILES, PROJECTILE_ORDER } from '../data/projectiles';
import { WALL_TYPE_LIST } from '../data/walls';

export function HowToPlayPage() {
  return (
    <div className="min-h-screen bg-[#071510] text-[#F0F3ED]">
      <TopNav />

      <main className="mx-auto max-w-5xl space-y-12 px-6 pt-24 pb-16">
        <header className="relative overflow-hidden rounded-lg border border-[#23483A] bg-[#10251E]/85 p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0">
            <img
              src={ASSET_MANIFEST.howToPlay.backdrop}
              alt={ASSET_MANIFEST.howToPlay.alt}
              referrerPolicy="no-referrer"
              style={{
                objectPosition: `50% ${Math.round(ASSET_MANIFEST.howToPlay.cropY * 100)}%`,
              }}
              className="h-full w-full object-cover opacity-24"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#071510]/94 via-[#071510]/82 to-[#071510]/65" />
          </div>
          <div className="relative z-10">
            <p className="font-cinzel text-xs tracking-[0.26em] text-[#B9A47A]">SIEGE FIELD MANUAL</p>
            <h1 className="font-manrope mt-2 text-3xl font-light text-[#F0F3ED] sm:text-4xl">
              How to Command Your Siege
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D3DED6]/85">
              Every castle across the four dynasties is assembled from individually simulated rigid-body
              walls, gates, pillars, and towers. Target load-bearing supports and outer layers to trigger
              natural chain-reaction collapses.
            </p>
          </div>
        </header>

        {/* Step-by-step Aiming & Passing Rules */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5">
            <p className="font-cinzel text-xs tracking-[0.2em] text-[#B9A47A]">01 · AIM</p>
            <h2 className="mt-2 text-base font-medium text-[#F0F3ED]">
              Direct Pull or Precision Sliders
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A8C5B2]">
              Drag backward near the trebuchet and release to fire, or adjust Angle (8°–78°) and
              Power (20%–100%) using the bottom dock or Arrow keys. Hover any castle block to inspect
              its remaining HP.
            </p>
          </div>
          <div className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5">
            <p className="font-cinzel text-xs tracking-[0.2em] text-[#B9A47A]">02 · STRIKE</p>
            <h2 className="mt-2 text-base font-medium text-[#F0F3ED]">
              Kinetic Damage & Progressive Cracks
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A8C5B2]">
              Damage depends on projectile mass, relative impact velocity, collision direction, and
              material resistance. Walls crack progressively through 75%, 50%, and 25% thresholds before
              shattering into debris.
            </p>
          </div>
          <div className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5">
            <p className="font-cinzel text-xs tracking-[0.2em] text-[#B9A47A]">03 · CONQUER</p>
            <h2 className="mt-2 text-base font-medium text-[#F0F3ED]">
              Score, Destruction & Objectives
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A8C5B2]">
              A chapter completes only when BOTH its required score and required destruction % (plus
              any mandatory gate, tower, or layer objective) are met before the scene settles.
            </p>
          </div>
        </section>

        {/* Siege Launcher Types */}
        <section>
          <h2 className="font-cinzel text-xl text-[#F0F3ED]">Siege Launcher Types</h2>
          <p className="mt-1.5 text-xs text-[#A8C5B2]">
            Select your siege engine before opening fire in any chapter briefing or the bottom HUD dock.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {LAUNCHER_ORDER.map((lid) => {
              const l = LAUNCHERS[lid];
              return (
                <div
                  key={lid}
                  className="overflow-hidden rounded-lg border border-[#23483A] bg-[#10251E]/85"
                >
                  {l.previewImage && (
                    <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#23483A]">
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
                      <h3 className="font-cinzel text-base text-[#F0F3ED]">{l.name}</h3>
                      <span className="text-[11px] text-[#B9A47A] tabular-nums">
                        {l.velocityMultiplier.toFixed(2)}× Speed
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#A8C5B2]">{l.subtitle}</p>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#D3DED6]">
                      {l.mechanicalProfile}
                    </p>
                    <p className="mt-2 text-xs text-[#B9A47A]">{l.tacticalStrength}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Projectiles: Physical Properties vs. Fictional Special Abilities */}
        <section>
          <h2 className="font-cinzel text-xl text-[#F0F3ED]">Ordnance Arsenal</h2>
          <p className="mt-1.5 text-xs text-[#A8C5B2]">
            Six projectiles unlock progressively at Chapters 01, 03, 05, 07, 09, and 11. Physical
            rigid-body parameters are listed separately from fictional siege effects.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {PROJECTILE_ORDER.map((pid) => {
              const p = PROJECTILES[pid];
              return (
                <div
                  key={pid}
                  className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        style={{ backgroundColor: p.colorPrimary, borderColor: p.colorRim }}
                        className="h-5 w-5 rounded-full border-2"
                      />
                      <h3 className="font-cinzel text-base text-[#F0F3ED]">{p.name}</h3>
                    </div>
                    <span className="text-[11px] text-[#A8C5B2]">
                      Unlocks Chapter {String(p.unlockChapter).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#B9A47A] tabular-nums">
                    {p.relativeMassLabel} · {p.impactMultiplier}× Impact Multiplier · Restitution e ={' '}
                    {p.restitution}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#D3DED6]">
                    <strong className="text-[#A8C5B2]">Physical Properties:</strong>{' '}
                    {p.physicalProfile}
                  </p>
                  {p.specialAbility && (
                    <p className="mt-2 text-xs leading-relaxed text-[#B9A47A]">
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
          <h2 className="font-cinzel text-xl text-[#F0F3ED]">Twelve Defensive Wall Types</h2>
          <p className="mt-1.5 text-xs text-[#A8C5B2]">
            Fortifications scale from 100 HP Timber Palisades in Chapter 01 to 2,500 HP Imperial
            Dynasty Walls in Chapter 12. Health and reward values are gameplay balancing parameters.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#23483A]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#23483A] bg-[#10251E] text-[#A8C5B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">Tier & Wall Type</th>
                  <th className="px-4 py-3 font-medium">Max Health</th>
                  <th className="px-4 py-3 font-medium">Reward</th>
                  <th className="px-4 py-3 font-medium">Resistance</th>
                  <th className="px-4 py-3 font-medium">Structural Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#23483A]/60 bg-[#0B1B15]">
                {WALL_TYPE_LIST.map((w) => {
                  const mat = MATERIALS[w.material];
                  return (
                    <tr key={w.id}>
                      <td className="px-4 py-3 font-medium text-[#F0F3ED]">
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            style={{ backgroundColor: mat.colors.base }}
                            className="h-3 w-3 rounded-xs border border-[#527563]"
                          />
                          <span>
                            {String(w.tier).padStart(2, '0')}. {w.name}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{w.maxHealth.toLocaleString()} HP</td>
                      <td className="px-4 py-3 text-[#B9A47A] tabular-nums">+{w.destructionReward.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{w.damageResistance}</td>
                      <td className="px-4 py-3 text-[#A8C5B2]">{w.structuralNotes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Architectural Materials */}
        <section>
          <h2 className="font-cinzel text-xl text-[#F0F3ED]">Architectural Materials</h2>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#23483A]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#23483A] bg-[#10251E] text-[#A8C5B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">Material</th>
                  <th className="px-4 py-3 font-medium">Density</th>
                  <th className="px-4 py-3 font-medium">Friction</th>
                  <th className="px-4 py-3 font-medium">Tactical Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#23483A]/60 bg-[#0B1B15]">
                {MATERIAL_LIST.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-[#F0F3ED]">
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: m.colors.base }}
                          className="h-3 w-3 rounded-xs border border-[#527563]"
                        />
                        {m.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{m.density}</td>
                    <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{m.friction}</td>
                    <td className="px-4 py-3 text-[#A8C5B2]">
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
            className="rounded bg-[#23483A] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A]"
          >
            Enter Campaign Map
          </Link>
          <Link
            to="/about"
            className="rounded border border-[#527563]/65 px-6 py-3 text-xs font-medium tracking-[0.14em] text-[#D3DED6] uppercase transition-colors hover:border-[#A8C5B2] hover:text-[#F0F3ED]"
          >
            Read Academic Project Documentation
          </Link>
        </div>
      </main>
    </div>
  );
}
