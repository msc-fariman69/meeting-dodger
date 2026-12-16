# Art Style Guide — locked direction, MVP

## Reference precedence
1. `references/gameplay-reference.png`: approved personalized gameplay composition and visual quality target.
2. `references/art-direction.png`: overall concept, office environment and visual assets; older hearts, different mechanics and extra screens are not requirements.
3. `references/character-reference.png`: standardized character model, with brown backpack marked 724, navy jacket, gray hood, tan cargo pants, white sneakers, brown/red rectangular glasses, salt-and-pepper hair. Current runtime sprites follow this model, which differs slightly from the earlier olive trousers and messenger bag. This is the provisional standard; don't mix versions.
4. `public/assets/`: actual supplied runtime artwork. Do not use the composite concept boards as gameplay layers. Do not regenerate, replace, or apply an unrelated art style without user approval.

## Visual rules
Hand-drawn comic feel, bold dark outlines, warm colors, soft cel shading; not pixel art, 3D render or generic geometric drawings. Keep the portrait one-point perspective, glass office walls, warm corridor floor, centered horizon, three lanes. Match visual scale to the player and make obstacles readable before they reach player plane. Use the actual character and object PNGs, separate HUD. Maintain visual depth with object scaling, ground shadow, subtle animated floor streaks and depth sorting. No giant or cluttered HUD. Start/lose poses are static PNGs.

Palette (UI manifest): ink #2D2D2D, cream #FFF6E6, yellow #F6B13A, blue #3D5A8A, red #B3472E. Use subtle cream surfaces and warm yellow primary buttons. Use a locally available handwritten-like font or a legible fallback; no font bundled, no remote font dependency. Keep variable copy and scores dynamic. Touch targets ≥44 CSS px, contrast and readable labels; don't bake scores into textures.

## Asset limits
Concept crops are upscaled, not native high-res artwork. Actual sprite frames have minor pose and anchor differences; some include a small ground shadow. Background is a static illustration; don't tile vertically. No separate lane/fall/jump sprites, no real office photos or official brand guidelines provided. 724 marks in generated art are illustrative and not verified brand assets; obtain approval before external/public distribution. No graphic editing is required from the owner. If quality fails, identify exact asset and request an updated file instead of downgrading to a sketch.
