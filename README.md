# Dragon Ball Z: Flight Arena

A playable Three.js flight game inspired by the supplied coastal-airfield reference. Fly a rigged, cel-shaded Goku through a projection-mapped environment, practice signature attacks, or clear a three-drone combat session.

![Dragon Ball Z Flight Arena above the Coastal Airfield](docs/flight-arena.webp)

## Run

```sh
npm install
npm run dev
```

For a production build, run `npm run build`, then `npm run preview`. The model, scenery, fonts, and interface assets are served locally. No API key or backend is required.

## Controls

| Action | Input |
| --- | --- |
| Fly forward, left, backward, right | W / A / S / D |
| Ascend / descend | Space / C |
| Boost | Hold Shift |
| Orbit the camera | Drag the scene or use arrow keys |
| Kamehameha, Ki Blast, Meteor Smash, Spirit Bomb | 1 / 2 / 3 / 4 |
| Repeat the last technique | Click the scene or press F |
| Recharge ki | Hold R, or click Charge ki |
| Transform / power down | T, or the form button beside Goku's name |
| Switch locked training target | Tab |
| Choose a flight session | Enter, the mode selector, or the training beacon |
| Sector map / control guide | M / H |
| Pause / resume | Esc |

On a phone or tablet, open **Flight pad** for directional and altitude controls. Tap a technique to cast it, and drag the scene to orbit the camera.

## Gameplay

Free roam starts immediately. Combat training restores health and ki, then deploys three moving drones. Attacks track the selected drone; move away from incoming energy shots to dodge them. Attacks consume ki and have individual cooldowns. Super Saiyan requires at least 75 ki, consumes 35 ki, and increases attack power.

Finishing a session shows target clears, time, and accuracy. The best successful time, sound preference, camera sensitivity, and render-quality setting are saved in local storage. The simulation pauses when its tab is hidden.

## Project Layout

- `src/App.tsx`: application shell, inputs, preferences, and session management.
- `src/game/FlightEngine.ts`: Three.js renderer, flight physics, targeting, combat effects, and drone behavior.
- `src/game/character.ts`: animated character, procedural flight poses, ink outlines, and fitted uniform insignia.
- `src/game/world.ts`: projection-mapped coastal environment and drone geometry.
- `src/components/`: interactive HUD, live sector map, touch controls, and menus.
- `public/assets/CREDITS.txt`: model attribution, artwork credits, and licenses.

WebGL 2 is preferred. When unavailable, a Canvas 2D compatibility renderer uses locally baked character images with the same flight simulation, targeting, energy system, and training objectives.

## Verification

With the production preview running on port 4173:

```sh
npx tsc --noEmit
npx playwright install chromium
node scripts/smoke-test.mjs
```

Use `BASE_URL` to test another origin. Browser captures are written to `/tmp/flight-arena-checks`, or to `ARTIFACTS` when specified. `scripts/bake-character.mjs` regenerates the compatibility character images from the real model using the running Vite development server.

This is an unofficial fan game. Dragon Ball characters and branding belong to their respective owners.