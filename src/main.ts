import Phaser from "phaser";
import { prepareCharacter, strideFrames } from "./game/character";
import {
  Simulation,
  displayLane,
  project,
  bestValue,
  record,
  clamp,
  type Config,
  type Event,
} from "./game/core/simulation";
import "./styles.css";
const base = import.meta.env.BASE_URL;
const url = (path: string) => base + path.replace(/^\//, "");
const overlay = document.querySelector<HTMLDivElement>("#overlay")!;
const W = 540,
  H = 960;
type Asset = {
  id: string;
  path: string;
  type: "image" | "spritesheet" | "audio";
  frameWidth?: number;
  frameHeight?: number;
};
type AudioSpec = { id: string; volume: number; cooldownMs: number };
type EffectSpec = {
  id: string;
  origin: { x: number; y: number };
  suggestedDurationMs: number;
};
type Manifest = { assets: Asset[] };
let cfg: Config,
  manifest: Manifest,
  audioSpecs: AudioSpec[] = [],
  effectsSpecs: EffectSpec[] = [],
  masterVolume = 0.65;
let best = 0,
  muted = false,
  storage = new Map<string, string>(),
  audioFailed = false;
const media = new Map<string, Asset>();
function read(key: string) {
  try {
    return localStorage.getItem(key) ?? storage.get(key) ?? null;
  } catch {
    return storage.get(key) ?? null;
  }
}
function write(key: string, value: string) {
  storage.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* in-memory fallback */
  }
}
function clearUI() {
  overlay.replaceChildren();
}
function controls() {
  const el = document.createElement("div");
  el.className = "controls";
  overlay.append(el);
  return el;
}
function button(
  parent: HTMLElement,
  label: string,
  fn: () => void,
  opts: {
    x?: number;
    y?: number;
    w?: number;
    h?: number;
    art?: string;
    primary?: boolean;
  } = {},
) {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", label);
  if (opts.art) {
    const a = media.get(opts.art);
    if (a) {
      b.classList.add("art");
      const img = document.createElement("img");
      img.src = url(a.path);
      img.alt = "";
      b.append(img);
    } else b.textContent = label;
  } else b.textContent = label;
  if (opts.primary) b.classList.add("primary");
  if (opts.x !== undefined) b.style.left = `${(opts.x / W) * 100}%`;
  if (opts.y !== undefined) b.style.top = `${(opts.y / H) * 100}%`;
  if (opts.w) b.style.width = `${(opts.w / W) * 100}%`;
  if (opts.h) b.style.height = `${(opts.h / H) * 100}%`;
  b.addEventListener("click", fn);
  parent.append(b);
  return b;
}
function modal(title: string, description?: string) {
  const el = document.createElement("section");
  el.className = "modal";
  const h = document.createElement("h1");
  h.textContent = title;
  el.append(h);
  if (description) {
    const p = document.createElement("p");
    p.textContent = description;
    el.append(p);
  }
  overlay.append(el);
  return el;
}
const ink = "#2d2d2d";
function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  value: string,
  size = 28,
) {
  return scene.add
    .text(x, y, value, {
      fontFamily: "Comic Sans MS, Trebuchet MS, sans-serif",
      fontSize: `${size}px`,
      fontStyle: "bold",
      color: ink,
      align: "center",
      stroke: "#fff6e6",
      strokeThickness: 3,
    })
    .setOrigin(0.5)
    .setDepth(5000);
}
function fit(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const img = scene.add.image(x, y, key);
  const s = Math.min(width / img.width, height / img.height);
  return img.setScale(s);
}

