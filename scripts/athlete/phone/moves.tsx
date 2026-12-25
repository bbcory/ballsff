// The catalogue: every move by group, tap one to watch it on the arcade man. For Cory's phone page (`<Moves />`), or by itself at
// moves.html on the test bench. What the bar said comes from bar/*.json, which scripts/athlete/bar.ts writes.
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Athlete, Drive, infoOf, lengthOf, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { ARCADE as HOOPS } from "@/components/rebuild/athlete/arcade-moves-data";
import { footballRows } from "@/components/rebuild/athlete/football-set";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { packClip, packNames, want } from "@/components/rebuild/athlete/packs";
import { PACKS, type PackId } from "@/components/rebuild/athlete/packs/index";
import { padBuild, paintHelmet } from "@/components/rebuild/gameday/body3d";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";

type Sport = "nba" | "nfl";
interface Row {
  id: string;
  name: string;
  /** What the bar found wrong; empty = passed; undefined = not checked. */
  why?: string[];
}
interface Group {
  title: string;
  isNew: boolean;
  rows: Row[];
}
const said = Object.fromEntries(Object.entries(import.meta.glob("./bar/*.json", { eager: true, import: "default" })).map(([f, v]) => [f.slice(6, -5), v as Record<string, string[]>]));
const TITLE: Record<string, string> = {
  handle: "Dribbling on the spot", dribble: "Dribble moves", runs: "Running", jumpers: "Jump shots", layups: "Layups and floaters", dunks: "Dunks", passes: "Passes and catches", defense: "Defense and rebounds", offball: "Off the ball", cheer: "Celebrations", pregame: "Before the game",
  stances: "Stances", quarterback: "Quarterback", jukes: "Jukes and power moves", line: "Linemen", tackles: "Tackles and falls", kicks: "Kicks", routes: "Routes", catches: "Catches", coverage: "Coverage",
};
/** The core moves only have short names of their own: which group each belongs to, by how it starts. */
const CORE: Record<Sport, [RegExp, string][]> = {
  nba: [[/^d_/, "Dunks"], [/^l_/, "Layups"], [/^[jf]_/, "Jump shots"], [/^m_/, "Dribble moves"], [/^(p_|pass|c_|catch)/, "Passes and catches"], [/^([gxrs]_|h_|guard)/, "Defense and rebounds"], [/^e_/, "Celebrations"], [/^(i_|idle)/, "Standing"], [/./, "Running and dribbling"]],
  nfl: [[/^st[A-Z]/, "Stances"], [/^(pk|th|qb)/, "Quarterback"], [/^(bl|ru|rx|bx|pn)/, "Linemen"], [/^(juke|spin|truck|stiff|hurdle|dive|slide|st[a-z])/, "Runner"], [/^(ct|rl|cu|db|sw|lk|drop)/, "Routes, catches and coverage"], [/^(tk|sack|miss|up)/, "Tackles and falls"], [/^(cl|gs|id)/, "Celebrations and signals"], [/^kk/, "Kicks"], [/./, "Other"]],
};
const WORDS: Record<string, string> = { tk: "Tackle", th: "Throw", ct: "Catch", cl: "Cheer", gs: "Signal", id: "Standing", st: "Stance", pk: "Pocket", qb: "Quarterback", bl: "Block", ru: "Rush", rx: "Off the line", bx: "Blocker beaten", pn: "Pancake", rl: "Release", cu: "Cut", db: "Defender", sw: "Swat", kk: "Kick", up: "Getting up", rb: "Runner", wv: "Wave", dr: "Drop", go: "Running" };
const plain = (id: string) => id.replace(/^([a-z]{2})(?=[A-Z])/, (p) => (WORDS[p] ? `${WORDS[p]}: ` : p)).replace(/^[a-z]_/, "").replace(/([A-Z0-9]+)/g, " $1").replace(/ +/g, " ").trim().toLowerCase().replace(/^./, (c) => c.toUpperCase());

