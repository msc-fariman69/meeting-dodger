# Implementation handoff

Meeting Dodger is an existing Phaser game. Start with [the README](../README.md), the [game design](GDD.md), [technical design](TDD.md), [art guide](ART-STYLE-GUIDE.md), [asset audit](ASSET-AUDIT.md) and [acceptance criteria](ACCEPTANCE-CRITERIA.md). Follow the workspace's `AGENTS.md` when available. The game configuration and asset manifest in `public/assets/` describe current tuning and runtime media.

Keep the three-lane runner browser-only. Preserve the approved comic artwork, character identity and developer badge and personalized backpack. Use the existing Phaser scenes and deterministic simulation for changes. Keep runtime paths base-relative, and retain keyboard, touch and reduced-motion support. When an asset issue needs attention, identify the file and capture the problem in the game.

Follow the [verification procedure](VERIFY-IMPLEMENTATION-PROMPT.md) for each release and record the commands and outcomes.
