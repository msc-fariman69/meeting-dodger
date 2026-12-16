# Meeting Dodger

A portrait, three-lane comic endless runner built with Phaser 3.90.0, strict TypeScript and Vite. The game runs entirely in the browser and serves its artwork and audio from local files.

## Run locally

The project requires Node.js 22 or higher. Verification used Node.js 23.6.0 and npm 10.9.2. From the directory containing `package.json`, run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Use the left/right arrow keys, A/D, horizontal swipes or the on-screen arrows. Escape pauses or resumes. Best score and mute persist locally. One unprotected meeting collision ends the run.

```sh
npm run typecheck
npm test
npm run test:core
npm run build
npm run preview
```

Vitest and the Node test runner each passed all 20 shared simulation cases. The production output is in `dist/`. The entry point and asset URLs are relative, so the same build can be served at a nested path such as `/games/meeting-dodger/`.

## Moving meetings and pickups

**Reschedule** starts after 12 seconds. Its arrow shows where it will move. **Follow-up** can appear after 30 seconds. It tracks your lane while the question mark is visible. Dodge once the destination is clear. An exclamation mark means the meeting is locked in place.

The **Slow** pickup gives five seconds of 35% slower approaches. You still need to dodge. **Shield** absorbs one meeting and lasts up to 8.5 seconds. Each new pickup replaces the current effect.

## Structure

- `src/main.ts` contains the Phaser scenes, rendering, input, audio and local storage integration.
- `src/game/core/simulation.ts` contains the fixed-step game rules and perspective projection.
- `src/styles.css` defines the portrait shell and accessible controls.
- `public/assets/` contains the supplied runtime media, manifests and game tuning.
