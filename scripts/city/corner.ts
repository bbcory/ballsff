// The City's first street corner, as a picture: /corner.html?hour=day|night&w=844&h=390 (corner-shot.ts opens it).
//   man=0 leaves the full player out; lite=1 the lighter build (nothing in the air). When it is done the page's title
//   says "done" and window.STATS has the draws, triangles and memory of the last picture.
//   live=1: the page then keeps drawing, with the hour going on (the tram comes, stands and goes, the wind is in the
//   palms and flags), and `live.hold(seconds)` and `live.one(pictures)` measure it (corner-live.md says how). pr=2 sets
//   how many dots a point of the screen has; t=40 the moment of the still picture. fit=1&meter=1: for a phone, as large
//   as its screen, with a small badge in the corner: pictures a second, the page's own time for one, the longest wait
//   between two in the last ten seconds and since the start. Tap the badge to copy the numbers; "day"/"night" changes the hour.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { finish, letters } from "@/components/park/courts/kit";
import { gearOfOutfit, loadPrints, loadStreet, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { faces } from "./corner-paint";
import { corner, shadowOf } from "./corner-scene";
import { CornerSound } from "./corner-sound";
import { alive, loadFull, person, walker } from "./full";
import { FULL, NEAR } from "./people";

const q = new URLSearchParams(location.search);
/** The page as Cory opens it on a phone (page.html, built by corner-build.ts): fills the screen, moves, with the meter. */
const PAGE = !!(window as unknown as { CITY_PAGE?: boolean }).CITY_PAGE;
if (PAGE) for (const k of ["fit", "meter", "live", "arcade"]) if (!q.has(k)) q.set(k, "1");
const waiting = document.getElementById("wait");
const num = (k: string, d: number) => Number(q.get(k) ?? d);
const night = q.get("hour") === "night";
// (fit=1: as large as the screen it is opened on, for a phone.)
const FIT = q.get("fit") === "1";
const [W, Ht] = FIT ? [window.innerWidth, window.innerHeight] : [num("w", 844), num("h", 390)];
const said: string[] = [];
const stats: Record<string, unknown> = { hour: night ? "night" : "day", w: W, h: Ht };
(window as unknown as { STATS: unknown }).STATS = stats;
const LIVE = q.get("live") === "1";
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = !LIVE;
/** What moves of the full people when the corner is live: each is told the moment and how long since the last picture. */
const movers: ((t: number, dt: number) => void)[] = [];
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}

const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
r.setPixelRatio(num("pr", FIT ? Math.min(2, window.devicePixelRatio || 1) : window.devicePixelRatio || 1));
r.setSize(W, Ht);
r.toneMappingExposure = night ? 1.12 : 1.0;
const trash: { dispose(): void }[] = [];
const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
await Promise.all([faces(), letters()]);

const scene = new THREE.Scene();
const t0 = performance.now();
const place = corner({ night, keep, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), lite: q.get("lite") === "1", upright: Ht > W, live: q.get("live") === "1" });
stats["builtMs"] = Math.round(performance.now() - t0);
scene.add(place.group, ...place.lights);
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env;
scene.environmentIntensity = night ? 0.12 : 0.3;

