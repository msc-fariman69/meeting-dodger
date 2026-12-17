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

function namePatch(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.roundRect(-57, -23, 114, 46, 7);
  ctx.fillStyle = "#203554";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#241923";
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffd16b";
  ctx.stroke();
  ctx.fillStyle = "#fff8e9";
  ctx.font = "bold 36px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Mehdi", 0, 13, 102);
}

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
    // Print after mirroring so the letters always read left to right.
    if (reflected) ctx.scale(-1, 1);
    ctx.translate(0, printY - 843);
    namePatch(ctx);
    ctx.restore();
    atlas.add(frame, 0, x, y, 192, 272);
  }
  atlas.refresh();

  const pose = textures.get("fallen-runner").getSourceImage() as HTMLImageElement;
  const fallen = textures.createCanvas("fallen-personalized", pose.width, pose.height)!;
  const ctxFallen = fallen.context;
  ctxFallen.drawImage(pose, 0, 0);
  // Follow the foreshortened upper panel on the fallen backpack.
  ctxFallen.save();
  ctxFallen.transform(1.35, 0.055, -1.05, 1.18, 710, 374);
  namePatch(ctxFallen);
  ctxFallen.restore();
  fallen.refresh();
}
