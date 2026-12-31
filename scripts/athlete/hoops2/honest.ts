// (&real=1: a career game with everything the career screen switches on: non-stop, men on the floor, stunts, shifts. Without it, as this page always counted.)
// Does the picture say what happened? Real career games (or ordinary ones, &mode=game) played by a person's thumb under the arcade rules, and at every
// event of the game what is on the screen just then, and just before and after. Each way the two can disagree is counted, for a whole game (48 minutes), with
// where to find the first few: seed:step. honest.html?seeds=1,2&min=8 (minutes of play each) &look=<name>;<name> films the first of those, and &film=block;pass the first of those
// events whether anything is wrong with them or not (&to=h1).
// The answer is in window.honest and on the page. With another copy's rules: PLAY=<it> and play.lib.config.ts, &flow=1.
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { beatenMan } from "@/components/rebuild/nba/gameday/acts2";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { FEEL } from "@/lib/career/nba/engine/attrs";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const POS = ["PG", "SG", "SF", "PF", "C"], data = await (await fetch("/rebuild-data/nba.v1.json")).json();
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const kit = (t: number) => ({ c: data.teams[t].c, c2: data.teams[t].c2, ab: data.teams[t].ab, city: "Home", name: data.teams[t].ab });
const me = (at: number) => { const pos = POS[at]!, t = (TABLES as Any)[pos], b = t.starters[1].build; return { id: "me-test", first: "Test", last: "Player", num: "7", town: "Here", origin: "smalltown", sport: "nba", pos, age: 25, body: b.body, ceil: { ...b.ceil, [FEEL]: 99 }, now: { ...t.start(b, 25) }, look: { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: { arms: 1.1, waist: 9 }, tattoos: {} }, gear: { home: {} }, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 } as Any; };

const cv = document.createElement("canvas"); document.body.append(cv);
const found: Record<string, { n: number; at: string[] }> = {}, of: Record<string, number> = {}, cuts: Record<string, number> = {};
let steps = 0; const GAP3 = num("gap", 3); // (&gap=1: a picture every step)
const RIM = 10, V = () => new THREE.Vector3();
const film = (q.get("film") ?? "").split(";").filter(Boolean), look = (q.get("look") ?? "").split(";").filter(Boolean), rows: { t: string; pics: HTMLCanvasElement[] }[] = [], eye = new THREE.PerspectiveCamera(42, 1, 0.5, 400);

