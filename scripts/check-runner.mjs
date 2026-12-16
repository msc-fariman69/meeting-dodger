const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.route(
    (url) => url.pathname === "/src/main.ts",
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          "new Phaser.Game",
          "window.game = new Phaser.Game",
        ),
      });
    },
  );
  await p.goto("http://127.0.0.1:5173/");
  await p.getByRole("button", { name: "Start game" }).click();
  await p.getByRole("button", { name: "Pause", exact: true }).waitFor();
  await p.evaluate(() => {
    window.r = game.scene.getScene("Runner");
    r.sim.nextSpawn = Infinity;
  });
  const parts = await p.evaluate(() =>
    Array.from({ length: 12 }, (_, i) => {
      const ctx = r.textures
        .get("stride-forward")
        .getSourceImage()
        .getContext("2d");
      const a = ctx.getImageData(
        (i % 6) * 192,
        Math.floor(i / 6) * 272,
        192,
        272,
      ).data;
      const mask = Array.from(
        { length: 192 * 272 },
        (_, j) => a[4 * j + 3] > 127,
      );
      let sizes = [];
      for (let j = 0; j < mask.length; j++)
        if (mask[j]) {
          const q = [j];
          mask[j] = false;
          for (let k = 0; k < q.length; k++)
            for (const d of [-1, 1, 192, -192, 191, -191, 193, -193]) {
              const n = q[k] + d;
              if (mask[n]) {
                q.push(n);
                mask[n] = false;
              }
            }
          sizes.push(q.length);
        }
      return sizes.sort((a, b) => b - a).slice(0, 3);
    }),
  );
  for (const sizes of parts) {
    assert.equal(sizes.length, 1, "Detached pixels at 50% opacity");
    assert.ok(sizes[0] > 12000, "Incomplete pose");
  }
  console.log("12 connected silhouettes");
  const png = await p.evaluate(() =>
    r.textures.get("stride-forward").getSourceImage().toDataURL(),
  );
  const fs = await import("node:fs");
  fs.writeFileSync(
    "docs/verification/run-cycle.png",
    Buffer.from(png.split(",")[1], "base64"),
  );
  const result = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const seen = new Set();
        let wraps = 0,
          previous = 0,
          maxY = 0,
          angle = 0,
          dx = 0,
          alpha = 1;
        let y = r.player.y,
          x = r.player.x;
        const check = () => {
          const frame = Number(r.player.frame.name);
          seen.add(frame);
          if (frame < previous) wraps++;
          previous = frame;
          dx = Math.max(dx, Math.abs(x - r.player.x));
          maxY = Math.max(maxY, Math.abs(y - r.player.y));
          angle = Math.max(angle, Math.abs(r.player.angle));
          alpha = Math.min(alpha, r.player.alpha);
          y = r.player.y;
          x = r.player.x;
          if (wraps === 16)
            resolve({ frames: seen.size, wraps, dx, maxY, angle, alpha });
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
  );
  console.log(result);
  assert.equal(result.frames, 12);
  assert.ok(result.angle <= 1.81);
  assert.equal(result.alpha, 1);
  await p.keyboard.press("Escape");
  const paused = await p.evaluate(() => [
    r.stride,
    r.player.frame.name,
    r.player.x,
    r.player.y,
  ]);
  await p.waitForTimeout(400);
  assert.deepEqual(
    await p.evaluate(() => [
      r.stride,
      r.player.frame.name,
      r.player.x,
      r.player.y,
    ]),
    paused,
  );
  await p.keyboard.press("Escape");
  await p.keyboard.press("ArrowLeft");
  await p.waitForTimeout(70);
  await p.keyboard.press("ArrowRight");
  await p.waitForTimeout(700);
  assert.deepEqual(
    await p.evaluate(() => [
      r.bank,
      1 - r.player.alpha,
      Math.max(0, Math.abs(r.player.angle) - 1.81),
      r.sim.lane,
    ]),
    [0, 0, 0, 1],
  );
  assert.deepEqual(errors, []);
  console.log("Pause and reversal passed");
} finally {
  await b.close();
}
