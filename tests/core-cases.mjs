import assert from "node:assert/strict";
export function cases(m, c) {
  return [
    [
      "slow motion buys time without immunity",
      () => {
        const s = new m.Simulation(c);
        s.activate("time-out");
        assert.ok(Math.abs(s.speed - 0.234) < 1e-9);
        s.add("hazard", "quick-sync", 1, 0.999);
        s.step();
        assert.ok(s.dead);
      },
    ],
    [
      "safety pass absorbs exactly one impact",
      () => {
        const s = new m.Simulation(c);
        s.activate("safety-pass");
        s.add("hazard", "hotfix", 1, 0.999);
        s.step();
        assert.equal(s.active, null);
        assert.equal(s.score, 0);
        assert.equal(s.dead, false);
        s.add("hazard", "alignment", 1, 0.999);
        s.step();
        assert.ok(s.dead);
      },
    ],
    [
      "new powers expire on simulation time",
      () => {
        for (const [kind, ms] of [
          ["time-out", 5000],
          ["safety-pass", 8500],
        ]) {
          const s = new m.Simulation(c);
          s.nextSpawn = Infinity;
          s.activate(kind);
          s.step(ms - 1);
          assert.equal(s.active.kind, kind);
          s.step(1);
          assert.equal(s.active, null);
        }
      },
    ],
    [
      "moving meetings lock with a safe decision window at maximum speed",
      () => {
        for (const key of ["reschedule", "follow-up"]) {
          const s = new m.Simulation(c);
          s.elapsed = 150000;
          s.nextSpawn = Infinity;
          s.activate("coffee-boost");
          const e = s.add("hazard", key, 0);
          if (key === "reschedule") e.lane = 1;
          while (!e.locked) s.step();
          assert.equal(m.displayLane(e), 1);
          assert.ok((1 - e.depth) / s.speed >= 0.65);
          s.move(1);
          while (!e.resolved) s.step();
          assert.equal(e.lane, 1);
          assert.equal(s.score, 1);
        }
      },
    ],
    [
      "special rows unlock gradually and never share a row with a pickup",
      () => {
        const s = new m.Simulation(c, m.seeded(42));
        const seen = new Set();
        let last = -Infinity;
        for (let i = 0; i < 18000; i++) {
          const threat = s.entities.find(
            (e) => e.kind === "hazard" && !e.resolved && e.depth > 0.52,
          );
          if (threat?.lane === s.target) s.move(s.target === 2 ? -1 : 1);
          s.step();
          assert.ok(!s.dead);
          const row = s.drain().filter((e) => e.type === "spawn");
          for (const { entity } of row) {
            seen.add(entity.key);
            if (["reschedule", "follow-up"].includes(entity.key)) {
              assert.equal(row.length, 1);
              assert.ok(
                s.elapsed >= (entity.key === "follow-up" ? 30000 : 12000),
              );
              assert.ok(s.elapsed - last >= 3599);
              last = s.elapsed;
            }
          }
        }
        for (const k of ["reschedule", "follow-up", "time-out", "safety-pass"])
          assert.ok(seen.has(k));
      },
    ],

    [
      "projection aligns horizon and near lanes",
      () => {
        assert.equal(m.project(c, 0, 0).x, 270);
        assert.equal(m.project(c, 2, 0).x, 270);
        assert.ok(Math.abs(m.project(c, 1, 1).y - 864) < 1e-9);
        assert.ok(m.project(c, 0, 1).x < m.project(c, 1, 1).x);
      },
    ],
    [
      "crossing detects swept hit once",
      () => {
        assert.ok(Math.abs(m.crossing(0.9, 1.1) - 0.5) < 1e-9);
        assert.equal(m.crossing(1, 1.2), null);
      },
    ],
    [
      "lane clamp and retarget",
      () => {
        const s = new m.Simulation(c);
        s.move(-1);
        for (let i = 0; i < 10; i++) s.step();
        assert.equal(s.lane, 0);
        s.move(-1);
        assert.equal(s.target, 0);
        s.move(1);
        s.step();
        assert.ok(s.lane > 0 && s.lane < 1);
        s.move(1);
        for (let i = 0; i < 10; i++) s.step();
        assert.equal(s.lane, 2);
      },
    ],
    [
      "unprotected impact ends run",
      () => {
        const s = new m.Simulation(c);
        s.add("hazard", "quick-sync", 1, 0.999);
        s.step();
        assert.equal(s.dead, true);
        assert.equal(s.score, 0);
        assert.equal(s.drain().filter((x) => x.type === "hit").length, 1);
        s.step();
        assert.equal(s.drain().length, 0);
      },
    ],
    [
      "dodge increments once",
      () => {
        const s = new m.Simulation(c);
        s.add("hazard", "quick-sync", 0, 0.999);
        for (let i = 0; i < 25; i++) s.step();
        assert.equal(s.score, 1);
        assert.equal(s.dead, false);
      },
    ],
    [
      "crossing during lane switch uses actual lane",
      () => {
        const s = new m.Simulation(c);
        s.move(-1);
        s.add("hazard", "quick-sync", 1, 0.999);
        s.step();
        assert.equal(s.dead, true);
      },
    ],
    [
      "focus protects without points",
      () => {
        const s = new m.Simulation(c);
        s.activate("focus-mode");
        s.add("hazard", "quick-sync", 1, 0.999);
        s.step();
        assert.equal(s.dead, false);
        assert.equal(s.score, 0);
      },
    ],
    [
      "exact expiry is unprotected",
      () => {
        const s = new m.Simulation(c);
        s.active = { kind: "focus-mode", expires: 5 };
        s.add("hazard", "quick-sync", 1, 1 - s.speed * 0.005);
        s.step();
        assert.equal(s.dead, true);
      },
    ],
    [
      "coffee replaces focus and does not stack",
      () => {
        const s = new m.Simulation(c);
        s.activate("focus-mode");
        s.activate("coffee-boost");
        s.activate("coffee-boost");
        assert.equal(s.active.kind, "coffee-boost");
        assert.equal(s.active.expires, 4000);
        assert.ok(Math.abs(s.speed - 0.45) < 1e-9);
      },
    ],
    [
      "DND clears hazards but not pickups",
      () => {
        const s = new m.Simulation(c);
        s.add("hazard", "quick-sync", 0, 0.3);
        s.add("pickup", "coffee-boost", 2, 0.2);
        s.activate("dnd-mode");
        assert.equal(s.entities.length, 1);
        assert.equal(s.score, 0);
        assert.equal(s.entities[0].kind, "pickup");
        for (let i = 0; i < 100; i++) s.step();
        assert.ok(s.entities.every((e) => e.kind === "pickup"));
      },
    ],
    [
      "pause freezes simulation and power timer",
      () => {
        const s = new m.Simulation(c);
        s.activate("focus-mode");
        s.paused = true;
        s.step(5000);
        assert.equal(s.elapsed, 0);
        assert.equal(s.active.expires, 5000);
        s.move(-1);
        assert.equal(s.target, 1);
      },
    ],
    [
      "pickup activates only on actual hit",
      () => {
        const s = new m.Simulation(c);
        s.add("pickup", "focus-mode", 0, 0.999);
        s.step();
        assert.equal(s.active, null);
        s.add("pickup", "coffee-boost", 1, 0.999);
        s.step();
        assert.equal(s.active.kind, "coffee-boost");
        assert.equal(s.score, 0);
      },
    ],
    [
      "seeded hazard spacing and speed caps over ten minutes",
      () => {
        const s = new m.Simulation(c, m.seeded(42));
        let count = 0;
        for (let i = 0; i < 36000; i++) {
          const imminent = s.entities.find(
            (e) => e.kind === "hazard" && !e.resolved && e.depth > 0.6,
          );
          if (imminent && Math.abs(imminent.lane - s.target) < 0.5)
            s.move(s.target === 2 ? -1 : 1);
          s.step();
          assert.equal(s.dead, false);
          assert.ok(s.speed <= 0.8750001);
          assert.ok(s.entities.length <= 24);
          for (const ev of s.drain())
            if (ev.type === "spawn" && ev.entity.kind === "hazard") {
              count++;
              const other = s.entities.filter(
                (e) => e.kind === "hazard" && e !== ev.entity && !e.resolved,
              );
              for (const e of other)
                assert.ok(e.depth - ev.entity.depth >= s.minDepthGap - 1e-7);
            }
        }
        assert.ok(count > 100);
      },
    ],
    [
      "best parsing and ties",
      () => {
        for (const bad of [
          null,
          "NaN",
          "-3",
          "2.3",
          "Infinity",
          "1e4",
          "9999999999999999999",
        ])
          assert.equal(m.bestValue(bad), 0);
        assert.equal(m.bestValue("17"), 17);
        assert.deepEqual(m.record(17, 17), { best: 17, newRecord: false });
        assert.deepEqual(m.record(18, 17), { best: 18, newRecord: true });
      },
    ],
    [
      "fresh run resets state",
      () => {
        const s = new m.Simulation(c);
        s.score = 30;
        s.activate("coffee-boost");
        const fresh = new m.Simulation(c);
        assert.equal(fresh.score, 0);
        assert.equal(fresh.active, null);
        assert.equal(fresh.lane, 1);
        assert.equal(fresh.entities.length, 0);
      },
    ],
  ];
}
