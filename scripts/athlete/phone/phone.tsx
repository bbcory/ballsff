// The new players on a real phone, nothing else: the creator, a live five on five and live football plays, with a counter of
// how smoothly each runs. Built by build.ts, handed out on the home network by serve.ts. Not part of the app.
import "@/styles.css";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { Moves } from "./moves";
import { Play } from "./play";

// The arcade look is on here, and only here, until Cory says yes (`?arcade=0` shows the old one).
if (!new URLSearchParams(location.search).get("arcade") && localStorage.getItem("bb-arcade") === null) localStorage.setItem("bb-arcade", "1");
const go = new URLSearchParams(location.search).get("go");
const log = (kind: string, more: Record<string, unknown> = {}) => void fetch("/report", { method: "POST", body: JSON.stringify({ go, kind, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ...more }) }).catch(() => undefined);
addEventListener("error", (e) => log("error", { msg: String(e.message).slice(0, 300) }));
addEventListener("unhandledrejection", (e) => log("error", { msg: String(e.reason).slice(0, 300) }));

/** Frames a second over the last two seconds, the worst wait, and a line home every ten. */
function useMeter() {
  const [m, set] = useState({ fps: 0, worst: 0 });
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let gaps: number[] = [];
    let long: number[] = [];
    const tick = (t: number) => {
      if (last && t - last < 2000) (gaps.push(t - last), long.push(t - last));
      last = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const a = setInterval(() => {
      if (gaps.length) set({ fps: Math.round(1000 / (gaps.reduce((x, y) => x + y, 0) / gaps.length)), worst: Math.round(Math.max(...gaps)) });
      gaps = [];
    }, 2000);
    const b = setInterval(() => {
      const s = long.sort((x, y) => x - y);
      if (s.length) log("speed", { fps: Math.round(1000 / (s.reduce((x, y) => x + y, 0) / s.length)), p95: Math.round(s[Math.floor(s.length * 0.95)]!), worst: Math.round(s[s.length - 1]!) });
      long = [];
    }, 10000);
    return () => (cancelAnimationFrame(raf), clearInterval(a), clearInterval(b));
  }, []);
  return m;
}
const Bar = () => {
  const m = useMeter();
  return (
    <div style={{ position: "fixed", zIndex: 9, top: "calc(env(safe-area-inset-top) + 6px)", left: 10, right: 10, display: "flex", justifyContent: "space-between", font: "600 14px system-ui", color: "#fff" }}>
      <a href="/" style={{ padding: "8px 14px", borderRadius: 99, background: "rgba(30,34,44,.85)", color: "#fff", textDecoration: "none" }}>Back</a>
      <span style={{ padding: "8px 14px", borderRadius: 99, background: "rgba(30,34,44,.85)" }}>{m.fps || "..."} a second</span>
    </div>
  );
};
const wait = <p style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", color: "#9aa3b2", font: "600 16px system-ui" }}>Loading players...</p>;

