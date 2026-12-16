# Acceptance checklist

Use the [verification procedure](VERIFY-IMPLEMENTATION-PROMPT.md) to collect evidence. The detailed report and screenshots are local QA artifacts.

| ID | Acceptance | Verification |
|---|---|---|
| A01 | `npm ci`, dev, typecheck, both test commands and production build succeed with documented Node version | CLI logs |
| A02 | All 41 manifest media files resolve from public base; no failed image requests; graceful audio error | Browser network + console |
| A03 | Start, pause, resume, game over, replay, home work; repeated transitions don't duplicate listeners | Browser smoke |
| A04 | Portrait 9:16 composition fits phone/desktop without stretch/clipped UI; safe touch areas | Screenshots, real device if available |
| A05 | Runner uses supplied art, 12-frame full-body run with coherent turn and impact transitions, same character identity, coherent shadows/scale; no placeholder art | Visual review against reference |
| A06 | Corridor perspective and movement readable, consistent depth order, no distracting static-floor illusion | Visual playtest |
| A07 | Keyboard, swipe and touch controls move exactly within three lanes; no stuck gestures | Input tests |
| A08 | One unprotected collision ends run; no tunneling at speed cap or during lane switch | Unit + gameplay |
| A09 | Each avoided hazard scores exactly once; pickups and destroyed hazards do not score | Unit tests |
| A10 | Speed/gaps bounded, all rows have escape lanes, minimum arrival gap maintained even under boost | Seeded spawn tests |
| A11 | All five pickups have correct effects, replacement and exact expiry. Pause freezes timers | Unit + gameplay |
| A12 | Pause/tab-hide stops simulation and footsteps, resume does not jump ahead | Browser smoke |
| A13 | Replay resets run and preserves best/mute; corrupted/blocked storage graceful; tied score not new record | Unit + browser |
| A14 | Audio unlocked via start, no autoplay, no repeated alerts, mute persists, only one end jingle | Browser listening test |
| A15 | Effect cap, reduced motion, keyboard focus, accessible labeled controls | Inspect + browser |
| A16 | Production preview works under nested base without missing assets | Build + serve |
| A17 | 10-minute playtest with no growing object/listener counts; target 60fps on representative device, report measured FPS and device, don't fabricate | Profile |
| A18 | All test failures, deviations, asset quality issues, and untested devices explicitly reported | Delivery report |

## Visual sign-off gate
Compare a full-screen capture with the owner-supplied `references/gameplay-reference.png` when available. The result is a playable implementation of the reference, not guaranteed pixel-identical. User approves final quality. If asset resolution, sprite jitter or perspective is unacceptable, identify asset and provide screenshot; do not declare art complete solely because PNGs load.
