/**
 * Whole real downs of the career, one after another, everybody drawn where the game draws him but no picture made: how often are two men inside each other (inside.ts)?
 *   window.count(pos, take, g, from, downs)  →  the downs and every hit with where to find it. webkit-test/hits-inside.ts asks for many.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const W = window as Any;
for (const ev of ["error", "unhandledrejection"]) addEventListener(ev, (e: Any) => (W.broke = String(e.message ?? e.reason?.stack ?? e)));
W.__KEEP = true;
W.__LOOK = 0;
const [{ Stage, stageReady }, { loadAthletes }, { loadHero }, { want }, { PACKS }, { footballLook }, draw, { stageWord }, { CareerSession }, { defStep, handOf, lit, madeAsk }, { bodyOf }, { Inside }] = await Promise.all([
  import("@/components/rebuild/gameday/stage3d"), import("@/components/rebuild/athlete/athlete"), import("@/components/rebuild/athlete/hero"), import("@/components/rebuild/athlete/packs"), import("@/components/rebuild/athlete/packs/index"),
  import("@/lib/rebuild/play/looks"), import("@/components/rebuild/gameday/draw"), import("@/components/rebuild/gameday/arcade-hud"), import("@/lib/career/nfl/engine/session"), import("./def-step"), import("./bodies"), import("./inside")]) as Any[];
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-")).map((p) => want(p))]);
await stageReady();
await document.fonts.ready;
const cv = document.createElement("canvas"), st = new Stage(cv) as Any, G = 1 / 60;
document.body.append(cv);
st.resize(320, 180, 1);
const draws = st.look.render.bind(st.look);
st.look.render = () => undefined;
/** What the blockers' mend costs: milliseconds a picture. */
const cost: number[] = [], pads0 = Stage.prototype.linePads;
Stage.prototype.linePads = function (this: Any, ...x: Any[]) { const t = W.__real(); pads0?.apply(this, x); cost.push(W.__real() - t); };
const kit = draw.kitFor({ name: "Banner Bay", nick: "Bay", ab: "BB", c: "#0a5c66", c2: "#f6efdf" }, { name: "Marsh", nick: "Marsh", ab: "MA", c: "#6b0f28", c2: "#d9d2c6" });
W.count = async (pos: string, take: string, g: number, from: number, downs: number, secs = 60) => {
  const s = new CareerSession(madeAsk(pack, pos, g, take), { rotate: true }), out: Any[] = [], end = W.__real() + secs * 1000;
  s.arcade = [0, 0];
  let played = 0, k = 0;
  if (!W.__on) (W.__T = W.__real()), (W.__on = true);
  for (let b = lit(s, s.next()); b && played < downs && W.__real() < end; k++) {
    const d = b.down, sim = d.sim, h = handOf(d, g, k, take);
    if (k < from) for (let i = 0; i < 2400 && !sim.result; i++) defStep(d, h), d.step();
    else {
      const c = new Inside(), looks: Any = {};
      for (const e of sim.ents) { const l = footballLook(e.p, e.role); looks[e.id] = { skin: l.skin, hero: l.hero }; }
      st.looks = looks;
      let seen = 0, over = 0, lastBall = "", lastAt = -9, down = -9;
      for (let i = 0; i < 1500 && over < 72; i++) {
        if (!sim.result) defStep(d, h); else over++;
        d.step();
        const said = sim.events.slice(seen) as string[];
        seen = sim.events.length;
        for (const e of said) if (/^(tackle|sack|down|pile)/.test(e)) down = sim.t;
        st.events(sim, said.map((e) => (sim.arc ? stageWord(e, sim.o.take) : e)));
        W.__T += 1000 * G;
        const me = d.me ?? sim.ents[0];
        st.aim({ fx: me.x, fy: me.y, back: 10, height: 6, ahead: 6, lift: 0, speed: 6 }, G, i === 0);
        st.frame(sim, kit, { clock: 100 + i * G, shake: 0, toGo: 10, side: d.job === "def" ? "d" : "o", plain: true, me: me.id }, G);
        for (const e of sim.ents) { const r = st.rigs.get(e.id), p = r?.part; if (!p) continue; const w = (r.__was ??= [0, 0, 0]), d = Math.hypot(p[0] - w[0], p[1] - w[1]); if (p[0] || p[1] || d) (W.__move ??= []).push(d); (w[0] = p[0]), (w[1] = p[1]); }
        if (sim.phase === "pre" || sim.phase === "motion") continue;
        const held = sim.ball.held as string | null, now = sim.t + over * G;
        if (held) (lastBall = held), (lastAt = now);
        const ball = lastBall ? sim.byId.get(lastBall) : null, men = sim.ents.map((e: Any) => { const r = st.rigs.get(e.id), b0 = bodyOf(e.id, r); return b0 && { ...b0, does: r.doing || (r.lying ? "lying" : e.pose ?? ""), side: e.side, role: e.role }; }).filter(Boolean);
        c.look(now, men, (a: Any, z: Any) => {
          const [ea, ez] = [sim.byId.get(a.id), sim.byId.get(z.id)], his = now - lastAt < 0.4 && (a.id === lastBall || z.id === lastBall);
          if (a.side !== z.side && his) return lastBall === sim.qb.id && sim.phase !== "run" ? "sack" : "tackle";
          if (sim.result) return ball && Math.min(Math.hypot(ea.x - ball.x, ea.y - ball.y), Math.hypot(ez.x - ball.x, ez.y - ball.y)) < 3 ? "pile" : "after";
          W.__dbg?.push([a.does, z.does, +Math.hypot(ea.x - ez.x, ea.y - ez.y).toFixed(2), +(Math.hypot(a.mid.x - z.mid.x, a.mid.z - z.mid.z) / 91.44).toFixed(2), st.rigs.get(a.id).lock?.foe === z.id, st.rigs.get(z.id).lock?.foe === a.id, +(st.rigs.get(a.id).part?.[0] ?? 0).toFixed(2), a.role, z.role, +now.toFixed(2)]);
          if (sim.ball.air) return "air";
          if (a.side !== z.side && (ea.blk === z.id || ez.blk === a.id || /block|rush/.test(`${ea.pose}${ez.pose}`))) return "block";
          return a.side === z.side ? `own ${his ? "with ball" : sim.phase}` : `loose ${sim.phase}`;
        });
      }
      played++;
      void down;
      for (const x of c.hits) out.push({ ...x, deep: Math.round(x.deep), trunk: Math.round(x.trunk), off: Math.round(x.off), t: +x.t.toFixed(2), at: `${pos}:${take}:${g}:${k}`, end: +sim.t.toFixed(2) });
      if (played % 4 === 0) await new Promise((ok) => setTimeout(ok, 0));
    }
    s.done(d.report());
    b = s.next();
    if (b) b = lit(s, b);
  }
  const mv = ((W.__move ?? []) as number[]).splice(0).sort((x, y) => x - y);
  const ms = cost.splice(0).sort((x, y) => x - y);
  return { ms: [ms[ms.length >> 1], ms[Math.floor(ms.length * 0.99)]].map((x) => +(x ?? 0).toFixed(3)), move: mv.length ? [mv.length, mv[mv.length >> 1], mv[Math.floor(mv.length * 0.99)], mv[mv.length - 1]].map((x) => +x!.toFixed(4)) : null, pos, g, played, last: k, hits: out, dbg: W.__dbg?.splice(0) };
};
/** The same down once more with pictures of the line at `times` (seconds from the snap), from low beside it and from where one plays. `asIs`: without the blockers' mend. */
W.pics = async (pos: string, take: string, g: number, k0: number, times: number[], asIs: boolean, on = "") => {
  const s = new CareerSession(madeAsk(pack, pos, g, take), { rotate: true }), out: string[] = [];
  s.arcade = [0, 0];
  st.resize(900, 420, 1);
  if (!W.__on) (W.__T = W.__real()), (W.__on = true);
  for (let b = lit(s, s.next()), k = 0; b; k++) {
    const d = b.down, sim = d.sim, h = handOf(d, g, k, take);
    if (k < k0) for (let i = 0; i < 2400 && !sim.result; i++) defStep(d, h), d.step();
    else {
      const looks: Any = {};
      for (const e of sim.ents) { const l = footballLook(e.p, e.role); looks[e.id] = { skin: l.skin, hero: l.hero }; }
      st.looks = looks;
      const pads = st.linePads, left = [...times];
      if (asIs) st.linePads = () => undefined;
      let side = 0;
      st.look.render = (...x: Any[]) => {
        if (!side) return;
        // (`on` = game: as one sees it in the game, from the playing camera.)
        if (on === "game") return draws(...x);
        const c = st.camera, man = on ? st.rigs.get(sim.ents.find((e: Any) => e.role === on || e.id === on)?.id)?.root.position : null, men = sim.ents.filter((e: Any) => e.role.startsWith("OL")).map((e: Any) => st.rigs.get(e.id).root.position), mx = men.reduce((a: number, p: Any) => a + p.x, 0) / men.length, mz = men.reduce((a: number, p: Any) => a + p.z, 0) / men.length;
        c.clearViewOffset?.();
        c.fov = side === 1 ? 34 : 40;
        c.position.set(mx + (side === 1 ? 4.5 : 0.5), side === 1 ? 1.9 : 5.5, mz + (side === 1 ? 6.5 : 9));
        c.lookAt(mx, 0.9, mz - 0.6);
        // (`on`: round one man, who is being brought down.)
        if (man) ((c.fov = 36), c.position.set(man.x + (side === 1 ? 4.6 : -1.5), side === 1 ? 1.7 : 4.2, man.z + (side === 1 ? 2.6 : 5.6)), c.lookAt(man.x, 0.75, man.z));
        c.updateProjectionMatrix();
        c.updateMatrixWorld(true);
        // (Only the men of that tackle: the others stand in the way.)
        const his = on && man ? [...st.rigs.values()].find((r: Any) => r.root.position === man)?.doing ?? "" : "", away: THREE.Object3D[] = [];
        if (/^(tk|sack|ly|rb)/.test(his)) for (const r of st.rigs.values()) if (r.root.visible && r.doing.replace(/[bcd]$/, "") !== his.replace(/[bcd]$/, "")) (away.push(r.root), (r.root.visible = false));
        draws(...x);
        for (const o of away) o.visible = true;
      };
      let seen = 0, since = 0;
      for (let i = 0; i < 900 && left.length; i++) {
        if (!sim.result) defStep(d, h);
        d.step();
        const said = sim.events.slice(seen) as string[];
        seen = sim.events.length;
        st.events(sim, said.map((e) => (sim.arc ? stageWord(e, sim.o.take) : e)));
        W.__T += 1000 * G;
        const me = d.me ?? sim.ents[0], shot = sim.phase !== "pre" && sim.phase !== "motion" && (since += G) >= left[0]!;
        const frame = (dt: number) => { st.aim({ fx: me.x, fy: me.y, back: 10, height: 6, ahead: 6, lift: 0, speed: 6 }, dt, i === 0); st.frame(sim, kit, { clock: 100 + i * G, shake: 0, toGo: 10, side: d.job === "def" ? "d" : "o", plain: true, me: me.id }, dt); };
        side = 0;
        frame(G);
        if (i === 2) { side = 1; for (let n = 0; n < 40 && !st.ready; n++) (frame(0), await new Promise((ok) => setTimeout(ok, 250))); }
        if (shot) { left.shift(); for (side = 1; side < 3; side++) (frame(0), out.push(cv.toDataURL("image/jpeg", 0.9))); }
      }
      st.linePads = pads;
      st.look.render = () => undefined;
      return out;
    }
    s.done(d.report());
    b = s.next();
    if (b) b = lit(s, b);
  }
  return out;
};
if (new URLSearchParams(location.search).has("dbg")) W.__dbg = [];
document.title = "ready";
