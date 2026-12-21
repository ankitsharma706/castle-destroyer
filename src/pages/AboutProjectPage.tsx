import { TopNav } from '../components/TopNav';

export function AboutProjectPage() {
  return (
    <div
      style={{ backgroundImage: 'var(--bg-gradient)' }}
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <TopNav />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-5xl space-y-12 px-6 pt-24 pb-20 focus:outline-none"
      >
        {/* Academic Title Header */}
        <header className="border-b border-[var(--panel-border)] pb-8">
          <p className="font-cinzel text-xs font-semibold tracking-[0.28em] text-[var(--accent-2-ink)]">
            FINAL-YEAR COMPUTER SCIENCE PROJECT DOCUMENTATION
          </p>
          <h1 className="font-manrope mt-3 text-3xl font-light tracking-tight text-[var(--text)] sm:text-4xl">
            Physics-Based Castle Destroyer — Projectile Movement, Collision Detection and
            Destructible Structures
          </h1>
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            Game Edition: Castle Destroyer — The Fall of Dynasties · Real-Time 2D Rigid-Body
            Physics, 3D Architectural Reconnaissance & Calibrated Tactical Scoring
          </p>
        </header>

        {/* 1. Introduction & 2. Problem Statement */}
        <section className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">01. Project Introduction</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
              Castle Destroyer — The Fall of Dynasties is a browser-based medieval siege simulation
              and game designed to demonstrate rigid-body physics, ballistic projectile motion,
              broad-phase and narrow-phase collision detection, and structural chain-reaction
              destruction inside an immersive four-dynasty campaign. Rather than isolating physics
              into abstract laboratory charts, every mechanical principle is embedded directly into
              interactive gameplay across twelve handcrafted fortresses.
            </p>
          </div>
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">02. Problem Statement</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
              Many web-based destruction games rely on prerecorded animations, single-sprite
              hitboxes, or unstable physics stacks that collapse prior to user input or suffer from
              persistent resting-contact damage. Achieving stable pre-launch multi-story structures,
              accurate trajectory prediction synchronized with physics integration, and deterministic
              impulse-based material fracture in real time at 60 FPS remains a non-trivial
              engineering challenge.
            </p>
          </div>
        </section>

        {/* 3. Objectives & 4. Proposed Methodology */}
        <section className="grid grid-cols-1 gap-8 border-t border-[var(--panel-border)]/65 pt-8 md:grid-cols-2">
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">03. Objectives</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--text-muted)]">
              <li>
                Simulate projectile launch velocity, gravitational acceleration, air drag, and wind
                forces using a fixed-timestep rigid-body physics engine.
              </li>
              <li>
                Construct statically stable, multi-material medieval castles composed of individual
                rigid bodies with configurable density, friction, restitution, and durability.
              </li>
              <li>
                Prevent false resting-contact damage through impact-speed gating and per-body-pair
                collision cooldown windows.
              </li>
              <li>
                Provide real-time 3D architectural castle reconnaissance (Three.js) alongside a 12-
                chapter progression campaign and local PBKDF2-verified user accounts.
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">04. Proposed Methodology</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
              The simulation separates the physics loop from React UI reconciliation. Matter.js runs
              inside an isolated engine controller at 60 Hz with two substeps per tick (120 Hz
              effective integration) and clamped frame delta times. Pre-launch structural settling
              stabilizes towers before the first projectile is released. Collision impulse energy is
              evaluated using reduced effective mass and relative velocity, translating physical
              momentum directly into material fracture states, debris particles, procedural audio,
              and chain-reaction scoring.
            </p>
          </div>
        </section>

        {/* 5. System Architecture Diagram (Accurate SVG) */}
        <section className="border-t border-[var(--panel-border)]/65 pt-8">
          <h2 className="font-cinzel text-lg text-[var(--text)]">05. System Architecture</h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Decoupled presentation, state persistence, real-time physics simulation, 3D WebGL
            reconnaissance, and server-side tactical rubric evaluation.
          </p>

          <div className="mt-5 overflow-x-auto rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5 shadow-sm">
            <svg
              viewBox="0 0 880 310"
              className="w-full min-w-[680px]"
              role="img"
              aria-label="System Architecture Diagram"
            >
              {/* Presentation Layer */}
              <rect x="20" y="20" width="840" height="64" rx="6" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
              <text x="440" y="45" textAnchor="middle" fill="var(--accent-2-ink)" fontSize="11" fontWeight="600" fontFamily="Cinzel">
                PRESENTATION & ROUTING LAYER (React 19 · React Router · Tailwind CSS · Motion)
              </text>
              <text x="440" y="67" textAnchor="middle" fill="var(--text)" fontSize="12" fontFamily="Inter">
                Homepage · Campaign Atlas · Dynasty Intros · Chapter Briefing · Gameplay HUD · Profile · Docs
              </text>

              {/* Arrows down */}
              <path d="M160 84v28M440 84v28M720 84v28" stroke="var(--panel-border)" strokeWidth="1.6" />

              {/* Core Engine Modules */}
              <rect x="20" y="112" width="260" height="84" rx="6" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
              <text x="150" y="138" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="600">
                SiegeEngine (Matter.js + Canvas)
              </text>
              <text x="150" y="158" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                120Hz Substepped Rigid Bodies
              </text>
              <text x="150" y="176" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                Trajectory Match · Damage · Debris
              </text>

              <rect x="310" y="112" width="260" height="84" rx="6" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
              <text x="440" y="138" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="600">
                Castle3DViewer & SoundEngine
              </text>
              <text x="440" y="158" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                Three.js PBR Diorama (RoomEnv)
              </text>
              <text x="440" y="176" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                Web Audio API Procedural Synth
              </text>

              <rect x="600" y="112" width="260" height="84" rx="6" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
              <text x="730" y="138" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="600">
                State, Crypto Auth & Rubric API
              </text>
              <text x="730" y="158" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                Zustand · Web Crypto PBKDF2
              </text>
              <text x="730" y="176" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                /api/siege-assessment (Decision 1)
              </text>

              {/* Arrows down */}
              <path d="M150 196v28M440 196v28M730 196v28" stroke="var(--panel-border)" strokeWidth="1.6" />

              {/* Data & Storage Layer */}
              <rect x="20" y="224" width="405" height="64" rx="6" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
              <text x="222" y="250" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="600">
                Campaign Blueprints & Material Registry
              </text>
              <text x="222" y="270" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                4 Dynasties · 12 Castle Blueprints · 12 Wall Types · 6 Projectiles
              </text>

              <rect x="455" y="224" width="405" height="64" rx="6" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
              <text x="657" y="250" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="600">
                Client LocalStorage Persistence
              </text>
              <text x="657" y="270" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                Salted Account Hashes · Per-Player Progress · Export / Import JSON
              </text>
            </svg>
          </div>
        </section>

        {/* 6. Technology Stack */}
        <section className="border-t border-[var(--panel-border)]/65 pt-8">
          <h2 className="font-cinzel text-lg text-[var(--text)]">06. Technology Stack</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Frontend Core', 'React 19, TypeScript, Vite, React Router'],
              ['2D Rigid-Body Physics', 'Matter.js (Fixed 60Hz + 2 Substeps) + HTML5 Canvas'],
              ['3D Architectural Preview', 'Three.js (ACES Filmic PBR, RoomEnvironment, OrbitControls)'],
              ['State & Styling', 'Zustand, Tailwind CSS v4, Motion, Lucide Icons'],
              ['Audio Synthesis', 'Web Audio API Procedural Engine & Howler.js'],
              ['Local Security & Rubric', 'Web Crypto API (Salted PBKDF2), LocalStorage, Gemini Decision 1'],
            ].map(([label, desc]) => (
              <div key={label} className="rounded border border-[var(--panel-border)] bg-[var(--panel)]/90 p-4 shadow-sm">
                <p className="font-semibold text-[var(--accent-2-ink)]">{label}</p>
                <p className="mt-1 text-[var(--text)]">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7-10. Physics & Gameplay Implementation + Flowchart */}
        <section className="space-y-6 border-t border-[var(--panel-border)]/65 pt-8">
          <h2 className="font-cinzel text-lg text-[var(--text)]">
            07–10. Core Physics, Collision, Structure & Scoring Implementation
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[var(--text)]">07. Projectile Motion</h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                Initial velocity components are computed from launch angle θ and scaled launch power
                as vₓ = v₀ cos(θ) and vᵧ = −v₀ sin(θ), moderated by each projectile&apos;s inertial
                power multiplier. Air resistance applies exponential damping (1 − frictionAir) per
                step alongside gravity and chapter-specific horizontal wind acceleration. The dotted
                trajectory preview steps through the identical discrete recurrence to guarantee arc
                alignment.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[var(--text)]">
                08. Collision Detection & Response
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                Matter.js broad-phase spatial grids prune non-overlapping AABBs before narrow-phase
                Separating Axis Theorem (SAT) manifold calculation. On collisionStart, relative
                impact velocity v_rel and reduced mass m_eff = (m₁m₂)/(m₁+m₂) compute kinetic impact
                energy E_k = ½ m_eff v_rel². A 175 ms per-pair cooldown prevents resting blocks from
                accumulating phantom contact damage.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[var(--text)]">
                09. Destructible Castle Structures
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                Each fortress is assembled from modular pillars, lintels, walls, gates, and pitched
                roof polygons across twelve defensive wall tiers (Wooden Palisade through Imperial
                Dynasty Wall). Blocks transition visually through Intact (76–100% HP), Light Cracks
                (51–75%), Deep Cracks (26–50%), Critical (1–25%), and Destroyed (0%) states,
                spawning rigid debris fragments and dust plumes upon structural failure.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[var(--text)]">
                10. Scoring & Campaign Progression
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                Score accrues from destroyed structural components weighted by material difficulty,
                chain-reaction collapse multipliers, unused projectile bonuses, and chapter
                completion rewards. Destruction percentage combines lost durability and foundation
                displacement. Reaching the 1-star threshold (60%+ default) unlocks the next chapter;
                clearing three chapters unlocks the next dynasty (36 stars total).
              </p>
            </div>
          </div>

          {/* Implementation Flowchart SVG */}
          <div className="overflow-x-auto rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5 shadow-sm">
            <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-[var(--accent-2-ink)] uppercase">
              Fixed-Timestep Simulation & Collision Pipeline Flowchart
            </p>
            <svg
              viewBox="0 0 880 110"
              className="w-full min-w-[680px]"
              role="img"
              aria-label="Simulation Loop Flowchart"
            >
              {[
                ['1. Aim & Launch', 'Angle · Power · Ammo'],
                ['2. 120Hz Substep', 'Gravity · Wind · Drag'],
                ['3. SAT Collision', 'v_rel · Reduced Mass'],
                ['4. Material Damage', 'Cooldown · Resistance'],
                ['5. Cascade Check', 'Debris · Chain Bonus'],
                ['6. Save & Rubric', 'Stars · LocalStorage'],
              ].map(([title, sub], i) => {
                const x = 10 + i * 146;
                return (
                  <g key={title}>
                    <rect x={x} y="18" width="130" height="72" rx="5" fill="var(--bg)" stroke="var(--panel-border)" strokeWidth="1.5" />
                    <text x={x + 65} y="47" textAnchor="middle" fill="var(--text)" fontSize="11" fontWeight="600">
                      {title}
                    </text>
                    <text x={x + 65} y="68" textAnchor="middle" fill="var(--text-muted)" fontSize="10">
                      {sub}
                    </text>
                    {i < 5 && (
                      <path
                        d={`M ${x + 130} 54 L ${x + 146} 54`}
                        stroke="var(--accent)"
                        strokeWidth="1.6"
                        markerEnd="none"
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* 11-14. Testing, Observations, Limitations, Future Scope */}
        <section className="grid grid-cols-1 gap-8 border-t border-[var(--panel-border)]/65 pt-8 md:grid-cols-2">
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">11. Testing Methodology</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-muted)]">
              <li>
                Static equilibrium validation: confirm all 12 castle blueprints remain at 0%
                pre-launch damage after initial settling.
              </li>
              <li>
                Trajectory fidelity testing: compare predicted trajectory dots against actual stone
                and iron projectile impacts under calm and windy chapters.
              </li>
              <li>
                Persistence & security testing: verify salted PBKDF2 hashing, guest/account
                isolation, logout data retention, JSON export/import validation, and chapter locking.
              </li>
              <li>
                Cross-viewport responsiveness: verify desktop (1920×1080, 1366×768), tablet, and
                mobile landscape canvas scaling and input handlers.
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">12. Engineering Observations</h2>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
              Running two physics substeps per 60 Hz tick with elevated position and velocity solver
              iterations eliminates vertical stack jitter in 4-tier keeps while preventing high-speed
              iron projectiles from tunneling through thin timber beams. Separating React state from
              the Canvas animation loop maintains responsive frame pacing during dense debris
              cascades.
            </p>
          </div>
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">13. Limitations</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-muted)]">
              <li>
                Core gameplay physics operates in a 2D planar cross-section (Matter.js) while the
                Three.js viewport serves architectural reconnaissance rather than 3D fracture.
              </li>
              <li>
                Authentication and campaign persistence are local to the active browser storage
                (LocalStorage) and do not synchronize across devices automatically.
              </li>
              <li>
                Fire and Frost projectile special abilities are gameplay abstractions layered atop
                classical rigid-body mechanics and are labeled accordingly.
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">14. Future Scope</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-muted)]">
              <li>
                Real-time 3D Voronoi structural fracture using WebAssembly rigid-body physics.
              </li>
              <li>
                Custom fortress level editor allowing players to design, validate equilibrium, and
                share JSON castle blueprints.
              </li>
              <li>
                Dynamic weather coupling affecting friction coefficients on wet stone battlements.
              </li>
            </ul>
          </div>
        </section>

        {/* 15. References & 16. Project Team Information */}
        <section className="grid grid-cols-1 gap-8 border-t border-[var(--panel-border)]/65 pt-8 md:grid-cols-2">
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">15. References</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[var(--text-muted)]">
              <li>
                Brummitt, L. — Matter.js 2D Rigid-Body Physics Engine Documentation (SAT collision
                detection and Verlet/impulse constraint solver).
              </li>
              <li>
                Ericson, C. (2004). Real-Time Collision Detection. Morgan Kaufmann Publishers.
              </li>
              <li>
                Millington, I. (2010). Game Physics Engine Development (2nd Ed.). CRC Press.
              </li>
              <li>
                W3C Web Cryptography API Specification — PBKDF2 Key Derivation & SHA-256 Digest.
              </li>
              <li>
                Three.js WebGL Documentation — Physically Based Rendering & PMREM Environment Maps.
              </li>
            </ol>
          </div>
          <div>
            <h2 className="font-cinzel text-lg text-[var(--text)]">16. Project Team Information</h2>
            <div className="mt-3 space-y-2 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)]/90 p-5 text-xs text-[var(--text)] shadow-sm">
              <p>
                <span className="font-semibold text-[var(--text-muted)]">Academic Title:</span> Physics-Based Castle
                Destroyer — Projectile Movement, Collision Detection and Destructible Structures
              </p>
              <p>
                <span className="font-semibold text-[var(--text-muted)]">Department:</span> Computer Science & Engineering
                (Final-Year Project Submission)
              </p>
              <p>
                <span className="font-semibold text-[var(--text-muted)]">Submitted By:</span> To be filled by project
                author(s) prior to viva presentation
              </p>
              <p>
                <span className="font-semibold text-[var(--text-muted)]">Project Guide / HOD:</span> To be filled per
                institution evaluation sheet
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