// The player in front: a plain arcade man in street clothes, standing as he stands in the closet.
if (q.get("man") !== "0")
  try {
    const wear: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
    await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1).then(loadPrints)]);
    const ap = appearanceOf({ id: "city-you", ht: 78, wt: 212 } as Parameters<typeof appearanceOf>[0]);
    const ath = new Athlete(6.5, ap.build, "arcade", true);
    const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "7", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
    const man = withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: gearOfOutfit(wear), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
    keep(man);
    ath.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    const d = new Drive();
    for (let i = 0; i < 90; i++) {
      ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      ath.finish(d, 1 / 60, i === 0);
    }
    const [x, y, z, turn] = place.spots["you"]!;
    ath.root.position.set(x, y, z);
    ath.root.rotation.y = turn;
    ath.root.updateMatrixWorld(true);
    scene.add(ath.root, shadowOf(x, z, night, keep));
    stats["man"] = "there";
  } catch (e) {
    said.push("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
    stats["man"] = "failed";
  }

// The eight of the corner who are made in full: Lou hands Dee her fish, Coach Amos on the court's bench, Junie looks up at you, Dad
// on his way home, Renata and Moe laughing outside the shoe store, Mrs. Pell with Biscuit.
if (q.get("four") !== "0")
  try {
    await loadFull();
    const where = place.spots;
    // (The two furthest off take the lightest build.)
    const STEP: Record<string, 1 | -1> = { "city-dad": 1, "city-pell": -1 };
    const LOOK = place.looks;
    const far: Record<string, 1 | 2> = { "city-amos": 2, "city-dad": 2 };
    for (const p of [...FULL, ...NEAR]) {
      const spot = where[p.id];
      if (!spot) continue;
      // (Dad and Mrs. Pell are caught in a step, and both look over at you.)
      // Live, Dad and Mrs. Pell walk a long loop (two straights and two wide turns, so Biscuit has room); the others breathe and glance.
      const goes = LIVE && !!STEP[p.id];
      const one = goes ? walker(p, night, far[p.id] ?? 1) : LIVE ? alive(p, night, far[p.id] ?? 1, LOOK[p.id] ?? 0) : person(STEP[p.id] ? { ...p, step: STEP[p.id]! } : p, night, false, far[p.id] ?? 1, LOOK[p.id] ?? 0);
      keep({ dispose: one.gone });
      const [x, y, z, turn] = spot;
      one.ath.root.position.set(x, one.seat ? 1.7 - one.seat : y, z);
      one.ath.root.rotation.y = turn;
      one.ath.root.updateMatrixWorld(true);
      scene.add(one.ath.root);
      const dark = !one.seat && p.id !== "city-lou" ? shadowOf(x, z, night, keep, y) : null;
      if (dark) scene.add(dark);
      if (goes) {
        // (The loop stays on the road, short of you and of the kerbs, and turns toward the middle of the street.)
        const [pace, long, r, side] = p.id === "city-dad" ? [4.2, 10, 5, -x * Math.cos(turn) >= 0 ? 1 : -1] : [3.6, 20, 7, -x * Math.cos(turn) >= 0 ? 1 : -1];
        const [fx, fz, nx, nz] = [Math.sin(turn), Math.cos(turn), Math.cos(turn) * side, -Math.sin(turn) * side];
        const round = 2 * long + 2 * Math.PI * r;
        movers.push((t, dt) => {
          const s = (pace * t) % round;
          let [f, n, h] = [0, 0, 0];
          if (s < long) [f, n, h] = [s, 0, 0];
          else if (s < long + Math.PI * r) {
            const a = (s - long) / r;
            [f, n, h] = [long + r * Math.sin(a), r * (1 - Math.cos(a)), a];
          } else if (s < 2 * long + Math.PI * r) [f, n, h] = [2 * long + Math.PI * r - s, 2 * r, Math.PI];
          else {
            const a = (s - 2 * long - Math.PI * r) / r;
            [f, n, h] = [-r * Math.sin(a), r * (1 + Math.cos(a)), Math.PI + a];
          }
          const [px, pz] = [x + fx * f + nx * n, z + fz * f + nz * n];
          one.ath.root.position.set(px, y, pz);
          one.ath.root.rotation.y = turn + h * side;
          one.step(dt, pace);
          dark?.position.set(px, y + 0.06, pz);
        });
      } else if (LIVE) movers.push((_t, dt) => one.step(dt, 0));
    }
    stats["four"] = "there";
  } catch (e) {
    said.push("the four: " + String((e as Error)?.stack ?? e).slice(0, 400));
    stats["four"] = "failed";
  }

// The camera: behind the player and a little above, down the street to the sea. Upright it stands further back and looks up more.
const wide = W > Ht;
const cam = new THREE.PerspectiveCamera(num("fov", wide ? 38 : 66), W / Ht, 0.5, 9000);
cam.position.set(num("cx", wide ? 3.6 : 6), num("cy", wide ? 6.3 : 5.2), num("cz", wide ? 35 : 31));
cam.lookAt(num("lx", wide ? -0.5 : -9), num("ly", wide ? 6.4 : 11), num("lz", wide ? -60 : -40));

const grade = night ? { cool: "-0.012, 0.0, 0.03", warm: "0.02, 0.008, -0.004", edge: "0.3, 0.34, 0.55", edgeK: 0.5, sat: 1.14, punch: 0.2 } : { cool: "0.0, 0.008, 0.028", warm: "0.03, 0.014, -0.012", edge: "0.62, 0.5, 0.5", edgeK: 0.32, sat: 1.12, punch: 0.16 };
const picture = Picture.can(r) ? new Picture(4, finish(grade)) : null;
picture?.resize(r);
stats["glow"] = !!picture;
r.info.autoReset = false;
const draw = () => {
  r.info.reset();
  if (picture) picture.render(r, scene, cam);
  else r.render(scene, cam);
};
let ms = 0;
for (let i = 0; i < 24; i++) {
  place.tick(num("t", 40) + i / 30);
  const a = performance.now();
  draw();
  if (i > 3) ms = Math.max(0, performance.now() - a);
  if (i % 8 === 0) await new Promise((ok) => requestAnimationFrame(ok));
}
/** Every picture the scene holds, once each, with their smaller copies (as scripts/park/court.ts counts them). */
const seen = new Map<string, number>();
const take = (v: unknown) => {
  const x = v as THREE.Texture | null;
  if (!x || !(x as { isTexture?: boolean }).isTexture) return;
  const im = x.image as { width?: number; height?: number } | undefined;
  if (!im?.width || !im.height) return;
  seen.set(x.uuid, im.width * im.height * 4 * (x.generateMipmaps ? 4 / 3 : 1));
};
scene.traverse((o) => {
  const ms2 = (o as THREE.Mesh).material;
  for (const m of Array.isArray(ms2) ? ms2 : ms2 ? [ms2] : []) {
    for (const v of Object.values(m)) take(v);
    for (const v of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take((v as THREE.IUniform).value);
  }
});
Object.assign(stats, {
  draws: r.info.render.calls,
  triangles: r.info.render.triangles,
  pictures: seen.size,
  MB: +([...seen.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1),
  programs: r.info.programs?.length ?? 0,
  lastPictureMs: +ms.toFixed(1),
  ...place.counts,
  said,
});
document.title = "done";
waiting?.remove();

// ── moving, and measured ─────────────────────────────────────────────────
if (q.get("live") === "1") {
  const gl = r.getContext();
  const dot = new Uint8Array(4);
  const heap = () => +(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1);
  /** The middle one, the one 95 of 100 are quicker than, and the worst (ms). */
  const cut = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    const at = (k: number) => +(s[Math.min(s.length - 1, Math.floor(s.length * k))] ?? 0).toFixed(2);
    return { mid: at(0.5), p95: at(0.95), worst: at(1), over17: a.filter((x) => x > 17.2).length, over33: a.filter((x) => x > 33.8).length };
  };
  const start = performance.now();
  const hour = () => num("t", 40) + (performance.now() - start) / 1000;
  let [gaps, work, last, on] = [[] as number[], [] as number[], 0, false];
  /** The late ones: when in the hour, how long since the picture before, and the page's own share of it (ms). */
  let late: [number, number, number][] = [];
  let was = hour();
  /** Everything that moves, moved on to this moment. */
  const sound = new CornerSound();
  const move = (t: number) => {
    place.tick(t);
    // (The tram's round is 50 s: at 22 it sets off toward us from the left, at 42 it leaves to the right.)
    const [p0, p1] = [((was % 50) + 50) % 50, ((t % 50) + 50) % 50];
    if (p0 < 22 && p1 >= 22) sound.tram(-1, 12);
    if (p0 < 42 && p1 >= 42) sound.tramGoes(1, 8);
    for (const m of movers) m(t, Math.min(0.1, Math.max(0, t - was)));
    was = t;
  };
  const step = (now: number) => {
    const a = performance.now();
    move(hour());
    draw();
    if (on) {
      const w = performance.now() - a;
      if (last) gaps.push(now - last);
      work.push(w);
      if (last && now - last > 25 && late.length < 40) late.push([+hour().toFixed(2), +(now - last).toFixed(1), +w.toFixed(1)]);
    }
    last = now;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  if (q.get("meter") === "1") {
    const badge = document.createElement("div");
    badge.style.cssText = "position:fixed;left:max(8px,env(safe-area-inset-left));bottom:max(8px,env(safe-area-inset-bottom));z-index:9;font:600 10px/1.35 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.62);padding:6px 8px;border-radius:8px;white-space:pre;-webkit-user-select:none;user-select:none";
    const other = document.createElement("a");
    other.textContent = night ? "Day" : "Night";
    const to = new URLSearchParams(q);
    to.set("hour", night ? "day" : "night");
    other.href = "?" + to.toString();
    other.style.cssText = "position:fixed;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));z-index:9;font:600 12px ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.62);padding:8px 12px;border-radius:8px;text-decoration:none";
    document.body.append(badge, other);
    // The corner's sound (Game sounds: made in the browser, nothing loaded), behind a speaker button, off at first.
    if (PAGE) {
      const speaker = document.createElement("button");
      const show = () => (speaker.textContent = sound.playing ? "Sound on" : "Sound off");
      show();
      speaker.style.cssText = "position:fixed;right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));z-index:9;font:600 12px ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.62);padding:8px 12px;border:0;border-radius:8px";
      speaker.onclick = () => {
        if (sound.playing) sound.off();
        else sound.on({ night });
        show();
        setTimeout(show, 400);
      };
      document.body.append(speaker);
      window.addEventListener("pagehide", () => sound.gone());
    }
    /** The last ten seconds: [when, how long since the picture before, the page's own share]. */
    let recent: [number, number, number][] = [];
    let [seen, worstEver, before] = [0, 0, 0];
    const count = (now: number) => {
      if (before && seen > 30) {
        recent.push([now, now - before, 0]);
        worstEver = Math.max(worstEver, now - before);
      }
      before = now;
      seen++;
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    let text = "";
    setInterval(() => {
      const now = performance.now();
      recent = recent.filter((x) => now - x[0] < 10000);
      if (recent.length < 5) return;
      const gaps2 = recent.map((x) => x[1]).sort((a, b) => a - b);
      const span = (recent[recent.length - 1]![0] - recent[0]![0]) / 1000 || 1;
      text = `${night ? "night" : "day"} ${W}x${Ht} x${r.getPixelRatio()}\n${(recent.length / span).toFixed(0)} a second\nbetween two: ${gaps2[Math.floor(gaps2.length / 2)]!.toFixed(1)} ms, 95 of 100 under ${gaps2[Math.floor(gaps2.length * 0.95)]!.toFixed(1)}\nlongest, 10 s: ${gaps2[gaps2.length - 1]!.toFixed(0)} ms, ever: ${worstEver.toFixed(0)} ms\n${r.info.render.calls} draws, ${Math.round(r.info.render.triangles / 1000)}k triangles, ${stats["MB"]} MB\nready after ${(start / 1000).toFixed(1)} s`;
      badge.textContent = text;
    }, 500);
    badge.onclick = () => void navigator.clipboard?.writeText(text).then(() => (badge.style.background = "rgba(20,110,60,.8)"), () => undefined);
    // (Turned on its side, the phone gets the other view: built again.)
    if (FIT) {
      const turned = () => setTimeout(() => (window.innerWidth > window.innerHeight) !== (W > Ht) && location.reload(), 350);
      window.addEventListener("orientationchange", turned);
      window.addEventListener("resize", turned);
    }
  }
  const geometry = () => {
    const done = new Set<string>();
    let bytes = 0;
    scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g || done.has(g.uuid)) return;
      done.add(g.uuid);
      for (const a of Object.values(g.attributes)) bytes += (a as THREE.BufferAttribute).array.byteLength;
      if (g.index) bytes += g.index.array.byteLength;
    });
    return +(bytes / 1048576).toFixed(1);
  };
  (window as unknown as { live: unknown }).live = {
    /** Lets it run for so many seconds as the screen asks for pictures: how far apart they came, and the page's own share of each. */
    async hold(seconds = 60) {
      const before = heap();
      [gaps, work, last, on] = [[], [], 0, true];
      late = [];
      await new Promise((ok) => setTimeout(ok, seconds * 1000));
      on = false;
      const total = gaps.reduce((a, b) => a + b, 0);
      return { hour: stats["hour"], size: `${W}x${Ht} x${r.getPixelRatio()}`, seconds, pictures: gaps.length, aSecond: +((gaps.length / total) * 1000).toFixed(1), apart: cut(gaps), pageWork: cut(work), draws: r.info.render.calls, triangles: r.info.render.triangles, picturesMB: stats["MB"], shapesMB: geometry(), pageMB: [before, heap()], builtMs: stats["builtMs"], late };
    },
    /** One picture with the chip's share in it: drawn, then waited for (one dot is read back), so many times in a row. */
    one(pictures = 200) {
      const ms: number[] = [];
      for (let i = 0; i < pictures; i++) {
        const a = performance.now();
        move(hour() + i / 60);
        draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        ms.push(performance.now() - a);
      }
      return { hour: stats["hour"], size: `${W}x${Ht} x${r.getPixelRatio()}`, onePicture: cut(ms.slice(5)) };
    },
  };
}