function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function backdrop(scene: Phaser.Scene, poster = false) {
  const hall = scene.add
    .image(270, 480, "office-corridor")
    .setDisplaySize(556, 989)
    .setDepth(-100);
  if (poster) {
    scene.add.rectangle(270, 480, W, H, 0xffedcd, 0.42).setDepth(-90);
    if (!reducedMotion())
      scene.tweens.add({
        targets: hall,
        scale: 0.65,
        duration: 6500,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
  }
  if (!reducedMotion()) scene.cameras.main.fadeIn(150, 255, 236, 197);
  return hall;
}
// Draw the comic caption shapes once per scene, behind dynamic text.
function caption(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
) {
  const g = scene.add.graphics({ x, y }).setDepth(4900);
  const radius = h * 0.42;
  for (const [pad, dy, fill] of [
    [4, 4, 0x301e24],
    [3, 0, 0x301e24],
    [0, 0, color],
  ]) {
    g.fillStyle(fill);
    g.fillRoundedRect(
      -w / 2 - pad,
      -h / 2 - pad + dy,
      w + 2 * pad,
      h + 2 * pad,
      radius + pad,
    );
    for (const side of [-1, 1]) {
      for (const offset of [-0.28, 0, 0.28])
        g.fillCircle(offset * w, dy + side * h * 0.16, h * 0.39 + pad);
      g.fillCircle(side * (w / 2 - radius), dy, radius + 5 + pad);
    }
  }
  return g;
}
function action(
  parent: HTMLElement,
  label: string,
  fn: () => void,
  x: number,
  y: number,
  width: number,
  primary = true,
) {
  const b = button(parent, label, fn, { x, y, w: width, h: 86, primary });
  b.classList.add("action");
  return b;
}

const lastAudio = new Map<string, number>();
function play(scene: Phaser.Scene, id: string) {
  if (muted || audioFailed || !scene.cache.audio.exists("sfx:" + id)) return;
  const spec = audioSpecs.find((a) => a.id === id);
  const now = performance.now();
  if (now - (lastAudio.get(id) ?? -Infinity) < (spec?.cooldownMs ?? 0)) return;
  lastAudio.set(id, now);
  try {
    scene.sound.play("sfx:" + id, {
      volume: masterVolume * (spec?.volume ?? 0.3),
    });
  } catch {
    /* muted degradation */
  }
}
function muteButton(scene: Phaser.Scene, parent: HTMLElement) {
  const b = button(parent, "Sound on", () => {
    muted = !muted;
    scene.sound.mute = muted;
    write(cfg.storage.muteKey, muted ? "1" : "0");
    updateLabel();
  });
  function updateLabel() {
    b.textContent = muted ? "Sound off" : "Sound on";
    b.setAttribute("aria-label", muted ? "Enable sound" : "Mute sound");
  }
  b.classList.add("mute");
  updateLabel();
  return b;
}
class Boot extends Phaser.Scene {
  constructor() {
    super("Boot");
  }
  preload() {
    for (const id of [
      "asset-manifest",
      "game-config",
      "audio-manifest",
      "effects-manifest",
      "objects-manifest",
      "ui-manifest",
    ])
      this.load.json(id, url(`assets/${id}.json`));
    this.load.json(
      "corridor-layout",
      url("assets/environment/corridor-layout.json"),
    );
  }
  create() {
    try {
      manifest = this.cache.json.get("asset-manifest");
      cfg = this.cache.json.get("game-config");
      if (
        !manifest?.assets ||
        !cfg ||
        !this.cache.json.get("corridor-layout") ||
        !this.cache.json.get("objects-manifest") ||
        !this.cache.json.get("ui-manifest")
      )
        throw Error("Required manifest missing");
      const a = this.cache.json.get("audio-manifest");
      audioSpecs = a?.assets ?? [];
      masterVolume = a?.masterVolume ?? 0.65;
      effectsSpecs = this.cache.json.get("effects-manifest")?.assets ?? [];
      best = bestValue(read(cfg.storage.bestKey));
      muted = read(cfg.storage.muteKey) === "1";
      this.sound.mute = muted;
      this.scene.start("Load");
    } catch (e) {
      clearUI();
      const box = modal("Unable to load game", String(e));
      button(box, "Retry", () => location.reload(), { primary: true });
    }
  }
}
class Load extends Phaser.Scene {
  private failed: string[] = [];
  constructor() {
    super("Load");
  }
  preload() {
    this.failed = [];
    const progress =
      document.querySelector<HTMLProgressElement>("#loading-progress");
    if (progress)
      this.load.on("progress", (value: number) => {
        progress.value = value;
      });
    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      if (file.key.startsWith("sfx:")) audioFailed = true;
      else this.failed.push(file.key);
    });
    for (const a of manifest.assets) {
      media.set(a.id, a);
      if (a.type === "audio") this.load.audio(a.id, url(a.path));
      else if (a.type === "spritesheet")
        this.load.spritesheet(a.id, url(a.path), {
          frameWidth: a.frameWidth!,
          frameHeight: a.frameHeight!,
        });
      else this.load.image(a.id, url(a.path));
    }
  }
  create() {
    clearUI();
    if (this.failed.length) {
      const box = modal("Artwork failed to load", this.failed.join(", "));
      button(box, "Retry", () => location.reload(), { primary: true });
      return;
    }
    this.scene.start("Menu");
  }
}