/** Everything one stretch of play is watched with: `frame` after each step. */
function watch(court: Any, sim: Any, kits: Any, tag: string) {
  type Snap = { n: number; ball: THREE.Vector3; state: string; holder: number; palms: THREE.Vector3[][]; on: string[]; thru: number[]; root: THREE.Vector3[]; chest: THREE.Vector3[]; hips: THREE.Vector3[]; stun: number[]; yaw: number[]; pic?: HTMLCanvasElement };
  let glass = -99; // (A lob off the glass turns there, as it should.)
  const mine_: number[] = [], flight: THREE.Vector3[] = []; const past: Snap[] = [], KEEP = 90, began: { id: string; n: number }[] = []; let seen = sim.events.length, quiet = 0;
  const later: { n: number; f: () => void }[] = [];
  const note = (k: string, n: number, i: number, more = "") => {
    const x = (found[k] ??= { n: 0, at: [] }); x.n++; if (x.at.length < 20) x.at.push(`${tag}:${n} ${more}`);
    if (look.includes(k) && rows.filter((r) => r.t.startsWith(k)).length < num("g", 2)) {
      const pics = past.filter((s) => s.pic && s.n >= n - num("before", 14) && s.n <= n + num("after", 22)).map((s) => s.pic!); void i; rows.push({ t: `${k}  ${tag}:${n}  ${more}`, pics });
    }
  };
  const count = (k: string) => {
    of[k] = (of[k] ?? 0) + 1;
    if (film.includes(k) && rows.filter((x) => x.t.startsWith(`${k} `)).length < num("g", 2)) { const N = sim.n; later.push({ n: N + num("after", 22), f: () => void rows.push({ t: `${k}  ${tag}:${N}`, pics: past.filter((x) => x.pic && x.n >= N - num("before", 14)).map((x) => x.pic!) }) }); }
  };
  /** The nearest a palm of his came to the ball between two steps, and when. */
  const near = (i: number, a: number, b: number) => { let d = 99, at = 0; for (const s of past) if (s.n >= a && s.n <= b) for (const p of s.palms[i]!) { const x = p.distanceTo(s.ball); if (x < d) [d, at] = [x, s.n]; } return { d, at }; };
  const snap = (n: number) => past.find((s) => s.n === n);
  const playing = (i: number, a: number, b: number, re: RegExp) => past.some((s) => s.n >= a && s.n <= b && re.test(s.on[i]!));
  const wait = (n: number, f: () => void) => later.push({ n, f });
  const shotLike = { dunk: /^d_|^h_rim/, layup: /^l_/, jumper: /^j_|^jump|^shot|^f_|^set/, ft: /^f_|^ft|^j_|^jump|^shot|^set/ } as Record<string, RegExp>;
  return () => {
    const fresh = sim.events.slice(seen); seen = sim.events.length;
    court.events(sim, fresh);
    // (&at=1/0:10368 films that very moment, whatever the list says of it; &cam=6,5,-9 = where from: along the court, up, across it, from the ball.)
    const draw = look.length + film.length > 0 || !!q.get("at");
    if (q.get("at") === `${tag}:${sim.n}`) { const N = sim.n; later.push({ n: N + num("after", 22), f: () => void rows.push({ t: `${tag}:${N}`, pics: past.filter((x) => x.pic && x.n >= N - num("before", 14)).map((x) => x.pic!) }) }); }
    court.frame(sim, kits, 1 / 60, -1, draw && steps % GAP3 === 0);
    steps++;
    const n = sim.n, B = court.ball.position.clone(), rigs = court.rigs;
    if (sim.phase === "dead" || court.snap || fresh.some((e: Any) => /^(foul|ft|period|sub|clock|final|trip)$/.test(e.k))) quiet = 12; else quiet = Math.max(0, quiet - 1);
    const s: Snap = { n, ball: B, state: sim.ball.state, holder: sim.ball.state === "held" && !court.away ? sim.ball.holder : -1, palms: rigs.map((r: Any) => [r.ath.palm(0, V()), r.ath.palm(1, V())]), on: rigs.map((r: Any) => r.ath.playing ?? ""), thru: rigs.map((r: Any) => r.ath.through), root: rigs.map((r: Any) => r.root.position.clone()),
      chest: rigs.map((r: Any) => r.ath.bones[BI.head].getWorldPosition(V())), hips: rigs.map((r: Any) => r.ath.bones[BI.hips].getWorldPosition(V())), stun: sim.ents.map((e: Any) => e.stun), yaw: rigs.map((r: Any) => r.yaw) };
    const was = past.at(-1);
    if (draw && steps % GAP3 === 0) {
      // (On the ball; or on the man who has just been put on the floor, with &film=down.)
      const fell = film.includes("down") ? sim.events.findLast((e: Any) => e.k === "down" && n - e.n < 110) : null, F = fell ? s.root[fell.e]! : B, up = F.z > 0 ? -1 : 1; const cam = q.get("cam")?.split(",").map(Number); if (cam) eye.position.set(F.x + cam[0]!, cam[1]!, F.z + cam[2]! * up); else eye.position.set(F.x + (fell ? 10 : 13), fell ? 6 : 8, F.z + (fell ? 6 : 9) * up); eye.lookAt(F.x, fell ? 2.4 : Math.min(8, Math.max(4, B.y)), F.z); eye.updateMatrixWorld(); court.renderer.render(court.scene, eye);
      const c = Object.assign(document.createElement("canvas"), { width: 190, height: 190 }), g = c.getContext("2d")!, H = cv.height; g.drawImage(cv, (cv.width - H) / 2, 0, H, H, 0, 0, 190, 190); g.fillStyle = "#fff"; g.font = "11px sans-serif"; g.fillText(`${n} ${sim.ball.state} ${s.holder >= 0 ? s.on[s.holder] : ""}`, 3, 11); s.pic = c;
    }
    past.push(s); if (past.length > KEEP) past.shift();
    // (&ball=4/0:3255 : the ball as drawn, from 12 before to 18 after, and how far it is from the middle of the nearer hoop. -> window.balls)
    for (const w of (q.get("ball") ?? "").split(";")) { const [t, at] = w.split(":"); if (t !== tag || s.n < +at! - 12 || s.n > +at! + 18) continue; const r = court.ctx.rim, z = Math.abs(s.ball.z - r.z) < 40 ? r.z : 94 - r.z; ((window as Any).balls ??= []).push(`${s.n - +at!} ${s.state} y ${s.ball.y.toFixed(2)} off ${Math.hypot(s.ball.x - r.x, s.ball.z - z).toFixed(2)}`); }
    // (&reach=2/0:14060:5 : what one man's hands are doing in the 24 steps before. -> window.reach)
    for (const w of (q.get("reach") ?? "").split(";")) { const [t, at, who] = w.split(":"); if (t !== tag || s.n < +at! - 24 || s.n > +at! + 6 || s.n % 2) continue; for (const i of who ? [+who] : s.holder >= 0 ? [s.holder] : [...Array(10).keys()].filter((k) => Math.hypot(s.root[k]!.x - s.ball.x, s.root[k]!.z - s.ball.z) < 4)) { const r = rigs[i] as Any, v = r.root.worldToLocal(s.ball.clone()); ((window as Any).reach ??= []).push(`${w} ${s.n - +at!} man ${i}: ${s.state} on ${s.on[i] || "-"} go ${r.goK.map((x: number) => x.toFixed(2))} seen ${r.seen.distanceTo(s.ball).toFixed(1)} up ${v.y.toFixed(1)} flat ${Math.hypot(v.x, v.z).toFixed(1)} z ${sim.ents[i].z.toFixed(1)} jump ${sim.ents[i].jump} stun ${sim.ents[i].stun} palms ${s.palms[i]!.map((p) => p.distanceTo(s.ball).toFixed(1))} H ${r.H.toFixed(1)}`); } }
    // (&trace=1/0:4731;1/0:5511 : the ball and the hands of whoever has it, step by step, from 16 before to 8 after. -> window.trace)
    for (const w of (q.get("trace") ?? "").split(";")) { const [t, at] = w.split(":"); if (t !== tag || s.holder < 0 || s.n < +at! - 16 || s.n > +at! + 8) continue; const r = rigs[s.holder] as Any, P = s.palms[s.holder]!; ((window as Any).trace ??= []).push(`${w} ${s.n - +at!}: ${s.on[s.holder] || "-"} ${s.thru[s.holder]!.toFixed(2)} hold ${(r.ath.holding() ?? []).map((x: number) => x.toFixed(2))} R ${P[0]!.distanceTo(s.ball).toFixed(2)} L ${P[1]!.distanceTo(s.ball).toFixed(2)} k ${r.ballK.toFixed(2)} gap ${r.ballGap.length().toFixed(2)} w ${r.ballW.map((x: number) => x.toFixed(2))} y ${s.ball.y.toFixed(1)}`); }

    // ── a pass flies, it doesn't swerve: how far it ends up from where it was going a fifth of a second before (football's count, passes.ts), and how
    //    far it bows out sideways inside any fifth of a second on its way ──
    if (s.state === "pass") { if (was?.state !== "pass" || sim.ball.pt <= 1) flight.length = 0; if (sim.ball.lob && sim.arc?.stunt?.glass) glass = n; if (sim.ball.pt > Math.max(2, sim.ball.lob ? 0 : (court.fly?.hold ?? 0) + 1)) flight.push(B); }
    else if (flight.length) {
      const f = flight.splice(0), k = 12, i = f.length - 1 - k; let bow = 0, at = 0;
      if (quiet === 0 && n - glass > 4) {
        // (One off the floor turns there, as it should. From there to the hands it is looked at like any other; that is short, so from as far back as
        //  there is, and with as much less allowed.)
        const low = f.reduce((m, p, j) => (p.y < f[m]!.y ? j : m), 0);
        if (f[low]!.y < 0.7) { const g = f.slice(low + 1), K = Math.min(12, g.length - 3), I = g.length - 1 - K; if (K >= 4) { const [a, b, c] = [g[I - 2]!, g[I - 1]!, g[I]!], go = c.clone().addScaledVector(c.clone().sub(b), K).addScaledVector(c.clone().addScaledVector(b, -2).add(a), (K * (K + 1)) / 2), d = g.at(-1)!.distanceTo(go); count("off the floor"); if (d > (3 * K) / 12) note("a pass turns at the end", n, s.holder, `${d.toFixed(1)} ft of ${K} steps, off the floor`); } }
        else if (i >= 2) { const [a, b, c] = [f[i - 2]!, f[i - 1]!, f[i]!], go = c.clone().addScaledVector(c.clone().sub(b), k).addScaledVector(c.clone().addScaledVector(b, -2).add(a), (k * (k + 1)) / 2), d = f.at(-1)!.distanceTo(go); count("flown"); if (d > 3) note("a pass turns at the end", n, s.holder, `${d.toFixed(1)} ft of ${f.length} steps`); }
        for (let j = k; j < f.length; j++) { const [a, m, c] = [f[j - k]!, f[j - k / 2]!, f[j]!], [x, z] = [c.x - a.x, c.z - a.z], l = Math.hypot(x, z); const d = l > 2 ? Math.abs((m.x - a.x) * z - (m.z - a.z) * x) / l : 0; if (d > bow) [bow, at] = [d, j]; }
        if (bow > 0.6) note("a pass swerves", n, s.holder, `${bow.toFixed(2)} ft at step ${at} of ${f.length}`);
      }
    }

    // ── the ball by itself: it never moves more than it can in a sixtieth of a second ──
    if (was && quiet === 0 && was.n === n - 1) {
      const d = B.distanceTo(was.ball);
      if (d > 1.3) note("ball hops", n, s.holder, `${d.toFixed(1)} ft ${was.state}>${s.state} ${s.holder >= 0 ? s.on[s.holder] : was.holder >= 0 ? was.on[was.holder] : ""}`);
      // The ring: its middle line closer to the ball's middle than the ball is thick, by a good part.
      const r = court.ctx.rim, flat = Math.hypot(B.x - r.x, B.z - r.z), ring = Math.hypot(flat - 0.75, B.y - RIM); if (s.holder < 0 && ring < 0.16) note("ball through the rim", n, -1, `${ring.toFixed(2)} ${s.state} ${sim.ball.fl ? `${sim.ball.fl.kind} ${sim.ball.fl.make ? "goes in" : "misses"} ${sim.ball.fl.t}/${sim.ball.fl.T}` : ""}`);
      if (s.state === "shot" || s.state === "pass" || s.state === "loose") for (let i = 0; i < 10; i++) {
        const a = s.hips[i]!, c = s.chest[i]!, ab = c.clone().sub(a), t = Math.max(0, Math.min(1, B.clone().sub(a).dot(ab) / (ab.lengthSq() || 1))), dd = B.distanceTo(a.clone().addScaledVector(ab, t));
        const w = was.hips[i]!.clone().lerp(was.chest[i]!, t).distanceTo(was.ball); if (dd < 0.45 && w >= 0.45) note("ball through a body", n, i, `${s.state}${s.state === "pass" ? ` ${sim.ball.pt}/${sim.ball.pT}${(court as Any).lowPass ? " waited" : ""}` : ""} ${dd.toFixed(2)} ${sim.ball.pick === i ? "the man who picks it off" : sim.ball.to === i ? "the man it is for" : sim.ents[sim.ball.to]?.from === i ? "the man who threw it" : "somebody else"} ${(sim.ball.pt / (sim.ball.pT || 1)).toFixed(2)}`);
      }
      // Into a man's hands from too far away.
      if (s.holder >= 0 && was.holder !== s.holder && sim.phase === "live") {
        const from = Math.min(...was.palms[s.holder]!.map((p) => p.distanceTo(was.ball))); count("taken"); mine_[s.holder] = n; if (was.state === "loose") {
          // (window.loose: every loose ball somebody gets. How far his feet and his palms were from it the step before, how high it was and he could reach, and who else was in it.)
          const b = sim.ball, E = sim.ents[s.holder], up = was.ball.y, P0 = was.root[s.holder]!, flat = Math.hypot(P0.x - was.ball.x, P0.z - was.ball.z), reach = (E.pl.ht / 12) * 1.3 + E.z, near = sim.ents.map((o: Any) => ({ i: o.i, d: Math.hypot(was.root[o.i]!.x - was.ball.x, was.root[o.i]!.z - was.ball.z) })).filter((o: Any) => o.d < 3.6).length;
          ((window as Any).loose ??= []).push({ at: `${tag}:${n}`, from: +from.toFixed(1), flat: +flat.toFixed(1), up: +up.toFixed(1), reach: +reach.toFixed(1), z: +E.z.toFixed(1), jump: E.jump, near, other: (() => { const l = was.palms.map((ps, o) => ({ o, d: Math.min(...ps.map((q) => q.distanceTo(was.ball))) })).filter((x) => x.o !== s.holder).sort((x, y) => x.d - y.d)[0]!; return `${l.d.toFixed(1)} ${sim.ents[l.o].side === E.side ? "mate" : "other side"}`; })(), on: was.on[s.holder] || "-", ago: [6, 12, 18].map((k) => { const w = snap(n - k); return w ? `${w.state[0]} ${w.ball.y.toFixed(0)}` : ""; }).join(" "), dead: b.dead });
        }
        if (from > 1.5) note("his before it is in his hands", n, s.holder, `${from.toFixed(1)} ft, ${was.state}, ${s.on[s.holder]}`);
      }
      // Held, and not in a hand. (Dribbling, it is on its way down or up. So it is as he picks it up into a dunk, and as a catch ends in a dribble.)
      if (s.holder >= 0 && was.holder === s.holder && /^(j_|l_|d_|c_|r_|t_|p_|pass|catch)/.test(s.on[s.holder]!)) { const g = Math.min(...s.palms[s.holder]!.map((p) => p.distanceTo(B))), g0 = Math.min(...was.palms[s.holder]!.map((p) => p.distanceTo(was.ball))); if (rigs[s.holder].ath.holding() && s.thru[s.holder]! > 0.1 && s.thru[s.holder]! < 0.9 && g > 1.1 && g0 <= 1.1 && n > (mine_[s.holder] ?? 0) + 14) note("held, but in no hand", n, s.holder, `${g.toFixed(1)} ft ${s.on[s.holder]}`); }
    }

    // ── a hand thrown further in one step than a man can (a fifth of his height, against his own hips: Checking moves' count) ──
    if (was && quiet === 0 && was.n === n - 1) for (let i = 0; i < 10; i++) {
      const m = Math.max(...[0, 1].map((k) => s.palms[i]![k]!.clone().sub(s.hips[i]!).distanceTo(was.palms[i]![k]!.clone().sub(was.hips[i]!)))) / rigs[i].H;
      if (m > 0.2 && m < 1.5) note("a hand jerks", n, i, `${m.toFixed(2)} ${was.on[i] || "nothing"}>${s.on[i] || "nothing"}${s.holder === i ? " with the ball" : ""}`);
    }

    // ── one move cut off by another ──
    for (let i = 0; i < 10; i++) {
      const a = was?.on[i] ?? "", b = s.on[i]!; if (a === b) continue;
      if (b) began[i] = { id: b, n };
      if (!a || !was || quiet) continue;
      // (Wind-ups, waiting stances and reactions are there to be cut off. A move with a result in it is not, unless it was only shown.)
      if (/^(j_|l_|d_|k_|g_|r_|s_|x_|v_|p_|pass|c_|catch|m_)/.test(a) && was.thru[i]! < 0.55 && was.thru[i]! > 0.04 && !(/^(c_|catch|r_)/.test(a) && /^(j_|l_|d_|m_|p_|pass|t_)/.test(b))) { const key = `${a[0] === "p" ? "p_" : a.slice(0, 2)} by ${b ? (b[0] === "p" ? "p_" : b.slice(0, 2)) : "nothing"}`; cuts[key] = (cuts[key] ?? 0) + 1; if (/^(j_|l_|d_|k_|x_)/.test(a) && !/^t_pump/.test(b) && !(a[0] === "k" && /^[gk]_/.test(b)) && !(b === "v_strip" && sim.events.some((e: Any) => e.k === "block" && e.e === i && n - e.n < 14))) note("cut off halfway", n, i, `${a} at ${was.thru[i]!.toFixed(2)} by ${b || "nothing"}`); }
    }

    // ── what each thing that happened looks like ──
    for (const e of fresh as Any[]) {
      const N = e.n;
      if (e.k === "release") {
        count(e.kind); const i = e.e;
        if (!playing(i, N - 3, N, shotLike[e.kind] ?? /./)) note(`${e.kind} drawn as something else`, N, i, s.on[i] || "nothing");
        const g = near(i, N - 2, N); if (g.d > 1.0) note("shot leaves from no hand", N, i, `${g.d.toFixed(1)} ft ${s.on[i]}`);
      }
      if (e.k === "make" || e.k === "miss") {
        count(e.k); const shotAt = N;
        wait(N + 16, () => {
          // Down through the ring, as drawn: its middle inside it as it passes the height of it.
          const r = court.ctx.rim; let through = false; const l = past.filter((x) => x.n >= shotAt - 14 && x.n <= shotAt + 15);
          l.forEach((x, k) => { const p = l[k - 1]; if (p && p.ball.y >= RIM && x.ball.y < RIM && [r.z, 94 - r.z].some((z) => Math.hypot(x.ball.x - r.x, x.ball.z - z) < 0.55)) through = true; });
          if (e.k === "make" && !through && e.kind !== "ft") note("goes in, not drawn through the hoop", shotAt, e.e, `${e.kind}`);
          if (e.k === "miss" && through) note("a miss drawn through the hoop", shotAt, e.e, `${e.kind}`);
        });
        if (e.k === "miss" && e.kind === "dunk" && playing(e.e, N, N, /^h_rim/)) note("missed dunk, and hangs on it", N, e.e);
      }
      if (e.k === "block") {
        count("block"); const by = e.by;
        wait(N + 10, () => {
          // (The event comes when the ball is knocked away or as it leaves his hand: either is the moment.)
          const g = near(by, N - 6, N + 8); if (g.d > 1.0) note("block, and no hand near it", N, by, `${g.d.toFixed(1)} ft, ${snap(N)?.on[by] || "nothing"}`);
          if (!playing(by, N - 12, N + 6, /^[gk]_/)) note("block, and he isn't drawn blocking", N, by, snap(N)?.on[by] || "nothing");
          const w = began[by]; if (w && /^(g_(block|spike|pin|swat|smash|sweep)|k_)/.test(w.id) && w.n > N + 3) note("the swat comes after the ball has gone", N, by, `${w.n - N} steps, ${w.id}`);
        });
      }
      if (e.k === "steal") {
        count(`steal, ${e.how}`); wait(N + 10, () => { const g = near(e.by, N - 6, N + 8); if (g.d > 1.0) note(`steal (${e.how}), and no hand near it`, N, e.by, `${g.d.toFixed(1)} ft`); if (!playing(e.by, N - 14, N + 8, e.how === "strip" ? /^s_/ : /^(c_|catch|s_|x_lane|r_)/)) note(`steal (${e.how}), and he isn't drawn taking it`, N, e.by, snap(N)?.on[e.by] || "nothing"); });
      }
      if (e.k === "tip") { count("tip"); wait(N + 12, () => { const g = near(e.by, N - 6, N + 8); if (g.d > 1.2) note("tipped, and no hand near it", N, e.by, `${g.d.toFixed(1)} ft`); }); }
      // (Told as the shot comes down: the nearest they were while it went up is when it happened.)
      if (e.k === "foul") { count("foul"); const d = Math.min(...past.filter((x) => x.n >= N - 50 && x.n < N).map((x) => x.root[e.by]!.distanceTo(x.root[e.on]!))); if (d > 3.6) note("foul, and they are apart", N, e.by, `${d.toFixed(1)} ft`); }
      if (e.k === "reb") { count("rebound"); if (!playing(e.e, N - 12, N + 6, /^(r_|c_|catch|n_)/)) wait(N + 7, () => { if (!playing(e.e, N - 12, N + 6, /^(r_|c_|catch|n_|k_pin)/)) note("rebound, and he isn't drawn taking it", N, e.e, snap(N)?.on[e.e] || "nothing"); }); }
      if (e.k === "pass") {
        count("pass"); const i = e.e;
        wait(N + 12, () => {
          const a = snap(N) ?? past[0]!, g = near(i, N - 2, N + 6); if (g.d > 1.1) note("pass leaves from no hand", N, i, `${g.d.toFixed(1)} ft ${a.on[i]}`);
          const b = snap(N + 7); if (!b) return; const go = b.ball.clone().sub(a.ball); go.y = 0; const y = a.yaw[i]!; if (go.length() < 1) return; go.normalize();
          const ang = (Math.acos(Math.max(-1, Math.min(1, go.x * Math.sin(y) + go.z * Math.cos(y)))) * 180) / Math.PI; const id = snap(N + 3)?.on[i] ?? "";
          if (ang > 115 && !/^p_(back|behind|nolook|drop|wrap)|^t_passback/.test(id)) note("passed behind him, drawn ahead", N, i, `${ang.toFixed(0)} deg ${id || "nothing"}`);
          if (!/^(p_|pass)/.test(id)) note("pass, and he isn't drawn passing", N, i, id || "nothing");
        });
      }
      if (e.k === "move") {
        const h = sim.ents[e.e], d = h ? sim.ents[beatenMan(h, e.beat, sim.ents)] : null; if (!d) continue; const beat = e.timed && e.beat >= 12, di = d.i;
        if (beat) count("beaten");
        // (Said as he makes it. A man with a thumb on him has half a second more to answer it, and may not be beaten at all: what came of it is his stun.)
        const thumb = !!sim.human[1] && sim.ctrl[1] === di, late = thumb ? 44 : 14;
        wait(N + late, () => {
          const l = past.filter((x) => x.n >= N && x.n <= N + late), was_ = Math.max(...l.map((x) => x.stun[di]!)), him = !thumb || was_ >= 12;
          const fell = playing(di, N - 2, N + late, /^(x_(slip|plant|trip|spill)|bk_|pf_)/), shown = playing(di, N - 2, N + late, /^(x|bk|pf)_/);
          if (him && e.timed && e.beat >= 24 && !shown) note("BROKE HIS ANKLES, and it doesn't show", N, di, `${snap(N + 6)?.on[di] || "nothing"} beat ${e.beat} stun ${was_}`);
          else if (him && beat && !shown) note("BEAT HIM, and it doesn't show", N, di, `${snap(N + 6)?.on[di] || "nothing"} beat ${e.beat}`);
          if (!e.timed && fell && !thumb) note("falls down for a move that did nothing", N, di);
        });
      }
      // (Put on the floor by the rules' own word, for so many steps: he is down there well inside it, and up when it is over.)
      if (e.k === "down") { if (e.T > 60 || !film.includes("down")) count("down"); const D = e.e, T = e.T; wait(N + Math.min(T, 60) - 4, () => { const l = past.filter((x) => x.n > N + 12 && x.n < N + T - 26); if (T > 60 && l.length && !l.some((x) => x.hips[D]!.y < 2)) note("knocked down, and he is on his feet", N, D, `${e.how} ${T} ${snap(N + 20)?.on[D] || "nothing"}`); }); }
      if (e.k === "wall") { count("wall"); wait(N + 10, () => { const a = snap(N + 8)?.root; if (a && a[e.by]!.distanceTo(a[e.e]!) > 4.2) note("walled off by a man who isn't there", N, e.by, `${a[e.by]!.distanceTo(a[e.e]!).toFixed(1)} ft`); }); }
    }

    // ── a man on the floor who can already run ──
    for (let i = 0; i < 10; i++) if (/^x_(slip|plant|trip|spill)/.test(s.on[i]!) && was && !quiet) {
      const v = s.root[i]!.distanceTo(was.root[i]!) * 60, low = s.hips[i]!.y; if (sim.ents[i].stun <= 0 && v > 7 && low < 2.3 && !(was.stun[i]! <= 0 && (past.at(-3)?.stun[i] ?? 0) <= 0 && (past.at(-3)?.on[i] ?? "") === s.on[i] && (sim.ents[i] as Any).__slid === began[i]?.n)) { (sim.ents[i] as Any).__slid = began[i]?.n; note("slides about while he is down", n, i, `${s.on[i]} ${v.toFixed(0)} ft/s`); }
    }
    // ── a hand on a ball that isn't his, and nothing comes of it ──
    if (!quiet && sim.phase === "live") for (let i = 0; i < 10; i++) {
      const E = sim.ents[i], h = s.holder >= 0 ? sim.ents[s.holder] : null; if (s.state === "shot" ? E.side === 0 : !h || h.side === E.side) continue;
      if (!/^[sgk]_/.test(s.on[i]!)) continue;
      const d = Math.min(...s.palms[i]!.map((p) => p.distanceTo(B))) - 0.4;
      const b4 = was ? Math.min(...was.palms[i]!.map((p) => p.distanceTo(was.ball))) - 0.4 : 9;
      if (d < 0.12 && b4 >= 0.12) { const N = n, on = `${s.on[i]} ${rigs[i].bit?.k ?? ""}/${rigs[i].bit?.st ?? ""} ${(sim.events.filter((e: Any) => e.n > n - 30 && (e.e === i || e.by === i)).map((e: Any) => `${e.k}${e.ok === undefined ? "" : e.ok ? "+" : "-"}${e.n - n}`)).join(" ")} jump ${E.jump}`, st = s.state; wait(n + 18, () => { if (!sim.events.some((e: Any) => e.n >= N - 18 && e.n <= N + 18 && (e.by === i || e.e === i) && /^(block|steal|tip|foul|reb)$/.test(e.k))) note(st === "shot" ? "a hand on the shot, and nothing happens" : "a hand on his ball, and nothing happens", N, i, on); }); }
    }
    for (let k = later.length - 1; k >= 0; k--) if (n >= later[k]!.n) later.splice(k, 1)[0]!.f();
  };
}

