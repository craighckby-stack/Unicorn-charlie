# Unicorn @ charlie

A photorealistic, 35mm-backdrop 2D action platformer built with React, TypeScript, HTML5 Canvas, and Web Audio. Ride astride **Starlight the Unicorn** as Craig across **666 unique multi-directional realms**, loot hidden treasure chests, unleash horn blasts and unicorn rushes, and duel rival unicorn bosses on every single stage.

## Screenshots

| Title Screen & Stage 1–666 Picker | Green Valley Multi-Tier Action |
| :---: | :---: |
| ![Title Screen](docs/screenshots/title-screen.png) | ![Green Valley Gameplay](docs/screenshots/gameplay-action.png) |

| Volcanic Caves Rival Unicorn Boss Fight | Mobile Touch Controls |
| :---: | :---: |
| ![Rival Unicorn Boss Fight](docs/screenshots/boss-battle.png) | <img src="docs/screenshots/mobile-controls.png" alt="Mobile Touch Controls" width="320" /> |

## Features

- **666 Unique Multi-Directional Levels**: Deterministically generated stages (`1–666`) spanning five distinct biomes (*Green Valley*, *Volcanic Caves*, *Frostbite Tundra*, *Kidney Black Market*, and *The Dark Keep*) with branching **West**, **East**, **Sky Canopy**, and **Subterranean Crypt** routes.
- **Rival Unicorn Bosses on Every Stage**: Each realm culminates in a multi-phase battle against a named rival unicorn (*Obsidian*, *Crimson*, *Glacial*, *Golden*, or *Emerald*), ending with **Malakor, 666th Sovereign** on Stage 666, tracked with an on-screen Boss Compass.
- **Treasure Chests & Powerups**: Every level hides 6–11 lootable treasure chests containing extra hearts, full Rush energy, score hoards, and timed **2x Overcharge** horn blasts.
- **Photorealistic 35mm Visuals & Lightweight Lighting**: Real-life photographic character cutouts with chromakey compositing, 35mm parallax backdrops, procedural terrain textures, film grain, and a **High / Low FX** toggle for mobile performance.
- **Procedural Web Audio & Foley**: Dynamic biome-tuned soundtrack, hoofstep foley, horn-blast chimes, and convolution reverb with an instant **Music On / Off** toggle.
- **Desktop & Mobile Ready**: Full keyboard support plus spacious, thumb-friendly mobile touch controls and a direct **Stage 1–666 Picker** on the Title and Pause menus.
- **Local Progress Saving**: Automatically remembers your highest reached stage and best score in browser `localStorage`.

## Controls

### Keyboard
| Action | Keys |
| :--- | :--- |
| Move Left / Right | `A` / `D` or `←` / `→` |
| Jump / Double Jump | `Space`, `W`, or `↑` |
| Horn Blast | `X`, `J`, or `Z` |
| Unicorn Rush | `C`, `K`, or `Shift` |
| Advance Dialogue | `E` |
| Pause / Resume | `P` or `Esc` |

### Mobile / Touch
- Dedicated left-hand **Move Left / Right** buttons with generous spacing to prevent accidental double-presses.
- Right-hand **Blast**, **Rush**, and **Jump** action buttons.

## Getting Started

### Prerequisites
- Node.js 18+ (or Bun)

### Installation & Development
```bash
# Install dependencies
npm install

# Start the development server (runs on http://localhost:3000)
npm run dev
```

### Build & Typecheck
```bash
# Type-check with TypeScript
npm run lint

# Create a production build in dist/
npm run build

# Preview the production build locally
npm run preview
```

## Project Structure

```text
├── docs/
│   └── screenshots/         # Live desktop & mobile screenshots for README
├── index.html               # App entry HTML & page metadata
├── LICENSE                  # MIT License
├── package.json             # Scripts and dependencies
├── src/
│   ├── App.tsx              # HUD, Stage 1–666 picker, overlays, and touch controls
│   ├── assets/images/       # 35mm biome backdrops, hero, enemies, chests & boss sprites
│   └── game/
│       ├── audio.ts         # Web Audio synthesizer, foley, and biome reverb
│       ├── engine.ts        # Fixed-timestep 60 FPS game loop, 2D camera & AI
│       ├── levels.ts        # Deterministic 666-level generator & multi-tier layouts
│       ├── lighting.ts      # Contact shadows, dynamic light halos & color grading
│       ├── physicsAndRig.ts # Sprite grounding, Verlet manes/tails & compass helpers
│       ├── sprites.ts       # Chromakey sprite preloader & cache
│       ├── textures.ts      # Procedural terrain texture synthesis
│       └── types.ts         # Core TypeScript interfaces
```

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Rendering & Audio**: HTML5 Canvas 2D, Web Audio API

## License

Created by Craig (`Craighckby@gmail.com`). Licensed under the [MIT License](LICENSE).
