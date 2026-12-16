import type Phaser from "phaser";

// Whole silhouettes in heel-rise order. Register on the pack center and
// ground plane, not the varying outer bounds of the swinging hands.
const poses = [
  { center: 250, printY: 396 },
  { center: 1536, printY: 396 },
  { center: 677, printY: 396 },
  { center: 1102, printY: 396 },
];
const steps = [3, 2, 1, 0, 1, 2];
export const strideFrames = steps.length * 2;

export function prepareCharacter(scene: Phaser.Scene) {
  const textures = scene.textures;
  if (textures.exists("stride-forward")) return;
  const sheet = textures
    .get("runner-poses")
    .getSourceImage() as HTMLImageElement;
  const atlas = textures.createCanvas(
    "stride-forward",
    192 * steps.length,
    544,
  )!;
  const ctx = atlas.context;
  ctx.imageSmoothingQuality = "high";
  for (let frame = 0; frame < strideFrames; frame++) {
    const reflected = frame >= steps.length;
    const { center, printY } = poses[steps[frame % steps.length]];
    const x = (frame % steps.length) * 192;
    const y = Math.floor(frame / steps.length) * 272;
    ctx.save();
    ctx.translate(x + 96, y + 254);
    ctx.scale(reflected ? -0.3 : 0.3, 0.3);
    // Normalize the source lean around the pack so the head stays on axis.
    ctx.translate(0, -447);
    ctx.rotate(-0.023);
    ctx.translate(0, 447);
    // Keep the hair parting fixed around the skull axis through both steps.
    const neck = 233;
    ctx.drawImage(
      sheet,
      center - 207,
      neck,
      414,
      862 - neck,
      -207,
      neck - 843,
      414,
      862 - neck,
    );
    ctx.save();
    if (reflected) {
      ctx.translate(16, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      sheet,
      center - 207,
      0,
      414,
      neck + 2,
      -207,
      -843,
      414,
      neck + 2,
    );
    ctx.restore();
    if (reflected) {
      // Preserve the reading direction of the print inside the leather panel.
      ctx.scale(-1, 1);
      ctx.drawImage(
        sheet,
        center - 50,
        printY - 19,
        100,
        38,
        -50,
        printY - 862,
        100,
        38,
      );
    }
    ctx.restore();
    atlas.add(frame, 0, x, y, 192, 272);
  }
  atlas.refresh();
}