function brand(scene: Phaser.Scene, y: number) {
  const shape = scene.add.graphics();
  shape.fillStyle(0x30202a).fillRoundedRect(204, y - 32, 132, 69, 24);
  shape.fillStyle(0xfffcf4).fillRoundedRect(207, y - 29, 126, 60, 21);
  fit(scene, "company-logo", 270, y, 91, 45);
}
class Menu extends Phaser.Scene {
  constructor() {
    super("Menu");
  }
  create() {
    clearUI();
    backdrop(this, true);
    const logo = fit(this, "title-logo", 270, 192, 396, 213).setAngle(-4);
    brand(this, 62);
    const hero = fit(this, "player-start", 165, 514, 210, 434);
    if (!reducedMotion()) {
      this.tweens.add({
        targets: logo,
        angle: 1,
        duration: 360,
        ease: "Back.out",
      });
      this.tweens.add({
        targets: hero,
        y: 510,
        duration: 1450,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }
    caption(this, 387, 448, 226, 145, 0xfff9e7).setAngle(5);
    text(this, 388, 425, "Just one more\nmeeting…", 25).setAngle(5);
    text(this, 387, 484, "Run!", 40).setColor("#b33723").setAngle(4);
    caption(this, 385, 610, 175, 50, 0xffdf76);
    text(this, 385, 610, "Best  " + best, 25);
    const c = controls();
    const start = action(
      c,
      "Start game",
      () => {
        play(this, "button-click");
        this.scene.start("Runner");
      },
      270,
      795,
      320,
    );
    start.textContent = "▶  Start";
    text(this, 270, 893, "←  →   or swipe to dodge", 23);
    muteButton(this, c);
    if (audioFailed) {
      const n = document.createElement("span");
      n.className = "notice";
      n.textContent = "Audio unavailable — playing silently.";
      overlay.append(n);
    }
  }
}

const variants: Record<string, { art: string; label: string; color: string }> =
  {
    reschedule: { art: "alignment", label: "Reschedule", color: "#a93618" },
    "follow-up": { art: "quick-call", label: "Follow-up", color: "#922955" },
    "time-out": { art: "sparkle-stars", label: "Slow", color: "#14568a" },
    "safety-pass": { art: "sparkle-stars", label: "Shield", color: "#176445" },
  };
type Drawn = {
  tag?: Phaser.GameObjects.Text;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
};
class Runner extends Phaser.Scene {
  private sim!: Simulation;
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private contact!: Phaser.GameObjects.Ellipse;
  private facing = 1;
  private bank = 0;
  private bankSpeed = 0;
  private marks!: Phaser.GameObjects.Graphics;
  private visuals = new Map<number, Drawn>();
  private scoreText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private powerText!: Phaser.GameObjects.Text;
  private acc = 0;
  private phase = 0;
  private stride = 0;
  private hall!: Phaser.GameObjects.Image;
  private pulse = 0;
  private warning!: Phaser.GameObjects.Text;
  private meter!: Phaser.GameObjects.Graphics;
  private foot = 0;
  private state: "running" | "paused" | "dying" = "running";
  private deathMs = 0;
  private impactY = 0;
  private impactAngle = 0;
  private bestAtStart = 0;
  private reduced = false;
  private fx: {
    image: Phaser.GameObjects.Image;
    age: number;
    duration: number;
    size: number;
  }[] = [];
  private gesture: { id: number; x: number; y: number } | null = null;
  private boundKey = (e: KeyboardEvent) => this.key(e);
  private boundHidden = () => {
    if (document.hidden) this.pauseRun();
  };
  private boundBlur = () => {
    this.gesture = null;
    this.pauseRun();
  };
  private boundDown = (e: PointerEvent) => {
    if (
      !e.isPrimary ||
      (e.target as HTMLElement).closest("button") ||
      this.state !== "running"
    )
      return;
    this.gesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private boundUp = (e: PointerEvent) => {
    const g = this.gesture;
    if (!g || g.id !== e.pointerId) return;
    this.gesture = null;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (Math.abs(dx) >= 24 && Math.abs(dx) > Math.abs(dy))
      this.move(dx < 0 ? -1 : 1);
  };
  private boundCancel = (e: PointerEvent) => {
    if (this.gesture?.id === e.pointerId) this.gesture = null;
  };
  constructor() {
    super("Runner");
  }
  create() {
    this.sim = new Simulation(cfg);
    this.state = "running";
    this.acc =
      this.phase =
      this.pulse =
      this.stride =
      this.foot =
      this.deathMs =
        0;
    this.bestAtStart = best;
    this.visuals = new Map();
    this.fx = [];
    this.gesture = null;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastAudio.clear();
    this.hall = backdrop(this);
    prepareCharacter(this);
    this.bank = this.bankSpeed = 0;
    this.facing = 1;
    this.marks = this.add.graphics().setDepth(-50);
    const start = project(cfg, 1, 1);
    this.playerShadow = this.add
      .ellipse(start.x, start.y, 100, 20, 0x4f392e, 0.16)
      .setDepth(999);
    this.contact = this.add
      .ellipse(start.x, start.y, 54, 11, 0x351d22, 0.32)
      .setDepth(1000);
    this.player = this.add
      .sprite(
        start.x,
        start.y - (cfg.projection.playerSizePx * 97) / 256,
        "stride-forward",
        0,
      )
      .setOrigin(0.5, 157 / 272)
      .setScale(cfg.projection.playerSizePx / 256)
      .setDepth(1001);
    caption(this, 270, 51, 316, 65, 0xffcf41);
    text(this, 270, 49, "Meeting Dodger", 34)
      .setStroke("#ffda53", 2)
      .setAngle(-2);
    caption(this, 102, 137, 167, 48, 0xfff6da);
    caption(this, 438, 137, 164, 48, 0xfff6da);
    this.scoreText = text(this, 102, 136, "dodged 0", 24);
    this.bestText = text(this, 438, 136, "best " + best, 24);
    this.powerText = text(this, 270, 201, "", 23);
    this.warning = text(this, 270, 500, "!", 42)
      .setColor("#bd341c")
      .setStroke("#fff4d8", 7);
    this.meter = this.add.graphics().setDepth(4950);

    this.runningUI();
    window.addEventListener("keydown", this.boundKey);
    document.addEventListener("visibilitychange", this.boundHidden);
    window.addEventListener("blur", this.boundBlur);
    const shell = document.querySelector("#game-shell")!;
    shell.addEventListener("pointerdown", this.boundDown as EventListener);
    window.addEventListener("pointerup", this.boundUp);
    window.addEventListener("pointercancel", this.boundCancel);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("keydown", this.boundKey);
      document.removeEventListener("visibilitychange", this.boundHidden);
      window.removeEventListener("blur", this.boundBlur);
      shell.removeEventListener("pointerdown", this.boundDown as EventListener);
      window.removeEventListener("pointerup", this.boundUp);
      window.removeEventListener("pointercancel", this.boundCancel);
      this.sound.stopAll();
      clearUI();
    });
  }
  private runningUI() {
    clearUI();
    const c = controls();
    button(c, "Pause", () => this.pauseRun(), {
      x: 51,
      y: 51,
      w: 62,
      h: 62,
      art: "button-pause",
    });
    const lanes = [
      { x: 66, direction: -1, label: "Move left", arrow: "←" },
      { x: 474, direction: 1, label: "Move right", arrow: "→" },
    ];
    for (const { x, direction, label, arrow } of lanes) {
      const control = button(c, label, () => this.move(direction), {
        x,
        w: 75,
        h: 55,
      });
      control.classList.add("lane");
      control.textContent = arrow;
    }
  }
  private key(e: KeyboardEvent) {
    if (e.repeat) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (this.state === "paused") this.resumeRun();
      else this.pauseRun();
      return;
    }
    if (this.state !== "running") return;
    if (["ArrowLeft", "a", "A", "ArrowRight", "d", "D"].includes(e.key)) {
      e.preventDefault();
      this.move(["ArrowLeft", "a", "A"].includes(e.key) ? -1 : 1);
    }
  }
  private move(dir: number) {
    if (this.state === "running") this.sim.move(dir);
  }
  private pauseRun() {
    if (this.state !== "running") return;
    this.state = "paused";
    this.sim.paused = true;
    this.acc = 0;
    this.gesture = null;
    this.sound.stopAll();
    clearUI();
    const m = modal(
      "Paused",
      "Dodged " +
        this.sim.score +
        "   •   Best " +
        Math.max(best, this.sim.score),
    );
    button(m, "Resume", () => this.resumeRun(), { primary: true }).focus();
    button(m, "Home", () => this.scene.start("Menu"));
    const sound = button(m, muted ? "Enable sound" : "Mute sound", () => {
      muted = !muted;
      this.sound.mute = muted;
      write(cfg.storage.muteKey, muted ? "1" : "0");
      sound.textContent = muted ? "Enable sound" : "Mute sound";
      sound.setAttribute("aria-label", sound.textContent);
    });
  }
  private resumeRun() {
    if (this.state !== "paused" || document.hidden) return;
    this.state = "running";
    this.sim.paused = false;
    this.acc = 0;
    this.runningUI();
  }
  private effect(key: string, x: number, y: number, size: number) {
    if (this.fx.length >= cfg.effects.maxActive || !this.textures.exists(key))
      return;
    const spec = effectsSpecs.find((a) => a.id === key);
    const i = this.add
      .image(x, y, key)
      .setOrigin(spec?.origin.x ?? 0.5, spec?.origin.y ?? 0.5)
      .setDisplaySize(size, size)
      .setDepth(3000);
    this.fx.push({
      image: i,
      age: 0,
      duration: spec?.suggestedDurationMs ?? 300,
      size,
    });
  }
  private consume(e: Event) {
    const p = project(cfg, this.sim.lane, 1);
    switch (e.type) {
      case "switch":
        play(this, "lane-switch");
        if (!this.reduced) this.effect("speed-lines", p.x, p.y - 125, 127);
        break;
      case "dodge":
        if (!this.reduced) this.pulse = 1;
        play(this, "dodged");
        break;
      case "near":
        this.effect("sweat-drops", p.x + 73, p.y - 243, 62);
        break;
      case "lock":
        play(this, "button-click");
        break;
      case "alert":
        play(this, "meeting-alert");
        break;
      case "pickup":
        const slow = e.power === "time-out";
        const shield = e.power === "safety-pass";
        play(this, slow ? "focus-mode" : shield ? "dnd-mode" : e.power!);
        if (!this.reduced && (slow || shield)) {
          this.hall.setTint(slow ? 0xc6ecff : 0xcdffdc);
          this.effect(
            slow ? "speed-lines" : "sparkle-stars",
            p.x + 68,
            p.y - 120,
            100,
          );
        }
        this.effect("sparkle-stars", p.x, p.y - 194, 195);
        break;
      case "expire":
        play(this, "powerup-end");
        break;
      case "blocked":
        if (e.power === "safety-pass") {
          play(this, "powerup-end");
          this.effect("impact-burst", p.x, p.y - 145, 164);
          if (!this.reduced) this.cameras.main.shake(85, 0.002);
        }
        this.effect("sparkle-stars", p.x, p.y - 80, 105);
        break;
      case "hit":
        this.state = "dying";
        this.deathMs = 0;
        clearUI();
        this.sound.stopAll();
        play(this, "collision");
        this.effect("impact-burst", p.x, p.y - 154, 255);
        if (!this.reduced) this.cameras.main.shake(150, 0.005);
        break;
    }
  }

