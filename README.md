# Castle Destroyer — The Fall of Dynasties

**Academic Title:** Physics-Based Castle Destroyer — Projectile Movement, Collision Detection and Destructible Structures

A cinematic medieval siege game engineered as a final-year Computer Science project demonstrating real-time 2D rigid-body physics (Matter.js + HTML5 Canvas), 3D architectural castle reconnaissance (Three.js), procedural Web Audio soundscapes, salted PBKDF2 local authentication, and calibrated tactical rubric scoring.

## Key Features

- **Four Dynasties & Twelve Playable Chapters:** The Princess Dynasty (Ch. 01–03), The Dragon Dynasty (Ch. 04–06), The River Dynasty (Ch. 07–09), and The Shadow Dynasty (Ch. 10–12).
- **Interactive Medieval Campaign Atlas:** Painterly realm map with animated chapter pathways, distinct castle-shaped chapter markers, star tracking (36 stars total), and progressive chapter/dynasty unlocking.
- **Real-Time Physics Simulation:** Fixed-timestep 60 Hz loop with 2 physics substeps (120 Hz integration), pre-launch tower stabilization, parameter-matched trajectory prediction, reduced-mass kinetic collision damage, persistent-contact cooldown filtering, and chain-reaction collapse scoring.
- **Interactive 3D Architectural Preview:** Three.js PBR diorama (`ACESFilmicToneMapping` + `RoomEnvironment`) rendered directly from each chapter's modular castle blueprint with exploded-layer structural inspection.
- **Six Progressively Unlocked Projectiles:** Standard Stone, Heavy Iron, Reinforced Stone, Elastic Projectile, Fire Projectile, and Frost Projectile (clearly distinguishing classical physical properties from fictional special siege effects).
- **Local Demonstration Authentication & Persistence:** Browser-only Web Crypto API salted PBKDF2 (SHA-256, 100,000 iterations) verification with separate per-player LocalStorage progression, guest mode, JSON export, and validated JSON import.
- **Calibrated Siege Commander Rubric:** Post-chapter tactical mastery evaluation via `/api/siege-assessment` powered by Gemini Decision 1 (`gemini-decision-1`).

## Installation & Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run start
```

Type-check:

```bash
npm run lint
```

## Gameplay Controls

- **Mouse / Touch:** Drag backward near the trebuchet and release to fire, or adjust Angle & Power sliders in the bottom command dock.
- **Keyboard:** `ArrowUp/Down` (or `W/S`) Angle · `ArrowLeft/Right` (or `A/D`) Power · `1–6` Switch Projectile · `Space/Enter` Launch · `R` Restart · `P/Esc` Pause.

## Testing Checklist

1. **Authentication:** Register a local account, sign out, confirm saved progress persists on sign-in, and verify isolated Guest Mode progress.
2. **Progression:** Verify only Chapter 01 is unlocked initially; complete Chapter 01 (≥ 60% destruction) to unlock Chapter 02, and verify Dynasty intros trigger when entering new dynasties.
3. **Physics Stability:** Verify castles stand at 0% damage before launching the first shot, trajectory preview aligns with flight path, and heavy impacts trigger debris, sound effects, and chain reactions.
4. **Portability & Settings:** Test JSON export/import, audio sliders, graphics quality, reduced motion, and confirmed campaign reset.

## Known Limitations

- Core destruction physics runs in 2D planar cross-section (Matter.js), while Three.js renders interactive 3D architectural reconnaissance models.
- Accounts and saved progress are stored locally in browser `LocalStorage` for demonstration purposes without a cloud database server.
- Tactical rubric scoring requires `GEMINI_API_KEY` configured in the server environment.
