# KAFE 101 — Browser Prototype (Stage 1)

This is the first browser-playable foundation for KAFE 101. It contains a procedural 3D Turkish coffeehouse environment and first-person walking controls.

## Current prototype
- Three.js 3D scene
- Turkish coffeehouse blockout with a central four-seat 101 table
- Stove, tea counter, cups, shelves, windows, lighting and environmental details
- First-person mouse look (pointer lock)
- WASD movement and Shift sprint
- Basic room/furniture collision
- Pause/resume with Escape

## Controls
- Click **KAFEYE GİR** to lock the mouse and start.
- **W A S D**: move
- **Mouse**: look around
- **Shift**: run
- **Esc**: pause / release mouse

## Run locally
Requires Node.js 22.12+.

1. Install dependencies: `npm install`
2. Start the local preview: `npm run dev`
3. Open the local address printed by Vite.

## Deploy to Vercel
Import this project into Vercel from a Git repository. Vercel should detect Vite automatically.
- Build command: `npm run build`
- Output directory: `dist`

## Project roadmap
1. Cafe environment and FPS foundation (current)
2. Seating, pickup/drop and object interaction
3. Tea preparation and social interactions
4. Complete 101 Okey mechanics
5. Four-player multiplayer with a Colyseus room server
6. Audio, animations, polish and optimization

The current build is a playable foundation, not the finished game. Placeholder geometry will be refined as the project progresses.


## Character model preview (Stage 1.1)
Four supplied GLB models are loaded from `public/characters/` and shuffled for the local visual preview. Display heights are normalized to approximate sizes. The models are static meshes with no animation rigs/clips. This preview is not yet the final multiplayer assignment system: unique player-to-character assignment will be implemented with the authoritative multiplayer room in a later stage.