function Live({ start }: { start: (cv: HTMLCanvasElement) => Promise<(dt: number) => void> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [up, setUp] = useState(false);
  const [bad, setBad] = useState("");
  useEffect(() => {
    const cv = ref.current!;
    let raf = 0;
    let gone = false;
    cv.addEventListener("webglcontextlost", () => (log("graphics lost"), setBad("The phone ran out of graphics memory. That's useful to know: tell Claude.")));
    const t0 = performance.now();
    void start(cv).then((f) => {
      if (gone) return;
      log("ready", { ms: Math.round(performance.now() - t0) });
      setUp(true);
      let last = 0;
      const tick = (t: number) => {
        raf = requestAnimationFrame(tick);
        if (!document.hidden) f(Math.min(0.05, last ? (t - last) / 1000 : 0.016));
        last = t;
      };
      raf = requestAnimationFrame(tick);
    }, (e: unknown) => (log("error", { msg: String(e).slice(0, 300) }), setBad(String(e))));
    return () => ((gone = true), cancelAnimationFrame(raf));
  }, [start]);
  return (
    <>
      <canvas ref={ref} style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh" }} />
      {!up && !bad && wait}
      {bad && <p style={{ position: "fixed", inset: "40% 24px auto", color: "#fff", font: "600 16px system-ui", textAlign: "center" }}>{bad}</p>}
      <Bar />
    </>
  );
}

const LOOK = { skin: "#8d5a3c", hair: { style: "short", color: "#15110f" }, face: { style: "stubble", color: "#15110f" } };
const court = async (cv: HTMLCanvasElement) => {
  const [{ Court3D, arcadeReady }, { HoopSim }] = await Promise.all([import("@/components/rebuild/nba/gameday/court3d"), import("@/lib/rebuild/nba/play/sim"), loadAthletes("nba"), loadHero(1), loadHero(2)]);
  const names = ["Holloway", "Pruitt", "Lang", "Osei", "Tran", "Beck", "Dorsey", "Whit", "Amari", "Cole"];
  const man = (i: number) => ({ id: `ph${i}`, n: `M ${names[i]}`, j: String(4 + i * 3), p: "SG", ht: 75 + ((i * 3) % 9), wt: 188 + ((i * 37) % 85), a: new Proxy({}, { get: () => 75, has: () => true }), td: { us: 50, t3: 50, rim: 50, fd: 50 }, ...(i === 0 ? { look: LOOK } : {}) }) as never;
  const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morristown", name: "Morris" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "HAR", city: "Harbor", name: "Harbor" }] as [never, never];
  const make = () => new HoopSim({ seed: (Math.random() * 1e9) | 0, off: [0, 1, 2, 3, 4].map(man), def: [5, 6, 7, 8, 9].map(man), mode: "half", human: [false, false] });
  let sim = make();
  await arcadeReady();
  const c = new Court3D(cv, kits[0], kits[1]);
  const fit = () => c.resize(innerWidth, innerHeight);
  fit();
  addEventListener("resize", fit);
  let acc = 0;
  let age = 0;
  let on = 0;
  return (dt: number) => {
    acc += dt;
    age += dt;
    while (acc >= 1 / 60) (sim.step(), (acc -= 1 / 60));
    if (age > 240) ((age = 0), (sim = make()));
    // The man on the ball, kept while a pass or a shot is up, the way a thumb would have him.
    on = sim.handler()?.i ?? on;
    c.frame(sim, kits, dt, on);
  };
};
const field = async (cv: HTMLCanvasElement) => {
  const [{ Stage, stageReady }, { makeRng }, { autoDepth, lineupFrom }, { newSave, rosterOf }, { PASS_PLAYS, RUN_PLAYS }, { botStep, cpuCarry, PlaySim }, pack] = await Promise.all([import("@/components/rebuild/gameday/stage3d"), import("@/lib/games/rng"), import("@/lib/rebuild/depth"), import("@/lib/rebuild/season"), import("@/lib/rebuild/play/design"), import("@/lib/rebuild/play/sim"), fetch("/rebuild-data/nfl.v7.json").then((r) => r.json()), loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
  const save = (newSave as unknown as (...a: unknown[]) => Parameters<typeof rosterOf>[0])(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  await stageReady();
  const st = new Stage(cv);
  const fit = () => st.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  fit();
  addEventListener("resize", fit);
  const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as never;
  let n = 0;
  let run = false;
  const make = () => {
    run = n % 2 === 1;
    const list = run ? RUN_PLAYS : PASS_PLAYS;
    return new PlaySim({ off: L(6), def: L(20), play: list[n % list.length]!, look: "zone", los: 30, rng: makeRng(++n * 77) } as never) as unknown as { phase: string; result: unknown; events: string[]; ball: { held: string }; byId: Map<string, { x: number; y: number }>; qb: { x: number; y: number }; snap(): void; step(): void };
  };
  let sim = make();
  let [clock, acc, t, after] = [0, 0, 0, 0];
  let cut = true;
  return (dt: number) => {
    clock += dt;
    t += dt;
    if (sim.phase === "pre" && t > 1.6) sim.snap();
    acc += dt;
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      if (sim.phase === "pre") continue;
      if (!sim.result) (sim.phase === "run" && !run ? cpuCarry : botStep)(sim as never);
      sim.step();
    }
    st.events(sim as never, sim.events.splice(0));
    if (sim.result && (after += dt) > 2.4) ((sim = make()), (t = after = 0), (cut = true));
    const f = sim.phase === "run" ? (sim.byId.get(sim.ball.held) ?? sim.qb) : sim.qb;
    st.aim({ fx: f.x, fy: f.y, back: 10, height: 4, ahead: 3, flip: false, lift: 0, speed: 6, orbit: 0.18 } as never, dt, cut);
    cut = false;
    st.frame(sim as never, kit, { clock, shake: 0, toGo: 10, side: "o" } as never, dt);
  };
};

function Creator({ sport }: { sport: "nba" | "nfl" }) {
  const [M, setM] = useState<{ Ed: typeof import("@/components/career/look-editor").LookEditor; gear: never } | null>(null);
  const [look, setLook] = useState<never>(null as never);
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  useEffect(() => void Promise.all([import("@/components/career/look-editor"), import("@/lib/career/nba/world/gear"), import("@/lib/career/nfl/world/gear")]).then(([e, a, b]) => (setLook(e.randomLook() as never), setM({ Ed: e.LookEditor, gear: (sport === "nba" ? a.GEAR : b.FOOTBALL_GEAR) as never }))), [sport]);
  return (
    <>
      {M && look ? (
        <div className="bg-background text-foreground" style={{ display: "flex", flexDirection: "column", height: "100dvh", boxSizing: "border-box", padding: "calc(env(safe-area-inset-top) + 1.2rem) .9rem .4rem" }}>
          <M.Ed player={{ id: "me", last: "PLAYER", num: "7", body: { ht: sport === "nba" ? 78 : 74, wt: sport === "nba" ? 212 : 225, arm: 82, hand: "right" }, look, gear, sport } as never} colors={{ c: "#8a1538", c2: "#f4f4f2", word: "MORRIS" }} gear={M.gear} onLook={(l) => setLook(l as never)} onGear={setGear} />
        </div>
      ) : wait}
      <Bar />
    </>
  );
}
const Home = () => (
  <main style={{ minHeight: "100dvh", boxSizing: "border-box", display: "grid", alignContent: "center", gap: 14, padding: 24, font: "600 18px system-ui", color: "#fff" }}>
    <h1 style={{ fontSize: 28, margin: "0 0 6px" }}>The arcade look, on your phone</h1>
    {[["park", "Park: 3 on 3 (new, early)"], ["playnba", "Play basketball"], ["playnfl", "Play football"], ["creator", "Basketball creator"], ["court", "Watch basketball"], ["creatorfb", "Football creator"], ["field", "Watch football"], ["moves", "Every move, one by one"]].map(([k, name]) => (
      <a key={k} href={`/?go=${k}`} style={{ padding: "20px 18px", borderRadius: 20, background: "#171c27", color: "#fff", textDecoration: "none" }}>{name}</a>
    ))}
    <p style={{ font: "500 15px/1.45 system-ui", color: "#9aa3b2", margin: "6px 0 0" }}>Play is a real game against the computer, with the new controls. The ones you watch count how smoothly your phone runs them: around 60 a second is as smooth as it gets; below 30 looks choppy.</p>
  </main>
);
log("open", { ua: navigator.userAgent.slice(0, 160) });
// (Park has a page of its own, which draws itself into the same place.)
if (go === "park") void import("../../park/play.tsx").then((m) => m.show());
else createRoot(document.getElementById("root")!).render(go === "playnba" ? <Play sport="nba" /> : go === "playnfl" ? <Play sport="nfl" /> : go === "court" ? <Live start={court} /> : go === "field" ? <Live start={field} /> : go === "creator" ? <Creator sport="nba" /> : go === "creatorfb" ? <Creator sport="nfl" /> : go === "moves" ? <Moves back={() => (location.href = "/")} /> : <Home />);
