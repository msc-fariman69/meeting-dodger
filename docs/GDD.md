# Game Design Document — Meeting Dodger (MVP v1)

## Vision
A humorous, short-session, portrait web endless runner set in a software development office. The player, an illustrated office runner, escapes unexpected meetings and interruptions. The visual direction is hand-drawn 2D comic art with perspective depth, not a real 3D game. Tagline: “Just one more meeting... Run!”

## Core loop
Start → automatic run → switch between three lanes to avoid meeting hazards → collect optional power-ups → increasing difficulty → collision ends run → score/best → replay. There is no finite win condition. One unprotected hit ends the run; no lives/health system even if shown in older concept art. No jump, slide, multiplayer, backend, login, online leaderboard or monetization.

## Controls
Desktop: Left/Right arrows or A/D; Escape pauses/resumes during gameplay. Mobile: horizontal swipe, one lane per gesture; accessible left/right touch buttons as alternative. The runner advances automatically. No movement outside lanes 0–2. A new input can retarget an ongoing lane switch from the current position. Start/replay/home/pause/mute have accessible labels and keyboard activation. Clear gestures on pointercancel/blur.

## Hazards and scoring
Quick Sync, Alignment, Just 5 Mins!, Quick Call, Hotfix. These five hazards hold their lane. Reschedule can appear after 12 seconds and shifts to an adjacent lane. Follow-up can appear after 30 seconds and tracks the player's lane during its approach. A lock cue signals the final lane. Score +1 once per obstacle actually avoided (not on spawn; not when cleared by a power-up). Passing outside the collision width is a dodge. A protected impact consumes the obstacle, not a life, and adds no score. Missed pickups have no effect. New record only if score strictly exceeds saved best at end of run. HUD shows score and max(previous best,current score), while persistence occurs on game over. No points for distance/time alone.

## Power-ups (initial tuning)
- Focus Mode: immunity for 5 seconds.
- Coffee Boost: immunity and 1.25× world speed for 4 seconds.
- DND Mode: clear all current obstacles without scoring, suppress new hazards for 3 seconds; pickups may continue. DND uses the same active-effect slot.
- Time-out slows the world to 65% speed for 5 seconds. Collisions remain active.
- Safety Pass absorbs one hit and expires after 8.5 seconds if unused.
- Only one active effect: picking another replaces it and resets duration; same type refreshes, never stacks multipliers. Timers use simulation time and freeze when paused. DND removal is permanent, not restored on expiry. No hidden invulnerability after expiry. Spawning must preserve a safe decision window even when an effect expires.

## Challenge and tone
Start slow, then increase speed and shorten spawn gaps with caps. Spawn at most one obstacle per row for MVP. Keep gaps fair at maximum boosted speed. No unfair instant losses or unavoidable rows. Humor is about familiar work situations, not targeting real colleagues. Use “Meeting Got You!” and “It was supposed to be just 5 minutes...” on loss. English UI as in reference art.

## Screens
Loading: developer badge and progress. Start: developer badge, title, character, tagline, play, mute; Gameplay: score/best, pause, power-up countdown, corridor; Pause: resume/home/mute, freeze run; Game over: developer badge, heading, fallen character, score/best, replay/home, record badge if earned.
