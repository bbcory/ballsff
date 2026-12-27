// The City's first street corner, as a picture: /corner.html?hour=day|night&w=844&h=390 (corner-shot.ts opens it).
//   man=0 leaves the full player out; lite=1 the lighter build (nothing in the air). When it is done the page's title
//   says "done" and window.STATS has the draws, triangles and memory of the last picture.
//   live=1: the page then keeps drawing, with the hour going on (the tram comes, stands and goes, the wind is in the
//   palms and flags), and `live.hold(seconds)` and `live.one(pictures)` measure it (corner-live.md says how). pr=2 sets
//   how many dots a point of the screen has; t=40 the moment of the still picture. fit=1&meter=1: for a phone, as large
//   as its screen, with a small badge in the corner: pictures a second, the page's own time for one, the longest wait
//   between two in the last ten seconds and since the start. The badge is one line until tapped; a tap opens it and copies
//   the numbers. Turning the phone and the Day / Night button change the picture inside the page, without loading it again.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { finish, letters } from "@/components/park/courts/kit";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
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
// (fit=1: as large as the screen it is opened on, for a phone.)
const FIT = q.get("fit") === "1";
let [W, Ht] = FIT ? [window.innerWidth, window.innerHeight] : [num("w", 844), num("h", 390)];
const said: string[] = [];
/** Something failed: kept for STATS, and in the page said on the screen (page.html shows it). */
const tell = (w: string) => (said.push(w), (window as unknown as { SAY?: (w: string) => void }).SAY?.(w));
const stats: Record<string, unknown> = { hour: q.get("hour") === "night" ? "night" : "day", w: W, h: Ht };
(window as unknown as { STATS: unknown }).STATS = stats;
const LIVE = q.get("live") === "1";
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = !LIVE;
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}

const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
r.setPixelRatio(num("pr", FIT ? Math.min(2, window.devicePixelRatio || 1) : window.devicePixelRatio || 1));
r.setSize(W, Ht);
r.info.autoReset = false;
await Promise.all([faces(), letters()]);
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;

/** The corner at one hour, standing: what draws it, what moves in it, how it is framed, and how it goes away again. */
interface Stand {
  night: boolean;
  scene: THREE.Scene;
  draw(): void;
  /** Everything that moves, moved on to this moment (`dt` since the picture before). */
  move(t: number, dt: number): void;
  /** The size and the framing for the screen as it is now (wide or upright). */
  frame(): void;
  gone(): void;
}

