export type Power =
  | "focus-mode"
  | "coffee-boost"
  | "dnd-mode"
  | "time-out"
  | "safety-pass";
export const hazards = [
  "quick-sync",
  "alignment",
  "just-five-minutes",
  "quick-call",
  "hotfix",
] as const;
export const powers: Power[] = [
  "focus-mode",
  "coffee-boost",
  "dnd-mode",
  "time-out",
  "safety-pass",
];
export type Config = {
  design: { width: number; height: number };
  simulation: { stepMs: number; maxFrameDeltaMs: number };
  projection: {
    vanishingX: number;
    vanishingY: number;
    playerY: number;
    nearLaneCentersX: number[];
    farScale: number;
    nearObstacleSizePx: number;
    playerSizePx: number;
    exitDepth: number;
  };
  player: {
    laneSwitchMs: number;
    runFps: number;
    collisionHalfLane: number;
    collisionDepth: number;
  };
  difficulty: {
    initialDepthPerSecond: number;
    maxDepthPerSecond: number;
    rampPerSecond: number;
    initialSpawnGapSeconds: number;
    minSpawnGapSeconds: number;
    gapRampPerSecond: number;
    firstSpawnDelaySeconds: number;
    maxBlockedLanes: number;
    minDecisionSeconds: number;
  };
  powerups: {
    spawnChancePerRow: number;
    "time-out": { durationMs: number; speedMultiplier: number };
    "safety-pass": { durationMs: number };
    "focus-mode": { durationMs: number };
    "coffee-boost": { durationMs: number; speedMultiplier: number };
    "dnd-mode": { durationMs: number };
  };
  effects: { maxActive: number };
  storage: { bestKey: string; muteKey: string };
};
export type Entity = {
  id: number;
  key: string;
  kind: "hazard" | "pickup";
  lane: number;
  depth: number;
  resolved: boolean;
  alerted: boolean;
  originLane: number;
  locked: boolean;
};
export type Event = {
  type:
    | "spawn"
    | "dodge"
    | "hit"
    | "blocked"
    | "pickup"
    | "expire"
    | "near"
    | "switch"
    | "alert"
    | "lock";
  entity?: Entity;
  power?: Power;
};
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export function project(c: Config, lane: number, d: number) {
  const p = c.projection;
  const i = clamp(lane, 0, 2),
    lo = Math.floor(i),
    hi = Math.ceil(i);
  const x =
    p.nearLaneCentersX[lo] +
    (p.nearLaneCentersX[hi] - p.nearLaneCentersX[lo]) * (i - lo);
  return {
    x: c.design.width * (p.vanishingX + (x - p.vanishingX) * d),
    y: c.design.height * (p.vanishingY + (p.playerY - p.vanishingY) * d),
    scale: Math.max(p.farScale, d),
  };
}
export function crossing(prev: number, next: number, plane = 1): number | null {
  return prev < plane && next >= plane ? (plane - prev) / (next - prev) : null;
}
export function bestValue(raw: string | null): number {
  if (raw === null || !/^[0-9]+$/.test(raw)) return 0;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
export function record(score: number, best: number) {
  return { best: Math.max(score, best), newRecord: score > best };
}
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export class Simulation {
  elapsed = 0;
  score = 0;
  lane = 1;
  target = 1;
  from = 1;
  switchAt = 0;
  nextSpawn: number;
  entities: Entity[] = [];
  active: { kind: Power; expires: number } | null = null;
  dead = false;
  paused = false;
  events: Event[] = [];
  private id = 0;
  private lastSpecial = -Infinity;
  private entryVelocity = 0;
  constructor(
    public readonly c: Config,
    private readonly random: () => number = Math.random,
  ) {
    this.nextSpawn = c.difficulty.firstSpawnDelaySeconds * 1000;
  }
  get protected() {
    return this.active !== null && this.active.kind !== "time-out";
  }
  get speed() {
    const d = this.c.difficulty;
    return (
      Math.min(
        d.maxDepthPerSecond,
        d.initialDepthPerSecond + (d.rampPerSecond * this.elapsed) / 1000,
      ) *
      (this.active?.kind === "coffee-boost"
        ? this.c.powerups["coffee-boost"].speedMultiplier
        : this.active?.kind === "time-out"
          ? this.c.powerups["time-out"].speedMultiplier
          : 1)
    );
  }
  get minDepthGap() {
    return (
      this.c.difficulty.maxDepthPerSecond *
      this.c.powerups["coffee-boost"].speedMultiplier *
      this.c.difficulty.minDecisionSeconds
    );
  }
  laneAt(t: number) {
    const progress = clamp(
      (t - this.switchAt) / this.c.player.laneSwitchMs,
      0,
      1,
    );
    const eased = progress * progress * (3 - 2 * progress);
    return (
      this.from +
      (this.target - this.from) * eased +
      this.entryVelocity * progress * (1 - progress) ** 2
    );
  }
  move(dir: number) {
    if (this.dead || this.paused) return;
    const next = clamp(this.target + Math.sign(dir), 0, 2);
    if (next === this.target) return;
    const duration = this.c.player.laneSwitchMs;
    const velocity = (this.lane - this.laneAt(this.elapsed - 1)) * duration;
    const distance = next - this.lane;
    this.entryVelocity =
      velocity * distance > 0
        ? Math.sign(distance) *
          Math.min(Math.abs(velocity), 2 * Math.abs(distance))
        : 0;
    this.from = this.lane;
    this.target = next;
    this.switchAt = this.elapsed;
    this.events.push({ type: "switch" });
  }
  drain() {
    const result = this.events;
    this.events = [];
    return result;
  }
  add(kind: Entity["kind"], key: string, lane: number, depth = 0) {
    const e: Entity = {
      id: ++this.id,
      kind,
      key,
      lane,
      depth,
      resolved: false,
      alerted: false,
      originLane: lane,
      locked: false,
    };
    this.entities.push(e);
    this.events.push({ type: "spawn", entity: e });
    return e;
  }
  activate(kind: Power, at = this.elapsed) {
    this.active = { kind, expires: at + this.c.powerups[kind].durationMs };
    if (kind === "dnd-mode")
      this.entities = this.entities.filter((e) => e.kind !== "hazard");
    this.events.push({ type: "pickup", power: kind });
  }
  private expire(t: number) {
    if (this.active && this.active.expires <= t + 1e-7) {
      this.active = null;
      this.events.push({ type: "expire" });
    }
  }

  private spawn() {
    if (this.elapsed + 1e-7 < this.nextSpawn || this.entities.length >= 23)
      return;
    if (this.entities.some((e) => !e.resolved && e.depth < this.minDepthGap))
      return;
    const lane = Math.floor(this.random() * 3);
    const allowed = this.active?.kind !== "dnd-mode";
    const special =
      allowed &&
      this.elapsed >= 12000 &&
      this.elapsed - this.lastSpecial >= 3600 &&
      this.random() < Math.min(0.44, 0.22 + this.elapsed / 450000);
    if (special) {
      this.lastSpecial = this.elapsed;
      const tracking = this.elapsed >= 30000 && this.random() < 0.45;
      const hazard = this.add(
        "hazard",
        tracking ? "follow-up" : "reschedule",
        lane,
      );
      if (!tracking)
        hazard.lane = lane === 1 ? (this.random() < 0.5 ? 0 : 2) : 1;
    } else {
      if (allowed)
        this.add(
          "hazard",
          hazards[Math.floor(this.random() * hazards.length)],
          lane,
        );
      if (this.random() < this.c.powerups.spawnChancePerRow) {
        const pickupLane = (lane + 1 + Math.floor(this.random() * 2)) % 3;
        this.add(
          "pickup",
          powers[Math.floor(this.random() * powers.length)],
          pickupLane,
        );
      }
    }
    const d = this.c.difficulty;
    this.nextSpawn =
      this.elapsed +
      Math.max(
        d.minSpawnGapSeconds,
        d.initialSpawnGapSeconds - (d.gapRampPerSecond * this.elapsed) / 1000,
      ) *
        1000;
  }
  private steer(e: Entity) {
    if (e.locked || (e.key !== "follow-up" && e.key !== "reschedule")) return;
    if (e.key === "follow-up" && e.depth < 0.24) e.lane = Math.round(this.lane);
    // At maximum coffee speed the final lane is stable for at least 650 ms.
    if (e.depth >= 0.41) {
      e.locked = true;
      this.events.push({ type: "lock", entity: e });
    }
  }
  step(dt = this.c.simulation.stepMs) {
    if (this.paused || this.dead || dt <= 0) return;
    const start = this.elapsed,
      end = start + dt;
    this.expire(start);
    this.spawn();
    const speed = this.speed;
    const crossings: { e: Entity; f: number }[] = [];
    for (const e of this.entities) {
      const prev = e.depth;
      e.depth += (speed * dt) / 1000;
      if (e.resolved) continue;
      this.steer(e);
      const f = crossing(prev, e.depth, this.c.player.collisionDepth);
      if (f !== null) crossings.push({ e, f });
      if (
        !this.protected &&
        e.kind === "hazard" &&
        !e.alerted &&
        e.depth >= 0.75 &&
        Math.abs(this.lane - e.lane) < 0.5
      ) {
        e.alerted = true;
        this.events.push({ type: "alert", entity: e });
      }
    }
    crossings.sort(
      (a, b) =>
        a.f - b.f ||
        (a.e.kind === b.e.kind
          ? a.e.id - b.e.id
          : a.e.kind === "hazard"
            ? -1
            : 1),
    );
    for (const { e, f } of crossings) {
      if (this.dead || !this.entities.includes(e) || e.resolved) continue;
      const at = start + f * dt;
      this.expire(at);
      const dist = Math.abs(this.laneAt(at) - e.lane),
        hit = dist <= this.c.player.collisionHalfLane;
      e.resolved = true;
      if (e.kind === "pickup") {
        if (hit) {
          this.activate(e.key as Power, at);
          this.entities = this.entities.filter((x) => x !== e);
        }
        continue;
      }
      if (hit) {
        this.entities = this.entities.filter((x) => x !== e);
        if (!this.protected) {
          this.dead = true;
          this.elapsed = at;
          this.lane = this.laneAt(at);
          this.events.push({ type: "hit", entity: e });
          break;
        }
        this.events.push({
          type: "blocked",
          entity: e,
          power: this.active?.kind,
        });
        if (this.active?.kind === "safety-pass") this.active = null;
      } else {
        this.score++;
        this.events.push({ type: "dodge", entity: e });
        if (dist < 0.72) this.events.push({ type: "near", entity: e });
      }
    }
    if (!this.dead) {
      this.elapsed = end;
      this.lane = this.laneAt(end);
      this.expire(end);
    }
    this.entities = this.entities.filter(
      (e) => e.depth <= this.c.projection.exitDepth,
    );
  }
}

export function displayLane(e: Entity) {
  if (e.key !== "follow-up" && e.key !== "reschedule") return e.lane;
  const start = e.key === "follow-up" ? 0.24 : 0.1;
  const t = clamp((e.depth - start) / (0.41 - start), 0, 1);
  return e.originLane + (e.lane - e.originLane) * t * t * (3 - 2 * t);
}
