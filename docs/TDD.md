# Technical Design Document — MVP

## Stack and packaging
Phaser 3 (use 3.90.0 as baseline, not a claim of latest), TypeScript strict, Vite, npm lockfile, Vitest for pure logic tests. HTML/CSS for container and accessible overlay controls. No React, backend, database, physics engine, real 3D or network runtime dependencies. Use `Phaser.AUTO`, fixed logical canvas 540×960, `Phaser.Scale.FIT` and `CENTER_BOTH`; viewport fit, safe-area CSS and letterboxing. Preserve aspect ratio. Browser targets: recent desktop Chrome/Firefox/Edge and mobile Safari/Chrome; report actual device coverage. Pin resolved dependencies; use a supported Node version for chosen Vite release and document it.

Use the checked-in runtime files in `public/assets`. Vite serves `public` contents at base URL and copies them into `dist`. Resolve all manifest paths via `import.meta.env.BASE_URL + path` (strip any leading slash); support nested deployment paths. Reference images never enter production output. No remote image calls. Load master manifest, game-config and submanifests in Boot; preload images/audio and sprite sheet; report missing/failed assets with retry UI rather than silently substituting placeholder art. Audio failures can degrade to muted play with warning. Do not recreate art with primitives; primitives are acceptable for floor streaks, ground shadows, HUD panels and focus indicators only.

## Source structure
```
src/
  main.ts
  game/character.ts
  game/core/simulation.ts
  styles.css
scripts/{test-core,check-runner}.mjs
tests/{core-cases.mjs,simulation.test.js}
```
Keep pure simulation independent from Phaser. Avoid unnecessary abstractions; module names may vary if responsibilities remain clear. States: BOOT, MENU, RUNNING, PAUSED, DYING, GAME_OVER. Pause overlay belongs to Runner; DYING plays impact and freezes movement before result. State transitions must be idempotent. Reset score, lane, spawn state, entities, power-up, simulation clocks, effects and listeners on replay; preserve best/mute. Home disposes the run. Background tab pauses and requires explicit resume; prevent a time jump on resume.

## Perspective projection
Read `environment/corridor-layout.json` and `game-config.json`; the latter contains equivalent starting settings. Normalize values then convert to 540×960. Depth `d` starts at 0 (horizon), 1 is player ground plane, 1.25 despawns. For lane index `l`, use perspective interpolation:
```
x = W * (vx + (nearX[l] - vx) * d)
y = H * (vy + (nearY - vy) * d)
size = nearSize * max(farScale, d)
```
Here `vx=.5`, `vy=.32`, `nearY=.90`, near centers `[.19,.5,.81]`. See `game-config.json` for current tuning. Objects in the same row use same depth. Sort by depth (far first), layer background < floor streaks < world shadows/objects/player by depth < effects < HUD. Player ground anchor at d=1. Objects behind player must render in front if appropriate until despawn. Draw separate elliptical ground shadows (avoid double shadow if visible on art). Use object manifest origin `(0.5,0.9375)` for conventional props. The runtime runner atlas uses the origin `(0.5,157/272)` with a matching vertical offset for ground contact. Resize by display dimensions; never stretch sprites non-uniformly. Animate separate perspective floor markers with the same depth rate; corridor PNG is static, not a seamless tile. A fixed background is an MVP trade-off; if movement looks insufficient, add carefully calibrated moving floor markings and small speed lines, not a new environment without approval.

## Simulation
Fixed 60 Hz logical steps using accumulator, cap frame delta to 100ms, discard backlog when paused or tab hidden. Render interpolated positions when useful. Maintain world depth and previous depth for each object; `d += effectiveSpeed * dtSeconds`. Speed = min(0.70,0.36+0.003*elapsedSeconds), Coffee multiplies speed by 1.25 and Time-out multiplies it by 0.65. Spawn gap = max(1.05,1.65-0.005*elapsedSeconds). Delay first row 0.8s. These are provisional tuning defaults, stored in config. Movement from horizon to player is ~2.78s initially, ~1.14s at boosted cap. Separate elapsed simulation time from wall clock. Lane switch uses 160 ms cubic interpolation that accounts for current lane velocity when retargeting in continuous lane coordinate [0,2]. Check actual interpolated lane coordinate at impact, not target lane. Input must remain responsive during play; no game input while paused.