async function groupsOf(sport: Sport): Promise<Group[]> {
  await Promise.all([loadAthletes(sport), loadHero(1, sport === "nfl")]);
  const out: Group[] = [];
  for (const p of Object.keys(PACKS) as PackId[]) {
    if (!p.startsWith(sport) || !(await want(p))) continue;
    out.push({ title: TITLE[p.slice(4)] ?? p, isNew: true, rows: packNames(p).filter(([, n]) => n).map(([id, name]) => ({ id, name, ...(said[p]?.[id] ? { why: said[p]![id]! } : {}) })) });
  }
  const core = new Map<string, Row[]>(CORE[sport].map(([, t]) => [t, []]));
  const have = sport === "nba" ? Object.keys(HOOPS) : Object.keys(footballRows());
  for (const id of have) {
    // (The other men of a tackle come with the first.)
    if (/[bcd]$/.test(id) && have.includes(id.slice(0, -1))) continue;
    core.get(CORE[sport].find(([r]) => r.test(id))![1])!.push({ id, name: plain(id) });
  }
  for (const [title, rows] of core) if (rows.length) out.push({ title, isNew: false, rows });
  return out;
}

const MEN = ["Slight", "Ordinary", "Big"] as const;
/** One man (or the two or three in a tackle) doing one move, over and over. */
export class Show {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  private men: { ath: Athlete; id: string; gone: () => void }[] = [];
  private ball = new THREE.Mesh(new THREE.SphereGeometry(0.39 * 1.12, 20, 14), new THREE.MeshStandardMaterial({ color: "#e8702a", roughness: 0.7 }));
  private t = 0;
  private look = new THREE.Vector3(0, 3.2, 0);
  turn = 0.5;
  slow = false;
  constructor(private cv: HTMLCanvasElement, private sport: Sport, private id: string, size: number, private mirror: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    this.r.setClearColor(0x232a3a);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a5a48, 1.5));
    const key = new THREE.DirectionalLight(0xfff0dd, 2.6);
    key.position.set(4, 9, 7);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 2);
    rim.position.set(-5, 6, -7);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: sport === "nba" ? "#c98d4c" : "#2f8f3a", roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    const lines = new THREE.GridHelper(18, 9, 0xffffff, 0xffffff);
    (lines.material as THREE.Material).opacity = 0.22;
    (lines.material as THREE.Material).transparent = true;
    lines.position.y = 0.01;
    this.scene.add(key, rim, floor, lines, this.ball);
    for (const [i, x] of ["", "b", "c", "d"].entries()) {
      const at = id + x;
      if (i && !(sport === "nfl" && (at in footballRows() || packClip(at, "nfl")))) break;
      this.men.push(this.man(at, i, size));
    }
  }
  private man(id: string, i: number, size: number) {
    const H = 6.5;
    const nba = this.sport === "nba";
    const wt = nba ? [168, 215, 290][size]! : [190, 235, 335][i ? 1 : size]!;
    const ap = appearanceOf({ id: `cat${i}${size}`, ht: nba ? [73, 79, 84][size]! : 76, wt } as never);
    const build = nba ? ap.build : padBuild((wt - 190) / 130);
    const ath = new Athlete(H, build, nba ? "arcade" : null, nba);
    if (!nba) ath.pad(build);
    const c = i ? ["#f4f4f2", "#7a1230"] : nba ? ["#8a1538", "#f4f4f2"] : ["#1d3f8f", "#f2c230"];
    const football = nba ? {} : { football: { pants: "#e9e9ea", stripe: c[1], sock: c[0], glove: "#f4f4f2", helmet: paintHelmet(i ? "#7a1230" : "#f2c230", c[0]!, "BB", "#ffffff", "#101216").image as HTMLCanvasElement, cage: "#d8dade", ink: c[1], outline: c[0] } };
    const made = makeHero(ath, { ap, build, gear: {}, level: 1, seed: 7 + i, kit: { body: c[0]!, edge: c[1]!, ink: c[1]!, word: "BB", num: String(7 + i * 14), name: "", shoe: "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: 1 }, ...football } as never);
    this.scene.add(ath.root);
    ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: 0, seed: 0.3, ...(nba ? { hoops: true } : { arcade: "light" as const }) });
    ath.finish(new Drive(), 1 / 60, true);
    return { ath, id, gone: () => (this.scene.remove(ath.root), made.dispose()) };
  }
  /** How long the move takes (seconds). */
  secs() {
    return lengthOf(this.id as never, this.sport === "nba");
  }
  frame(real: number) {
    const dt = Math.min(0.05, real) * (this.slow ? 0.2 : 1);
    if (dt <= 0) return;
    const nba = this.sport === "nba";
    const c = nba ? infoOf(this.id as never) : (packClip(this.id, "nfl") ?? { n: footballRows()[this.id]![0], loop: !!footballRows()[this.id]![2] });
    const loop = !!(c as { loop?: boolean }).loop;
    const T = lengthOf(this.id as never, nba);
    // (Men who start on the same ground start at once: standing about, they would be in one spot.)
    const before = this.men.length > 1 ? 0 : 0.35;
    this.t += dt;
    const u = this.t - before;
    for (const m of this.men) {
      const { ath } = m;
      if (u >= 0 && u - dt <= 0) {
        if (!before) ath.stop();
        ath.play(m.id as never, T, { mirror: this.mirror, hold: true, ...(before ? {} : { in: 1e-4 }) });
      }
      if (loop && u >= 0) ath.seek((u / T) % 1);
      if (/^(bk|pf)_/.test(m.id)) ath.turning = u > 0;
      ath.root.updateMatrixWorld(true);
      ath.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: !before && u - dt <= 0, clock: this.t, seed: 0.3, ...(nba ? { hoops: true } : { arcade: "light" as const }) });
      const d = new Drive();
      d.look = 0;
      ath.finish(d, dt, !before && u - dt <= 0);
      if (nba) ath.flow(dt, false);
      else ath.steady(dt, 17, [false, false]);
      ath.root.updateMatrixWorld(true);
    }
    const lead = this.men[0]!.ath;
    if (!loop && u > T + 0.8) {
      this.t = 0;
      if (before) for (const m of this.men) m.ath.quit(0.25);
    }
    const p = new THREE.Vector3();
    this.ball.visible = u >= 0 && lead.inMove > 0.5 && !!lead.holding() && lead.ballIn(p);
    if (this.ball.visible) this.ball.position.copy(lead.root.localToWorld(p.multiplyScalar(6.5)));
    const hip = lead.bones[0]!.getWorldPosition(p);
    this.look.lerp(hip.setY(Math.max(2.4, hip.y * 0.9)), 1 - Math.exp(-5 * dt));
    const [w, h] = [this.cv.clientWidth, this.cv.clientHeight];
    if (this.cv.width !== Math.round(w * this.r.getPixelRatio())) this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    const far = (this.men.length > 1 ? 24 : 20) / Math.min(1, w / h / 0.8);
    this.cam.position.set(this.look.x + Math.sin(this.turn) * far, this.look.y + far * 0.16, this.look.z + Math.cos(this.turn) * far);
    this.cam.lookAt(this.look);
    this.r.render(this.scene, this.cam);
  }
  /** For looking into it from outside. */
  get now() {
    const a = this.men[0]!.ath;
    return { t: this.t, in: a.inMove, held: a.holding(), ball: this.ball.visible, at: this.ball.position.toArray() };
  }
  end() {
    for (const m of this.men) m.gone();
    this.r.dispose();
  }
}