  private drawWorld() {
    const sim = this.sim;
    const p = project(cfg, sim.lane, 1);
    const frame = Math.floor(((this.stride % 8) * strideFrames) / 8);
    const phase = (this.stride * Math.PI) / 4;
    const bank = this.reduced ? 0 : this.bank;
    const lift = this.reduced
      ? 0
      : 6 * Math.sin(phase) ** 2 + 10 * Math.abs(bank);
    const shift = this.reduced ? 0 : 4 * Math.cos(phase) + 7 * bank;
    const size = cfg.projection.playerSizePx;
    this.player
      .setFrame(frame)
      .setScale(size / 256)
      .setPosition(p.x + shift, p.y - (size * 97) / 256 - lift)
      .setAngle(this.reduced ? 0 : bank * 17 + 1.8 * Math.sin(phase));
    this.playerShadow
      .setPosition(p.x + 13 - 15 * bank, p.y - 3)
      .setDisplaySize(144 - lift, 28 - lift * 0.35)
      .setAlpha(0.24 - lift * 0.005);
    this.contact
      .setPosition(p.x - 21 * bank, p.y)
      .setAlpha(0.35 * Math.max(0, 1 - lift / 12));
    if (!this.reduced) {
      this.hall.x = 270 - (sim.lane - 1) * 7;
      this.hall.y = 480 + lift * 0.14;
    }
    this.warning.setVisible(false);
    for (const [id, v] of this.visuals) {
      if (sim.entities.some((e) => e.id === id)) continue;
      v.tag?.destroy();
      v.image.destroy();
      v.shadow.destroy();
      this.visuals.delete(id);
    }
    for (const e of sim.entities) {
      let v = this.visuals.get(e.id);
      if (!v) {
        const variant = variants[e.key];
        v = {
          tag: variant
            ? text(this, 0, 0, variant.label, 21)
                .setColor(variant.color)
                .setBackgroundColor("#fff6dc")
                .setPadding(7, 2)
                .setStroke("#fff6dc", 1)
            : undefined,
          image: this.add
            .image(0, 0, variant?.art ?? e.key)
            .setOrigin(0.5, 0.9375),
          shadow: this.add.ellipse(0, 0, 1, 1, 0x493124, 0.23),
        };
        if (e.key === "time-out") v.image.setTint(0x92dfff);
        if (e.key === "safety-pass") v.image.setTint(0x83ffaa);
        this.visuals.set(e.id, v);
      }
      const d = e.depth;
      const q = project(cfg, displayLane(e), d);
      const pickup = e.kind === "pickup";
      const size =
        cfg.projection.nearObstacleSizePx * q.scale * (pickup ? 0.84 : 1);
      const bob =
        pickup && !this.reduced
          ? d * (12 + 6 * Math.sin(sim.elapsed * 0.006))
          : 0;
      const depth = Math.floor(d * 1000);
      v.image
        .setPosition(q.x, q.y - bob)
        .setDisplaySize(size, size)
        .setDepth(depth + 2);
      const danger =
        !pickup &&
        !e.resolved &&
        !sim.protected &&
        d > 0.52 &&
        Math.abs(sim.lane - e.lane) < 0.48;
      if (v.tag) {
        const tracking = e.key === "follow-up" && d < 0.24;
        const arrow =
          e.lane < e.originLane ? " ←" : e.lane > e.originLane ? " →" : " ↓";
        const cue = pickup ? "" : tracking ? " ?" : e.locked ? " !" : arrow;
        v.tag
          .setText(variants[e.key].label + cue)
          .setVisible(d > 0.13 && !e.resolved)
          .setPosition(q.x, danger ? p.y - 336 : q.y - bob - size * 0.91 - 12)
          .setDepth(danger ? 3000 : depth + 3)
          .setScale(clamp(d + 0.31, 0.68, 1));
        if (!this.reduced && !pickup)
          v.image.setAngle((displayLane(e) - e.lane) * -9);
      }
      v.shadow
        .setFillStyle(pickup ? 0x9c5027 : 0x493124, pickup ? 0.31 : 0.23)
        .setPosition(q.x, q.y)
        .setDisplaySize(size * 0.66 - bob * 0.4, size * 0.13)
        .setDepth(depth + 1);
      if (danger && !v.tag) {
        this.warning
          .setVisible(true)
          .setPosition(q.x, p.y - 336)
          .setScale(0.85 + 0.25 * d);
      }
    }
    this.drawFloor();
    this.scoreText
      .setText("dodged " + sim.score)
      .setScale(1 + this.pulse * 0.15);
    this.bestText.setText("best " + Math.max(best, sim.score));
    const a = sim.active;
    if (a?.kind !== "time-out" && a?.kind !== "safety-pass")
      this.hall.clearTint();
    this.meter.clear();
    this.powerText.setVisible(!!a);
    if (a) {
      const remaining = a.expires - sim.elapsed;
      this.powerText.setText(
        (a.kind === "time-out"
          ? "Slow motion"
          : a.kind === "safety-pass"
            ? "Shield ×1"
            : a.kind.replaceAll("-", " ")) +
          "  " +
          Math.ceil(remaining / 1000) +
          "s",
      );
      this.meter.fillStyle(0xfff1d4).fillRoundedRect(155, 178, 230, 55, 18);
      this.meter
        .fillStyle(
          a.kind === "time-out"
            ? 0x14568a
            : a.kind === "safety-pass"
              ? 0x176445
              : 0xb3472e,
        )
        .fillRect(
          172,
          220,
          (196 * remaining) / cfg.powerups[a.kind].durationMs,
          5,
        );
    }
  }
  private drawFloor() {
    this.marks.clear();
    if (this.reduced) return;
    this.marks.fillStyle(0xfff5cf, 0.67);
    for (let j = 0; j < 6; j++) {
      const d = (j / 5 + this.phase) % 1.2;
      for (const lane of [0.5, 1.5]) {
        const q = project(cfg, lane, d),
          end = project(cfg, lane, d * 1.085);
        this.marks.fillPoints(
          [
            { x: q.x - 5 * d, y: q.y },
            { x: q.x + 5 * d, y: q.y },
            { x: end.x + 5 * d, y: end.y },
            { x: end.x - 5 * d, y: end.y },
          ],
          true,
        );
      }
    }
  }
  private advanceStride() {
    const dt = cfg.simulation.stepMs / 1000;
    // Track lateral velocity with a damped response so the body follows
    // the feet through a reversal and settles after reaching the lane.
    const previous = this.sim.laneAt(this.sim.elapsed - cfg.simulation.stepMs);
    const velocity = (this.sim.lane - previous) / dt;
    const target = clamp(velocity * 0.13, -1, 1);
    this.bankSpeed += (target - this.bank) * 1150 * dt;
    this.bankSpeed *= Math.exp(-31 * dt);
    this.bank += this.bankSpeed * dt;
    if (
      Math.abs(this.bank) < 0.003 &&
      Math.abs(this.bankSpeed) < 0.09 &&
      target === 0
    ) {
      this.bank = this.bankSpeed = 0;
    }
    if (Math.abs(this.bank) > 0.045) this.facing = Math.sign(this.bank);
    this.phase = (this.phase + this.sim.speed * dt) % 1.2;
    this.pulse = Math.max(0, this.pulse - dt * 5);
    this.stride +=
      dt *
      cfg.player.runFps *
      (1 + (this.sim.speed - cfg.difficulty.initialDepthPerSecond) * 0.85);
    if (this.stride < this.foot * 4) return;
    play(this, "footstep-" + ((this.foot % 3) + 1));
    this.foot++;
    if (!this.reduced) {
      const p = project(cfg, this.sim.lane, 1);
      this.effect("dust-puff", p.x + (this.foot % 2 ? 17 : -17), p.y + 3, 33);
    }
  }

