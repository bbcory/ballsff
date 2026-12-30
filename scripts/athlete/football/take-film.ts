// A career back's takeovers (play/takes/rb.ts) in real downs, by a scripted thumb, made-up names and colors, the game's own camera and then the moment again from close by, slow.
// take-film.html?id=main.shift&games=2 lists the downs where it is seen (window.found); &g=0&n=14&to=x films that one -> shots/x/00001.png… (30 a second); &now=1 the same down as it was without the rule.
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { stageWord } from "@/components/rebuild/gameday/arcade-hud";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { stageReady } from "@/components/rebuild/gameday/stage3d";
import { makeRng } from "@/lib/games/rng";
import { newSave } from "@/lib/rebuild/season";
import { backGame, knows } from "../../gameday/takeover-down";
import { thumbDown } from "../../gameday/thumbs";
import { camFor } from "./play-cam.virtual.ts";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const W = globalThis as Any;
if (!arcadeOn()) throw new Error("open it with arcade=1: the look is decided as the files load");
W.__KEEP = true;
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), id = q.get("id") ?? "main.shift", skill = N("skill", 0.95);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
const save = (newSave as Any)(pack, 6, 0, 3);
const LAST = ["Marlowe", "Quill", "Tansy", "Brask", "Oduya", "Fenn", "Hollis", "Varga", "Pike", "Lund", "Sorrel", "Kade", "Rusk", "Bell", "Thorne", "Abbot"];
const seenBy = new Set<Any>();
(function names(o: Any) {
  if (!o || typeof o !== "object" || seenBy.has(o)) return;
  seenBy.add(o);
  if (typeof o.n === "string" && typeof o.p === "string") o.n = `Test ${LAST[seenBy.size % LAST.length]}`;
  for (const v of Object.values(o)) names(v);
})(save);
/** Plays a game to its end or to down `until`; `at` gets every down before its thumb. */
function play(g: number, at: (n: number, b: Any, s: Any) => void, until = 300) {
  const s = backGame(save, id, g, N("rated", 0), q.get("pos") ?? "RB") as Any, rng = makeRng(g + 9), own = makeRng(g + 77);
  for (let b = s.next() as Any, n = 0; b && n <= until; b = s.next(), n++) {
    if (s.takeOver()) b = s.beat;
    if (q.get("now")) b.down.sim.o.take = undefined;
    knows(b.down.sim, s.me.id, skill, own, id);
    at(n, b, s);
    s.done(thumbDown(b.down, skill, rng));
  }
}
const is = (e: string, me: string) => {
  const [k, m, by, , how] = e.split(":");
  // (The word of a takeover that has no move of its own.)
  const own = ({ "hot.block": "pancake", "main.block": "broken", "pure.block": "wide", "hot.catch": "escort", "main.catch": "call", "hot.shift": "frenzy", "pure.power": "pile", "hot.power": "drag", "main.zone": "jumpgo", "pure.ball": "convoy" } as Any)[id];
  if (own ? k === own : id === "pure.catch" && (k === "shook" || k === "step") && m === me) return true;
  return k === "cutback" || (k === "beat" && by === me && how === "2" && m === ({ "main.shift": "juke", "main.power": "power", "pure.shift": "hurdle" } as Any)[id]);
};
W.found = [];
if (!q.get("to")) {
  for (let g = N("g", 0); g < N("g", 0) + N("games", 2); g++)
    play(g, (n, b, s) => {
      const sim = b.down.sim, say = sim.say, what: Any[] = [];
      let lane = 0;
      sim.say = function (this: Any, ...e: string[]) { if (this === sim) for (const x of e) if (is(x, s.me.id)) what.push(+sim.t.toFixed(2)); return say.apply(this, e); };
      // (Those that no word tells of: take-marks.ts `watch`.)
      const quiet = (S: Any): boolean => {
        const me = S.byId.get(s.me.id), man = me?.man && S.byId.get(me.man), off = man ? Math.hypot(man.x - me.x, man.y - me.y) : 0, air = S.ball.air, w = S.o.take?.what;
        if (w === "island") return !!air && !!man && air.to === man.id && off > 1.2;
        if (w === "erased") return !!man && S.phase === "live" && S.t > 0.5;
        if (w === "bait") return !!man && !!air && air.to === man.id && !!S.lured;
        return false;
      };
      const step = sim.step;
      sim.step = function (this: Any) { const r = step.call(this); if (this === sim && sim.o.take?.what === "bait" && sim.phase === "live") { const me = sim.byId.get(s.me.id), man = me?.man && sim.byId.get(me.man); if (man && Math.hypot(man.x - me.x, man.y - me.y) > 3) (sim as Any).lured = true; } if (this === sim && !what.length && quiet(sim)) what.push(+sim.t.toFixed(2)); if (this === sim && !lane && sim.lane) lane = sim.ball.held === s.me.id ? 1 : 2; return r; };
      const done = b.down.report.bind(b.down);
      b.down.report = () => { const r = sim.result; if ((id === "pure.press" && r?.kind === "inc" && r.by === s.me.id && sim.events.includes("swat")) || (id === "hot.ball" && sim.events.includes("fumble") && r?.by === s.me.id)) what.push(-1); if (id === "main.block" && sim.o.take && sim.events.includes("broken") && (r?.target === s.me.id || sim.o.play.kind === "run")) what.push(-1); if (!sim.o.take) what.length = 0; if (what.length || (lane === 2 && id === "main.eyes")) W.found.push({ g, n, at: what, run: sim.o.play.kind === "run", yds: r?.yards, los: sim.o.los, kind: r?.kind, t: +sim.t.toFixed(1), take: sim.o.take?.what }); return done(); };
    });
  document.title = "done";
} else {
  const cv = document.getElementById("g") as HTMLCanvasElement, [w, h] = [N("w", 450), N("h", 800)], dt = 1 / 60;
  await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/park|street/.test(p)).map((p) => want(p as PackId))]);
  await stageReady();
  const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", dc2: "#e9e2d0", ez: "#1d3f8f", ezName: "HOME" } as Any;
  const pics: string[] = [];
  const shoot = (close: number | null) => {
    const st = new Stage(cv) as Any;
    st.resize(w, h, 1);
    st.career = true;
    play(N("g", 0), (n, b, s) => {
      if (n !== N("n", 0)) return;
      const sim = b.down.sim, me = s.me.id;
      let clock = 0, first = true, spot: Any = null;
      const hit = new Set<string>();
      const draw = (keep: boolean) => {
        clock += dt;
        const e = sim.events.splice(0) as string[];
        if (e.length) (W.words ??= []).push(...e.map((x: string) => `${sim.t.toFixed(2)} ${x}`));
        for (const x of e) { const [k, , , who] = x.split(":"); if ((k === "beat" || k === "ko") && who) hit.add(who); }
        st.events(sim, e.map((x) => stageWord(x, sim.o.take)));
        const c = sim.byId.get(me), onD = s.job === "def", way = camFor(sim, onD, 0, h, w > h) as Any;
        if (!onD && (sim.phase === "pre" || sim.phase === "motion")) way.fx = (way.fx + c.x) / 2;
        if (close !== null) (spot = { x: c.x, y: c.y }), Object.assign(way, { fx: spot.x, fy: spot.y, back: N("back", 7.5), height: N("up", 3), ahead: 2, lift: 0, speed: 14, orbit: N("orbit", 0.35) });
        st.aim(way, dt, first);
        first = false;
        if (close !== null) {
          // Nobody stands between the lens and the two it is about.
          const C = st.camera.position, [lx, ly] = [C.x + 20, -C.z], foe = sim.ents.filter((x: Any) => x.side !== c.side).sort((a: Any, b: Any) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
          const lens = Math.hypot(lx - c.x, ly - c.y) || 1;
          for (const x of sim.ents) {
            const rig = st.rigs.get(x.id);
            if (!rig) continue;
            const to = Math.hypot(lx - x.x, ly - x.y), aside = Math.abs((x.x - lx) * (c.y - ly) - (x.y - ly) * (c.x - lx)) / lens;
            rig.root.visible = x === c || x === foe || hit.has(x.id) || !(to < lens + 0.5 && aside < 2.4);
          }
        }
        st.frame(sim, kit, { clock, shake: 0, toGo: b.q?.togo ?? 10, side: onD ? "d" : "o", flip: onD, me, plain: false }, dt);
        if (hit.size) for (const id of hit) { const d = st.rigs.get(id)?.doing ?? "-"; if (W.lastDoing !== id + d) (W.lastDoing = id + d), (W.words ??= []).push(`${sim.t.toFixed(2)} ~${id.slice(-5)} does ${d}`); }
        if (keep) {
          // (&title=…&line=…: its name and what it does, along the bottom.)
          const o = (W.out ??= document.createElement("canvas")) as HTMLCanvasElement;
          [o.width, o.height] = [w, h];
          const x = o.getContext("2d")!;
          x.drawImage(cv, 0, 0, w, h);
          const title = q.get("title"), line = q.get("line");
          if (title) {
            const g = x.createLinearGradient(0, h - 150, 0, h);
            g.addColorStop(0, "rgba(6,10,24,0)");
            g.addColorStop(0.45, "rgba(6,10,24,0.82)");
            x.fillStyle = g;
            x.fillRect(0, h - 150, w, 150);
            x.textAlign = "center";
            x.fillStyle = "#ffd21f";
            x.font = "900 34px Arial, sans-serif";
            x.fillText(title.toUpperCase(), w / 2, h - 58);
            x.fillStyle = "#fff";
            x.font = "600 17px Arial, sans-serif";
            x.fillText((close === null ? "" : "Slow: ") + (line ?? ""), w / 2, h - 28);
          }
          pics.push(o.toDataURL("image/jpeg", 0.93));
        }
      };
      for (let i = 0; i < 90; i++) draw(close === null && i > 50 && i % 2 === 0);
      const step = sim.step;
      let k = 0;
      sim.step = function (this: Any) {
        const r = step.call(this);
        if (this === sim) k++, draw(close === null ? k % 2 === 0 : Math.abs(sim.t - close) < 1);
        return r;
      };
      const report = b.down.report.bind(b.down);
      b.down.report = () => {
        W.end = { ...sim.result, t: sim.t };
        for (let i = 0; i < 90; i++) step.call(sim), draw(close === null ? i % 2 === 0 : Math.abs(sim.t + i / 60 - close) < 1);
        return report();
      };
    }, N("n", 0));
    st.dispose?.();
  };
  shoot(q.get("close") ? N("close", 0) : null);
  for (let i = 0; i < pics.length; i++) await fetch(`/shot?name=${q.get("to")}/${String(i).padStart(5, "0")}`, { method: "POST", body: await (await fetch(pics[i]!)).blob() });
  W.count = pics.length;
  document.title = "done";
}