async function stand(night: boolean): Promise<Stand> {
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
  /** What moves of the full people when the corner is live: each is told the moment and how long since the last picture. */
  const movers: ((t: number, dt: number) => void)[] = [];
  /** The two who stand elsewhere in the upright view: put where the view has them. */
  const places: ((upright: boolean) => void)[] = [];
  const scene = new THREE.Scene();
  const t0 = performance.now();
  const place = corner({ night, keep, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), lite: q.get("lite") === "1", upright: Ht > W, live: LIVE, far: (q.get("far") ?? "ab") as "ab" });
  stats["builtMs"] = Math.round(performance.now() - t0);
  Object.assign(stats, place.counts);
  scene.add(place.group, ...place.lights);
  scene.environment = env;
  scene.environmentIntensity = night ? 0.12 : 0.3;
  /** Somebody and the dark under them, at the place the view gives them. */
  const both = (id: string, root: THREE.Object3D, dark: THREE.Object3D | null, lift = 0) => {
    const two = place.both[id];
    if (two)
      places.push((upright) => {
        const [x, y, z, turn] = two[upright ? 1 : 0];
        root.position.set(x, y + lift, z);
        root.rotation.y = turn;
        root.updateMatrixWorld(true);
        dark?.position.set(x, y + 0.06, z);
      });
  };

  // The player in front: a plain arcade man in street clothes, standing as he stands in the closet.
  if (q.get("man") !== "0")
    try {
      const wear: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
      await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(wear)).then(loadPrints)]);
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
      const dark = shadowOf(x, z, night, keep);
      scene.add(ath.root, dark);
      both("you", ath.root, dark);
      stats["man"] = "there";
    } catch (e) {
      tell("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
      stats["man"] = "failed";
    }

  // The eight of the corner who are made in full: Lou hands Dee her fish, Coach Amos on the court's bench, Junie looks up at you, Dad
  // on his way home, Renata and Moe laughing outside the shoe store, Mrs. Pell with Biscuit.
  if (q.get("four") !== "0")
    try {
      // (Only what these eight wear, by day or by night, and only the two builds they are made in: nothing else is asked for.)
      await loadFull([1, 2], [...new Set([...FULL, ...NEAR].flatMap((p) => [p.day, p.night]).flatMap((o) => (o ? piecesOf(o) : [])))]);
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
        both(p.id, one.ath.root, dark);
        if (goes) {
          // (The loop stays on the road, short of you and of the kerbs, and turns toward the middle of the street.)
          const [pace, long, rad, side] = p.id === "city-dad" ? [4.2, 10, 5, -x * Math.cos(turn) >= 0 ? 1 : -1] : [3.6, 20, 7, -x * Math.cos(turn) >= 0 ? 1 : -1];
          const [fx, fz, nx, nz] = [Math.sin(turn), Math.cos(turn), Math.cos(turn) * side, -Math.sin(turn) * side];
          const round = 2 * long + 2 * Math.PI * rad;
          movers.push((t, dt) => {
            const s = (pace * t) % round;
            let [f, n, h] = [0, 0, 0];
            if (s < long) [f, n, h] = [s, 0, 0];
            else if (s < long + Math.PI * rad) {
              const a = (s - long) / rad;
              [f, n, h] = [long + rad * Math.sin(a), rad * (1 - Math.cos(a)), a];
            } else if (s < 2 * long + Math.PI * rad) [f, n, h] = [2 * long + Math.PI * rad - s, 2 * rad, Math.PI];
            else {
              const a = (s - 2 * long - Math.PI * rad) / rad;
              [f, n, h] = [-rad * Math.sin(a), rad * (1 + Math.cos(a)), Math.PI + a];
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
      tell("the four: " + String((e as Error)?.stack ?? e).slice(0, 400));
      stats["four"] = "failed";
    }

  // The camera: behind the player and a little above, down the street to the sea. Upright it stands further back and looks up more.
  const cam = new THREE.PerspectiveCamera(38, W / Ht, 0.5, 9000);
  const grade = night ? { cool: "-0.012, 0.0, 0.03", warm: "0.02, 0.008, -0.004", edge: "0.3, 0.34, 0.55", edgeK: 0.5, sat: 1.14, punch: 0.2 } : { cool: "0.0, 0.008, 0.028", warm: "0.03, 0.014, -0.012", edge: "0.62, 0.5, 0.5", edgeK: 0.32, sat: 1.12, punch: 0.16 };
  const picture = Picture.can(r) ? keep(new Picture(4, finish(grade))) : null;
  stats["glow"] = !!picture;
  const frame = () => {
    const wide = W > Ht;
    r.setSize(W, Ht);
    cam.fov = num("fov", wide ? 38 : 66);
    cam.aspect = W / Ht;
    cam.position.set(num("cx", wide ? 3.6 : 6), num("cy", wide ? 6.3 : 5.2), num("cz", wide ? 35 : 31));
    cam.lookAt(num("lx", wide ? -0.5 : -9), num("ly", wide ? 6.4 : 11), num("lz", wide ? -60 : -40));
    cam.updateProjectionMatrix();
    picture?.resize(r);
    for (const f of places) f(!wide);
  };
  const draw = () => {
    r.toneMappingExposure = night ? 1.12 : 1.0;
    r.info.reset();
    if (picture) picture.render(r, scene, cam);
    else r.render(scene, cam);
  };
  frame();
  return {
    night,
    scene,
    draw,
    frame,
    move(t, dt) {
      place.tick(t);
      for (const m of movers) m(t, dt);
    },
    gone() {
      for (const o of trash) o.dispose();
    },
  };
}

let now = await stand(q.get("hour") === "night");
let ms = 0;
for (let i = 0; i < 24; i++) {
  now.move(num("t", 40) + i / 30, 0);
  const a = performance.now();
  now.draw();
  if (i > 3) ms = Math.max(0, performance.now() - a);
  if (i % 8 === 0) await new Promise((ok) => requestAnimationFrame(ok));
}
/** Every picture the scene holds, once each, with their smaller copies (as scripts/park/court.ts counts them). */
const count = () => {
  const seen = new Map<string, number>();
  const take = (v: unknown) => {
    const x = v as THREE.Texture | null;
    if (!x || !(x as { isTexture?: boolean }).isTexture) return;
    const im = x.image as { width?: number; height?: number } | undefined;
    if (!im?.width || !im.height) return;
    seen.set(x.uuid, im.width * im.height * 4 * (x.generateMipmaps ? 4 / 3 : 1));
  };
  now.scene.traverse((o) => {
    const ms2 = (o as THREE.Mesh).material;
    for (const m of Array.isArray(ms2) ? ms2 : ms2 ? [ms2] : []) {
      for (const v of Object.values(m)) take(v);
      for (const v of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take((v as THREE.IUniform).value);
    }
  });
  Object.assign(stats, { hour: now.night ? "night" : "day", w: W, h: Ht, draws: r.info.render.calls, triangles: r.info.render.triangles, pictures: seen.size, MB: +([...seen.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1), programs: r.info.programs?.length ?? 0, said });
};
count();
stats["lastPictureMs"] = +ms.toFixed(1);
// (save=name: the picture goes to the server that serves this page, which writes it to a file: corner-serve.ts.)
if (q.get("save")) {
  await fetch(`/shot?name=${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((b2) => ok(b2!))) }).catch(() => undefined);
}
document.title = "done";
waiting?.remove();

// ── moving, and measured ─────────────────────────────────────────────────
if (LIVE) {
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
  const sound = new CornerSound();
  /** Everything that moves, moved on to this moment. */
  const move = (t: number) => {
    // (The tram's round is 50 s: at 22 it sets off toward us from the left, at 42 it leaves to the right.)
    const [p0, p1] = [((was % 50) + 50) % 50, ((t % 50) + 50) % 50];
    if (p0 < 22 && p1 >= 22) sound.tram(-1, 12);
    if (p0 < 42 && p1 >= 42) sound.tramGoes(1, 8);
    now.move(t, Math.min(0.1, Math.max(0, t - was)));
    was = t;
  };
  const step = (at: number) => {
    const a = performance.now();
    move(hour());
    now.draw();
    if (on) {
      const w = performance.now() - a;
      if (last) gaps.push(at - last);
      work.push(w);
      if (last && at - last > 25 && late.length < 40) late.push([+hour().toFixed(2), +(at - last).toFixed(1), +w.toFixed(1)]);
    }
    last = at;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  if (q.get("meter") === "1") {
    const BOX = "position:fixed;z-index:9;font:600 12px ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.55);border:0;border-radius:8px;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;";
    const badge = document.createElement("div");
    badge.style.cssText = BOX + "left:max(8px,env(safe-area-inset-left));bottom:max(8px,env(safe-area-inset-bottom));font-size:9px;line-height:1.35;padding:4px 7px;white-space:pre";
    const other = document.createElement("button");
    other.style.cssText = BOX + "right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));padding:8px 12px";
    const label = () => (other.textContent = now.night ? "Day" : "Night");
    label();
    // Day / Night: the other hour is built inside the page behind the last picture, then takes its place. Nothing is loaded again.
    let busy = false;
    other.onclick = async () => {
      if (busy) return;
      busy = true;
      other.textContent = "…";
      await new Promise((ok) => setTimeout(ok, 30));
      try {
        const next = await stand(!now.night);
        next.move(hour(), 0);
        const old = now;
        now = next;
        old.gone();
        now.draw();
        if (sound.playing) sound.night(now.night);
        count();
      } catch (e) {
        tell("the other hour: " + String((e as Error)?.stack ?? e).slice(0, 400));
      }
      busy = false;
      label();
    };
    document.body.append(badge, other);
    // The corner's sound (Game sounds: made in the browser, nothing loaded), behind a speaker button, off at first. The button says what a tap does.
    if (PAGE) {
      const speaker = document.createElement("button");
      const show = () => (speaker.textContent = sound.playing ? "Sound off" : "Sound on");
      show();
      // (60 px up: a private page has a comment bubble in that corner.)
      speaker.style.cssText = BOX + "right:max(8px,env(safe-area-inset-right));bottom:calc(max(8px,env(safe-area-inset-bottom)) + 60px);padding:8px 12px";
      speaker.onclick = () => {
        if (sound.playing) sound.off();
        else sound.on({ night: now.night });
        show();
        setTimeout(show, 400);
      };
      document.body.append(speaker);
      window.addEventListener("pagehide", () => sound.gone());
    }
    /** The last ten seconds: [when, how long since the picture before]. */
    let recent: [number, number][] = [];
    let [seen, worstEver, before] = [0, 0, 0];
    const tally = (at: number) => {
      // (Not the wait while the other hour is being built: that one is ours, and said beside it.)
      if (before && seen > 30 && !busy) {
        recent.push([at, at - before]);
        worstEver = Math.max(worstEver, at - before);
      }
      before = at;
      seen++;
      requestAnimationFrame(tally);
    };
    requestAnimationFrame(tally);
    let [text, open] = ["", false];
    const write = () => {
      const at = performance.now();
      recent = recent.filter((x) => at - x[0] < 10000);
      if (recent.length < 5) return;
      const gaps2 = recent.map((x) => x[1]).sort((a, b) => a - b);
      const span = (recent[recent.length - 1]![0] - recent[0]![0]) / 1000 || 1;
      const aSecond = `${(recent.length / span).toFixed(0)} a second`;
      text = `${now.night ? "night" : "day"} ${W}x${Ht} x${r.getPixelRatio()}\n${aSecond}\nbetween two: ${gaps2[Math.floor(gaps2.length / 2)]!.toFixed(1)} ms, 95 of 100 under ${gaps2[Math.floor(gaps2.length * 0.95)]!.toFixed(1)}\nlongest, 10 s: ${gaps2[gaps2.length - 1]!.toFixed(0)} ms, ever: ${worstEver.toFixed(0)} ms\n${r.info.render.calls} draws, ${Math.round(r.info.render.triangles / 1000)}k triangles, ${stats["MB"]} MB\nready after ${(start / 1000).toFixed(1)} s`;
      badge.textContent = open ? text : aSecond;
    };
    setInterval(write, 500);
    // (One line until tapped; a tap opens it and copies the numbers, the next closes it.)
    badge.onclick = () => {
      open = !open;
      write();
      if (open) void navigator.clipboard?.writeText(text).then(() => undefined, () => undefined);
    };
    // Turned, or given its real size late (a frame that grows after the page started): the new size and the other framing, everything else goes on.
    if (FIT) {
      const fit = () => {
        const [w, h] = [window.innerWidth, window.innerHeight];
        if (w < 50 || h < 50 || (w === W && h === Ht)) return;
        [W, Ht] = [w, h];
        now.frame();
        Object.assign(stats, { w: W, h: Ht });
      };
      window.addEventListener("resize", fit);
      window.addEventListener("orientationchange", () => setTimeout(fit, 300));
      setInterval(fit, 1000);
    }
  }
  const geometry = () => {
    const done = new Set<string>();
    let bytes = 0;
    now.scene.traverse((o) => {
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
      const each: number[] = [];
      for (let i = 0; i < pictures; i++) {
        const a = performance.now();
        move(hour() + i / 60);
        now.draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        each.push(performance.now() - a);
      }
      return { hour: stats["hour"], size: `${W}x${Ht} x${r.getPixelRatio()}`, onePicture: cut(each.slice(5)) };
    },
  };
}