  private updateFx(delta: number) {
    for (const f of this.fx) {
      f.age += delta;
      const t = Math.min(1, f.age / f.duration);
      if (!this.reduced && f.image.texture.key === "dust-puff")
        f.image.y -= delta * 0.042;
      f.image
        .setAlpha(1 - t * t)
        .setDisplaySize(f.size * (1 + t * 0.25), f.size * (1 + t * 0.25));
    }
    this.fx = this.fx.filter((f) => {
      if (f.age >= f.duration) {
        f.image.destroy();
        return false;
      }
      return true;
    });
  }
  update(_time: number, delta: number) {
    if (this.state === "paused") return;
    delta = Math.min(delta, cfg.simulation.maxFrameDeltaMs);
    this.updateFx(delta);
    if (this.state === "dying") {
      if (this.deathMs === 0) {
        this.impactAngle = this.player.angle;
        this.impactY = this.player.y;
      }
      this.deathMs += delta;
      if (!this.reduced) {
        const recoil = Math.min(1, this.deathMs / 380);
        this.player
          .setAngle(this.impactAngle * (1 - recoil) - this.facing * 32 * recoil)
          .setY(
            this.impactY - 29 * Math.sin(Math.PI * recoil),
          );
      }
      if (this.deathMs >= 420) {
        const r = record(this.sim.score, this.bestAtStart);
        best = r.best;
        write(cfg.storage.bestKey, String(best));
        this.scene.start("GameOver", {
          score: this.sim.score,
          newRecord: r.newRecord,
        });
      }
      return;
    }
    this.acc += delta;
    while (
      this.acc + 1e-7 >= cfg.simulation.stepMs &&
      this.state === "running"
    ) {
      this.acc -= cfg.simulation.stepMs;
      this.sim.step();
      for (const e of this.sim.drain()) this.consume(e);
      if (this.state === "running") this.advanceStride();
    }
    this.drawWorld();
  }
}

