import { Link } from 'react-router-dom';
import { ASSET_MANIFEST } from '../assets/manifest';
import { TopNav } from '../components/TopNav';
import { MATERIAL_LIST } from '../data/materials';
import { PROJECTILES, PROJECTILE_ORDER } from '../data/projectiles';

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
              Every castle in the four dynasties is built from independently simulated rigid bodies.
              Rather than chipping away at upper stonework, target load-bearing pillars, timber
              lintels, and arch foundations to trigger natural chain-reaction collapses.
            </p>
          </div>
        </header>

        {/* Step-by-step Aiming & Controls */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5">
            <p className="font-cinzel text-xs tracking-[0.2em] text-[#B9A47A]">01 · AIM</p>
            <h2 className="mt-2 text-base font-medium text-[#F0F3ED]">
              Direct Pull or Precision Sliders
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A8C5B2]">
              Click and drag backward near the trebuchet to pull and release directly, or fine-tune
              launch angle (8°–78°) and power (20%–100%) using the bottom controls or Arrow keys.
            </p>
          </div>
          <div className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5">
            <p className="font-cinzel text-xs tracking-[0.2em] text-[#B9A47A]">02 · STRIKE</p>
            <h2 className="mt-2 text-base font-medium text-[#F0F3ED]">
              Read the Trajectory & Wind
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A8C5B2]">
              The dotted preview arc uses the exact gravity, drag, and mountain or coastal wind
              parameters active in the physics engine. Account for headwinds in Dynasties II and IV.
            </p>
          </div>
          <div className="rounded-lg border border-[#23483A] bg-[#10251E]/85 p-5">
            <p className="font-cinzel text-xs tracking-[0.2em] text-[#B9A47A]">03 · CONQUER</p>
            <h2 className="mt-2 text-base font-medium text-[#F0F3ED]">
              Star Thresholds & Progression
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A8C5B2]">
              Reach 60% destruction for 1 Star and unlock the next chapter, 80% for 2 Stars, and
              95% for 3 Stars. Conserved projectiles and chain reactions multiply your final score.
            </p>
          </div>
        </section>

        {/* Projectiles: Physical Properties vs. Fictional Special Abilities */}
        <section>
          <h2 className="font-cinzel text-xl text-[#F0F3ED]">Ordnance Arsenal</h2>
          <p className="mt-1.5 text-xs text-[#A8C5B2]">
            New projectiles unlock progressively across the campaign. Below, physical rigid-body
            characteristics are separated clearly from fictional special siege effects.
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
                  <p className="mt-3 text-xs leading-relaxed text-[#D3DED6]">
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

        {/* Structural Materials */}
        <section>
          <h2 className="font-cinzel text-xl text-[#F0F3ED]">Fortress Materials</h2>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#23483A]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#23483A] bg-[#10251E] text-[#A8C5B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">Material</th>
                  <th className="px-4 py-3 font-medium">Durability</th>
                  <th className="px-4 py-3 font-medium">Impact Resistance</th>
                  <th className="px-4 py-3 font-medium">Density</th>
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
                    <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{m.durability}</td>
                    <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{m.damageResistance}</td>
                    <td className="px-4 py-3 text-[#D3DED6] tabular-nums">{m.density}</td>
                    <td className="px-4 py-3 text-[#A8C5B2]">
                      {m.flammable
                        ? 'Vulnerable to Fire ignition'
                        : m.cryoVulnerable
                          ? 'Brittle when struck by Frost shockwaves'
                          : 'Standard structural masonry'}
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