const btn = (on: boolean): React.CSSProperties => ({ minHeight: 44, padding: "0 16px", borderRadius: 99, border: "1px solid #3a4458", background: on ? "#f4f6fa" : "#1c2230", color: on ? "#10131a" : "#e8ecf4", font: "600 15px system-ui" });
function Watch({ sport, row, back, next }: { sport: Sport; row: Row; back: () => void; next: (d: 1 | -1) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const show = useRef<Show | null>(null);
  const [slow, setSlow] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [size, setSize] = useState(1);
  const which = `${size}${mirror}`;
  const [bad, setBad] = useState("");
  useEffect(() => {
    let raf = 0;
    let last = 0;
    // (A canvas can only be drawn on by one thing in its life: each move gets a new one.)
    const cv = ref.current!;
    try {
      show.current = new Show(cv, sport, row.id, size, mirror);
      show.current.slow = slow;
      (globalThis as { show?: Show }).show = show.current;
    } catch (e) {
      setBad(String(e));
      return;
    }
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (last) show.current?.frame((t - last) / 1000);
      last = t;
    };
    raf = requestAnimationFrame(tick);
    return () => (cancelAnimationFrame(raf), show.current?.end(), (show.current = null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [which]);
  useEffect(() => void (show.current && (show.current.slow = slow)), [slow]);
  return (
    <div style={{ position: "fixed", inset: 0, background: "#232a3a", color: "#e8ecf4", font: "500 15px/1.4 system-ui", touchAction: "none" }}>
      <canvas
        key={which}
        ref={ref}
        style={{ width: "100%", height: "100%", display: "block" }}
        onPointerMove={(e) => e.buttons && show.current && (show.current.turn -= e.movementX * 0.012)}
      />
      <div style={{ position: "absolute", top: "calc(env(safe-area-inset-top) + 10px)", left: 12, right: 12, display: "flex", gap: 10, alignItems: "center" }}>
        <button style={btn(false)} onClick={back}>Back</button>
        <b style={{ flex: 1, fontSize: 18 }}>{row.name}</b>
        <button aria-label="Move before" style={btn(false)} onClick={() => next(-1)}>‹</button>
        <button aria-label="Next move" style={btn(false)} onClick={() => next(1)}>›</button>
      </div>
      <div style={{ position: "absolute", bottom: "calc(env(safe-area-inset-bottom) + 12px)", left: 12, right: 12, display: "grid", gap: 10 }}>
        <div style={{ padding: "10px 14px", borderRadius: 14, background: "rgba(16,19,26,.82)" }}>
          {bad || (!row.why ? "Already in the game. Drag to turn him." : row.why.length ? `Not good enough yet: ${row.why.join("; ")}` : "Passes every check. Drag to turn him.")}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button aria-pressed={slow} style={btn(slow)} onClick={() => setSlow(!slow)}>Slow</button>
          <button aria-pressed={mirror} style={btn(mirror)} onClick={() => setMirror(!mirror)}>Other side</button>
          {MEN.map((m, i) => <button key={m} aria-pressed={size === i} style={btn(size === i)} onClick={() => setSize(i)}>{m}</button>)}
        </div>
      </div>
    </div>
  );
}
/** (Watch is made again whenever what it shows changes, so its canvas is always new.) */
export function Moves({ back }: { back?: () => void }) {
  const [sport, setSport] = useState<Sport>("nba");
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [bad, setBad] = useState("");
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    setGroups(null);
    groupsOf(sport).then((g) => gone || setGroups(g), (e: unknown) => gone || setBad(String(e)));
    return () => void (gone = true);
  }, [sport]);
  const all = useMemo(() => groups?.flatMap((g) => g.rows) ?? [], [groups]);
  const i = all.findIndex((r) => r.id === at);
  if (at && i >= 0) return <Watch key={sport + at} sport={sport} row={all[i]!} back={() => setAt(null)} next={(d) => setAt(all[(i + d + all.length) % all.length]!.id)} />;
  const fresh = groups?.filter((g) => g.isNew).reduce((n, g) => n + g.rows.length, 0) ?? 0;
  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "calc(env(safe-area-inset-top) + 16px) 16px 48px", color: "#e8ecf4", font: "500 16px/1.4 system-ui" }}>
      {back && <button style={btn(false)} onClick={back}>Back</button>}
      <h1 style={{ font: "800 28px/1.2 system-ui", margin: "14px 0 6px" }}>Every move</h1>
      <p style={{ margin: "0 0 14px", color: "#a9b3c6" }}>{groups ? `${fresh} new, ${all.length - fresh} from before. Tap one to watch it.` : bad || "Loading..."}</p>
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        {(["nba", "nfl"] as const).map((s) => <button key={s} aria-pressed={sport === s} style={btn(sport === s)} onClick={() => setSport(s)}>{s === "nba" ? "Basketball" : "Football"}</button>)}
      </div>
      {groups?.map((g) => (
        <details key={g.title + g.isNew} open={g.isNew} style={{ borderTop: "1px solid #2a3244", padding: "6px 0" }}>
          <summary style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontWeight: 700 }}>
            {g.title} <span style={{ color: "#a9b3c6", fontWeight: 500 }}>{g.rows.length}{g.isNew ? " new" : ""}</span>
          </summary>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, padding: "4px 0 12px" }}>
            {g.rows.map((r) => (
              <button key={r.id} onClick={() => setAt(r.id)} style={{ minHeight: 52, padding: "8px 12px", borderRadius: 12, border: "1px solid #2f394d", background: "#1a202d", color: "inherit", font: "600 15px/1.25 system-ui", textAlign: "left" }}>
                {r.name}
                {r.why && r.why.length > 0 && <span style={{ display: "block", color: "#ffb454", font: "500 13px system-ui" }}>Needs work</span>}
              </button>
            ))}
          </div>
        </details>
      ))}
    </main>
  );
}