const seeds = (q.get("seeds") ?? "1").split(",").map(Number), cap = num("min", 6) * 3600;
for (const seed of seeds) {
  const kits = [kit(12), kit(7)] as Any, court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390);
  let left = cap;
  const run = async (press: () => void, tick: () => boolean, sim: Any, tag: string) => {
    // (&old=1: a man on the floor takes no more room than anybody and nobody goes round him, as it was.)
    if (q.get("old")) { const st = (court.room0 ??= court.room.step.bind(court.room)); court.room.step = (m: Any[], ...a: Any[]) => st(m.map((x) => ({ ...x, down: false })), ...a); }
    const see = watch(court, sim, kits, tag); while (left-- > 0) { press(); const over = tick(); see(); if (over) break; if (left % 240 === 0) { document.title = `${tag} ${Math.round((cap - left) / 60)} s`; await new Promise((r) => setTimeout(r)); } } };
  if (q.get("mode") === "game") {
    const sim = new HoopSim({ seed, off: [], teams: [ros(12), ros(7)], mode: "game", quarter: 6, human: [true, false], ease: 0.3, arcade: q.has("flow") ? { flow: true, plays: true, stunts: true } : {} } as Any) as Any, t = new WholeThumb(sim, 0, makeRng(seed + 1), "ordinary", "ordinary");
    await run(() => t.press(), () => (sim.step(), sim.phase === "final"), sim, `${seed}`);
  } else {
    const at = seed % 5, us = ros(12), side = (t: number, roster: Any) => ({ name: data.teams[t].ab, ab: data.teams[t].ab, c: data.teams[t].c, c2: data.teams[t].c2, ovr: 78, roster });
    const { toGame } = (await import("@/lib/career/nba/engine/player")) as Any, player = me(at); us[at] = toGame(player);
    const game = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player, us: side(12, us), them: side(7, ros(7)), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 } as Any, { ease: 0.3, cpu: 0, arcade: true, sharp: true, ...(q.has("real") ? { shifts: true, flow: true, plays: true, stunts: true } : {}) } as Any), rng = makeRng(seed + 5);
    let k = 0; while (left > 0 && game.carry()) { const sim = game.hoop as Any, t = new Thumb(sim, rng, num("skill", 0.7)); await run(() => t.press(), () => game.tick(), sim, `${seed}/${k++}`); game.settle(); }
  }
}
// (A game is 48 minutes of clock; here, of play as it is played.)
const per = (n: number) => +((n * 48 * 3600) / steps).toFixed(1);
const list = Object.entries(found).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => ({ what: k, per: per(v.n), n: v.n, at: v.at }));
if (rows.length && q.get("to")) {
  const W = Math.max(...rows.map((r) => r.pics.length)), sheet = Object.assign(document.createElement("canvas"), { width: W * 190, height: rows.length * 204 }), g = sheet.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = "#fff"; g.font = "12px sans-serif"; rows.forEach((r, k) => { g.fillText(r.t, 4, k * 204 + 11); r.pics.forEach((p, i) => g.drawImage(p, i * 190, k * 204 + 14)); });
  await fetch(`/shot?name=hoops2/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((r) => sheet.toBlob((b) => r(b!), "image/png")) });
}
(window as Any).honest = { minutes: +(steps / 3600).toFixed(1), list, of: Object.fromEntries(Object.entries(of).map(([k, v]) => [k, per(v)])), cuts: Object.fromEntries(Object.entries(cuts).sort((a, b) => b[1] - a[1]).slice(0, 24)) };
document.body.append(Object.assign(document.createElement("pre"), { textContent: JSON.stringify((window as Any).honest, null, 1) + "\nHONEST DONE" })); document.title = "done";