## Spawning and fairness
Seedable random source for unit tests; normal random for play. One hazard max per row; optional pickup in a different lane with chance 0.22 on ordinary rows. During DND spawn no hazards. Use row spacing in depth and earliest possible arrival under worst-case speed, not a timer alone: minimum depth gap >= (0.70*1.25)*0.65 = 0.56875 between hazard rows. If previous hazard row is too close to horizon, defer spawning, including when speed changes. Ensure each row permits at least two unblocked lanes and sufficient switch time; do not assume power-up immunity in fairness calculations. Do not spawn on top of an existing object. Discard missed pickups beyond exitDepth. Spawning waits when 23 entities are active. Moving hazards reserve one final lane and lock by depth 0.41. Follow-up updates its target until depth 0.24. Special rows omit pickups. Use a single ordered update loop; pooling optional unless profiling justifies it.

## Collision and score
Use lane/depth logical collision, not padded texture rectangle. At the first crossing `prevD < 1 && d >= 1`, evaluate player's interpolated lane coordinate at crossing time (or equivalent fixed-step interpolation). Hit if absolute lane distance <=0.38. Process crossings ordered by crossing fraction and stable ID; use hazard first on exact tie (normally cannot share lane). Remove or mark object resolved once, so later steps cannot duplicate score/sound. For hazard: if hit & unprotected, transition DYING once; hit & protected, consume with effect and no score; no hit, +1 once. Pickup activates only on hit, no points. DND removes outstanding hazards without scoring. Near miss may trigger sweat effect but never change logical score. Expire protection by simulation clock before evaluating an impact at same time; at exact expiry, unprotected. Write best only after game over, `max(saved,score)`; `newRecord=score>bestAtStart`.

## Animation and presentation
At startup `game/character.ts` builds a 12-frame atlas from four aligned full-body illustrations and their mirrored recovery sequence. The player renders one full pose per frame. Atlas preparation preserves the orientation of the hair and backpack lettering. Running uses 14 frames per second as its baseline, scales cadence with speed and syncs footsteps with the stride. Lane switching adds smoothed whole-character bank and lift. Collision starts recoil from the current pose and then shows the matching fallen illustration. Effects are capped at 24. Reduced motion suppresses camera shake and limits movement effects.

## Audio and storage
Read audio-manifest; map each original audio ID to `sfx:` + id (master manifest key); use base-relative URLs, master volume .65 and per-event suggested volume/cooldown. Unlock via Start user gesture. Footstep cadence linked to animation, cycle three sounds; stop on pause/game over. Play alerts sparingly, collision once, then game-over or new-record (not both). No background music. Pause/resume timers use simulation time. Mute applies globally and persists; if localStorage inaccessible, use in-memory fallback. Validate parsed best as finite nonnegative integer; recover corrupt data. No personal data or analytics. No audio autoplay.

## Testing and deployment
Unit-test pure projection, lane clamp, score once, swept collision, fair spawn, speed caps, power-up replace/expiry/pause, storage fallback, replay reset. Browser smoke tests for loading, UI and input, responsive canvas, mute/pause/replay, no missing assets, static production preview including nested base URL. Capture screenshots at 540×960, narrow phone and desktop; compare to reference. Build and test before claiming completion. Document commands, dependency versions, failures and actual results. See acceptance checklist. Official references: https://docs.phaser.io/api-documentation/3.90.0/typedef/types-textures ; https://docs.phaser.io/api-documentation/3.90.0/constant/scale ; https://vite.dev/guide/assets ; https://vite.dev/guide/build .