class GameOver extends Phaser.Scene {
  constructor() {
    super("GameOver");
  }
  create(data: { score: number; newRecord: boolean }) {
    clearUI();
    backdrop(this, true);
    fit(this, "heading-game-over", 270, 182, 428, 186).setAngle(-3);
    brand(this, 62);
    const hero = fit(this, "fallen-runner", 270, 366, 486, 324);
    fit(this, "sweat-drops", 459, 355, 46, 46).setAngle(20);
    if (!reducedMotion())
      this.tweens.add({
        targets: hero,
        y: 392,
        duration: 260,
        ease: "Bounce.out",
      });
    text(this, 270, 552, "It was supposed to be\njust 5 minutes…", 28);
    const card = this.add
      .rectangle(270, 692, 388, 132, 0xfff3cf)
      .setStrokeStyle(4, 0x301e24)
      .setAngle(-2);
    for (const x of [89, 450])
      this.add
        .rectangle(x, card.y - 64, 81, 26, 0xffcc65, 0.91)
        .setAngle(x === 89 ? -31 : 28);
    text(this, 183, 664, "Dodged", 24);
    text(this, 357, 664, "Best", 24);
    text(this, 183, 714, String(data.score), 44);
    text(this, 357, 714, String(best), 44);
    if (data.newRecord)
      fit(this, "badge-new-record", 450, 622, 82, 96).setAngle(10);
    const c = controls();
    action(
      c,
      "Replay",
      () => {
        play(this, "button-click");
        this.scene.start("Runner");
      },
      160,
      851,
      234,
    ).textContent = "↻ Replay";
    action(c, "Home", () => this.scene.start("Menu"), 391, 851, 185, false);
    muteButton(this, c);
    play(this, data.newRecord ? "new-record" : "game-over");
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  backgroundColor: "#fff6e6",
  input: { touch: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  scene: [Boot, Load, Menu, Runner, GameOver],
});
