# Verification procedure

1. From a fresh checkout, use Node.js 22 or later. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run test:core` and `npm run build`.
2. Start `npm run dev`. Follow the [acceptance checklist](ACCEPTANCE-CRITERIA.md). Exercise loading and retry, menu, keyboard and touch controls, lane reversals, moving hazards, all five pickups, pause and tab visibility, collision, replay, home, audio and persisted preferences. Record browser versions and whether mobile tests ran on hardware or in emulation.
3. Review the runner through complete cycles, including bank and recovery in both directions and the collision-to-results transition. Capture gameplay at 540 × 960 and a narrow mobile viewport. Compare against the owner-supplied references when available and record if a reference was unavailable.
4. Run `npm run preview` and check the production output at both the site root and a nested static path. Inspect request failures and console errors.
5. Keep screenshots, raw logs and the detailed implementation report in the ignored local QA paths. Share a summary without private paths, browser profiles or account details.

For the optional frame regression check, use a locally installed copy of Playwright and Chrome. Set `PLAYWRIGHT_MODULE` to the Playwright module URL if it is installed outside this checkout. With Vite running at `http://127.0.0.1:5173/`, run `node scripts/check-runner.mjs`. The script captures the runtime atlas and checks frame connectivity, opacity, pause and reversal.
