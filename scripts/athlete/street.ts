// The park (src/lib/park): what only it shows. street.html?seed=1&foe=0&who=good&kind=show|talk|off&n=8&gap=10&save=x : a row of pictures for
// each time somebody shows off or talks, or (off) the whole floor from the moment it is over. Counts in window.street. Needs the park's branch.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const W = num("w", 230), H = num("h", 260), N = num("n", 8), GAP = num("gap", 10), EACH = num("each", 2), PW = 844, PH = 390, BIG = num("big", 2), KIND = q.get("kind") ?? "show";
const { loadHero } = await import("@/components/rebuild/athlete/hero");
// (&court=cage, shore or gym: where the park is really played. Left out: the arena.)
if (q.has("court")) { const { setParkCourt } = await import("@/lib/park/court"); setParkCourt(q.get("court") as never, false, { name: "Night Watch", ab: "NW", c: "#1d4f91", c2: "#f4f4f2" }); }
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2)]);
const { want } = await import("@/components/rebuild/athlete/packs");
await Promise.all(["lobs", "falls", "runs", "defense", "reads", "offball", "cheer", "dunks", "layups", "jumpers", "passes", "dribble", "handle", "stars", "street"].map((p) => want(`nba-${p}` as never)));
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as const;
// (&clothes=1: as Cory sees them, both teams in what they wear there.)
// (&wear=checks,plaid: everybody in one of these patterns, top and pants.)
if (q.has("wear")) {
  const { dressGame, loadPrints, loadStreet } = await import("@/components/park/clothes/wear"), pats = q.get("wear")!.split(",");
  await Promise.all([loadStreet(1), loadStreet(2), loadPrints()]);
  dressGame(Object.fromEntries([...testSquad(), ...PARK_TEAMS[num("foe", 0)]!.players].map((p, i) => [p.id, { top: (["tee", "hoodie", "tank"] as const)[i % 3], topA: "#f4f4f2", topB: "#1b1e26", topP: "plain", low: (["shorts", "joggers"] as const)[i % 2], lowA: "#c22f2f", lowB: "#1b1e26", hat: "none", hatA: "#1b1e26", hatB: "#f4f4f2", shoe: "#f4f4f2", shoeB: "#1b1e26", sole: "#f4f4f2", printC: "#f0b429", topX: pats[i % pats.length], lowX: pats[(i + 1) % pats.length] }])) as never).on();
} else if (q.has("clothes")) {
  const [{ dressGame, loadStreet }, { SQUAD_NOW }, { TEAM_OUTFITS }] = await Promise.all([import("@/components/park/clothes/wear"), import("@/components/park/clothes/park-outfits"), import("@/components/park/clothes/team-outfits")]);
  await Promise.all([loadStreet(1), loadStreet(2)]);
  const them = PARK_TEAMS[num("foe", 0)]!;
  dressGame({ ...Object.fromEntries(testSquad().map((p) => [p.id, SQUAD_NOW[p.id]])), ...Object.fromEntries(them.players.map((p, i) => [p.id, TEAM_OUTFITS[them.id]?.[i]])) }).on();
}
const cv = document.getElementById("c") as HTMLCanvasElement, court = new Court3D(cv, kits[0], kits[1]), c3 = court as any;
court.resize(PW * BIG, PH * BIG);
const who = q.get("who") ?? "good", seed = num("seed", 1);
if (KIND === "clip" && q.has("find")) {
  const { Finishes } = await import("@/components/rebuild/nba/gameday/finishes"), found: string[] = [];
  for (let sd = seed; sd < seed + num("find", 12); sd++) for (const foe of [(sd - 1) % 8]) {
    const g = new ParkGame({ seed: sd, squad: testSquad(), seats: [0], foe: PARK_TEAMS[foe]!.id }), s = g.sim as any, th = new ParkThumb(g, makeRng(sd * 31 + 1), who as never, false), fin = new Finishes();
    let saw = 0;
    while (!g.over && s.n < 36000) {
      th.press(); g.step();
      for (const e of s.events.slice(saw)) { if (new RegExp(q.get("re")!).test(e.k === "down" && e.slide ? "slide" : e.k === "block" && (s.ents[e.by].pl.a.blk >= 80 || s.n < s.arc.fire[s.ents[e.by].team]) && e.how === "swat" ? "fence" : "-")) found.push(`seed=${sd}&foe=${foe} ${(e.n / 60).toFixed(0)}s ${e.k}`); const f = fin.see(e, s.ents, () => true, true, e.k === "gather" && s.n < s.arc.fire[s.ents[e.e].team]); if (f && new RegExp(q.get("re")!).test(f.id)) found.push(`seed=${sd}&foe=${foe} ${(e.n / 60).toFixed(0)}s ${f.id} ${(s.ents[e.e].shot?.read.dist ?? 0).toFixed(0)}ft`); }
      saw = s.events.length;
    }
    await new Promise((ok) => setTimeout(ok));
  }
  (window as any).found = found; document.title = "done"; throw new Error("only looking");
}
const g = new ParkGame({ seed, squad: testSquad(), seats: who === "none" ? [] : [0], foe: PARK_TEAMS[num("foe", 0)]!.id });
const s = g.sim, thumb = who === "none" ? null : new ParkThumb(g, makeRng(seed * 31 + 1), who as never, false);
const rows: { i: number; f0: number; say: string; shots: ImageBitmap[]; on: string[] }[] = [], count: Record<string, number> = {}, was: string[] = [];
let seen = 0, over = 0; const plays: string[] = [];
// &kind=check : the check up top three times over where the game starts, then live. &side=1 from beside them, else as the phone shows it. Each frame:
// how far the ball is from the hand that has it and how far it went -> window.check.
if (KIND === "check") {
  const T = num("T", 84), pics: ImageBitmap[] = [], said: string[] = [], far: string[] = [], apart: number[] = [], gaps: number[] = [], hops: number[] = [], [w, h] = [num("w", 300), num("h", 260)];
  const a = s.ents[s.ball.holder]!, by = a.man, was = new THREE.Vector3();
  // (&ha= &hb= : how tall the man up top is, and the man guarding him, in inches. &only=firm: that one three times.)
  if (q.has("ha")) (a as any).pl = { ...a.pl, ht: num("ha", 78) };
  if (q.has("hb")) (s.ents[by] as any).pl = { ...s.ents[by]!.pl, ht: num("hb", 78) };
  const b0 = () => c3.ball.position.toArray();
  const all = 40 + 3 * (T + 16) + 70;
  const live = 40 + 3 * (T + 16) - 16;
  for (let f = 0; f < all; f++) {
    if (f < live) (s as any).phase = "dead";
    else { (s as any).phase = "live"; g.step(); }
    s.n += f < live ? 1 : 0;
    const k = (f - 40) % (T + 16), n = Math.floor((f - 40) / (T + 16));
    court.events(s, f >= 40 && k === 0 && n < 3 ? [{ k: "check", n: s.n + num("shift", 0), e: a.i, by, T } as never] : []);
    if (q.has("only") && c3.check && k === 0) { c3.check = new (c3.check.constructor)(c3.check.a, c3.check.b, q.get("only"), T, b0()); for (const [i, w_] of [[a.i, "a"], [by, "b"]] as const) c3.rigs[i].scene(`k_${q.get("only")}_${w_}`, { flip: false, top: false, in: 0.13, secs: T / 60 }); }
    const pa = c3.rigs[a.i]?.root.position, pb = c3.rigs[by]?.root.position;
    if (q.has("side") && pa && f > 2) court.view([pa.x + 34, 6, (pa.z + pb.z) / 2 + 3], [pa.x, 3.4, (pa.z + pb.z) / 2]);
    const due = f >= 40 && f % GAP === 0;
    court.frame(s, kits as never, 1 / 60, a.i, due || f < 3);
    const ck = c3.check, b = c3.ball.position as THREE.Vector3;
    if (ck && ck.who === "" && ck.id === "firm") { const mid = (i: number) => c3.rigs[i].palmAt(0, new THREE.Vector3()).add(c3.rigs[i].palmAt(1, new THREE.Vector3())).multiplyScalar(0.5); apart.push(+(mid(ck.a).distanceTo(mid(ck.b)) * 12).toFixed(1)); }
    if (ck && ck.who) {
      const r = c3.rigs[ck.who === "a" ? ck.a : ck.b], d = [0, 1].map((x) => r.palmAt(x, new THREE.Vector3()).distanceTo(b));
      gaps.push(Math.min(...d) * 12); far.push(`${f}:${ck.id}:${ck.f.toFixed(0)}:${(Math.min(...d) * 12).toFixed(0)}`);
    }
    if (f > 40) hops.push(b.distanceTo(was) * 12);
    was.copy(b);
    if (!due) continue;
    const v = new THREE.Vector3().copy(pa).add(pb).multiplyScalar(0.5).setY(3.4).project(c3.cam);
    pics.push(await createImageBitmap(cv, Math.round((v.x + 1) / 2 * PW * BIG - w / 2), Math.round((1 - v.y) / 2 * PH * BIG - h / 2), w, h));
    said.push(`${f} ${ck ? `${ck.id} ${ck.f.toFixed(0)} ${ck.who || "in the air"}` : "-"}`);
  }
  const per = num("n", 7), out = document.createElement("canvas"); out.width = per * w; out.height = Math.ceil(pics.length / per) * h;
  const c = out.getContext("2d")!; c.font = "14px sans-serif"; c.fillStyle = "#fff";
  pics.forEach((b, i) => { c.drawImage(b, (i % per) * w, Math.floor(i / per) * h); c.fillText(said[i]!, (i % per) * w + 4, Math.floor(i / per) * h + 16); });
  await fetch(`/shot?name=work/${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
  (window as any).check = { handsApart: apart, off: far.filter((x) => Number(x.split(":")[3]) > 3), fromHandInches: +Math.max(...gaps).toFixed(1), mostInAFrameInches: +Math.max(...hops).toFixed(1), at: hops.indexOf(Math.max(...hops)) + 41 };
  document.title = "done";
  throw new Error("only the check");
}
for (let f = 0; f < num("s", 600) * 60 && over < N * GAP + 2; f++) {
  // (&stand=500: whoever has it stands there with it now and then, as a person might: from that step on in every 900.)
  if (g.over) over++;
  else { if (!(q.has("stand") && s.n % 900 > num("stand", 500))) thumb?.press(); }
  g.step();
  const fresh = s.events.slice(seen); seen = s.events.length;
  court.events(s, fresh);
  // (&kind=ck: the whole floor from a basket until it is live again, &each= of them from &from= on.)
  if (KIND === "ck" && fresh.some((e) => e.k === "make") && s.n > num("from", 0) * 60 && rows.length < EACH && !g.over) rows.push({ i: -1, f0: f, say: `${(s.n / 60).toFixed(0)}s`, shots: [], on: [] });
  // (&kind=clip&re=d_line : from the moment anybody starts it, &w= &h= round him. With &find=12 : in how many games, and where, without drawing.)
  if (KIND === "clip") for (const e of fresh as any[]) if (e.k === "gather" && rows.length < EACH && new RegExp(q.get("re")!).test(c3.rigs[e.e].finish?.id ?? "") && s.n > num("from", 0) * 60) rows.push({ i: q.has("floor") ? -1 : e.e, f0: f, say: `${c3.rigs[e.e].finish.id} ${(s.n / 60).toFixed(0)}s from ${s.ents[e.e]!.shot!.read.dist.toFixed(0)} ft`, shots: [], on: [] });
  // (&kind=block : every shot a man sends into the fence who has earned it.)
  if (KIND === "block") for (const e of fresh as any[]) if (e.k === "block" && c3.rigs[e.by].wild && e.how !== "pin" && rows.length < EACH && s.n > num("from", 0) * 60) rows.push({ i: q.has("floor") ? -1 : e.by, f0: f, say: `block ${e.how} ${(s.n / 60).toFixed(0)}s blk ${s.ents[e.by]!.pl.a.blk}`, shots: [], on: [] });
  // (&kind=down : a breaker by a man on fire. &give=1 with it, or with &kind=clip&re=d_nape: the game is asked for one, where Park does not do it yet.)
  if (KIND === "down") for (const e of fresh as any[]) if (e.k === "down" && e.slide && rows.length < EACH) rows.push({ i: q.has("floor") ? -1 : e.e, f0: f, say: `${e.how} ${(s.n / 60).toFixed(0)}s T ${e.T}`, shots: [], on: [] });
  // (&kind=five : the park's five own moves, the first of each in this game. Game 7 against team 6 has them all.)
  if (KIND === "five") for (const e of fresh as any[]) {
    const [i, id] = e.k === "gather" ? [e.e, c3.rigs[e.e].finish?.id ?? ""] : e.k === "down" && e.slide ? [e.e, "bk_slide"] : e.k === "block" && c3.rigs[e.by].wild && e.how === "swat" ? [e.by, "g_fence"] : [0, ""];
    if (/^(d_line|d_wild|d_nape|bk_slide|g_fence)$/.test(id) && !rows.some((x) => x.say.startsWith(id))) rows.push({ i, f0: f, say: `${id} ${(s.n / 60).toFixed(0)}s`, shots: [], on: [] });
  }
  const all = KIND === "off" && over > 0;
  if (all && !rows.length) rows.push({ i: -1, f0: f, say: `over ${s.score.join("-")}`, shots: [], on: [] });
  const due = rows.filter((r) => r.shots.length < N && (f - r.f0) % GAP === 0);
  if (KIND !== "off" || over || f < 5 || s.score.some((x) => x >= 17)) court.frame(s, kits as never, 1 / 60, s.handler()?.i ?? 0, due.length > 0);
  { const b = c3.ball?.position, p = (window as any).at_; if (b && p && s.n > 60) { const d = b.distanceTo(p) * 12; if (d > ((window as any).most_?.in ?? 0) && (s as any).park.check) (window as any).most_ = { in: +d.toFixed(1), sec: +(s.n / 60).toFixed(2), given: (s as any).park.check.given, t: (s as any).park.check.t, st: s.ball.state }; } (window as any).at_ = b?.clone(); }
  // (How far the ball is from his nearer hand, inches, on every step from when he starts until it is through.)
  if (KIND === "clip") for (const r of rows) if (r.i >= 0 && f - r.f0 < 60 && s.ball.state === "held" && s.ball.holder === r.i) ((window as any).inHand ??= []).push(+(Math.min(...[0, 1].map((h) => c3.rigs[r.i].palmAt(h, new THREE.Vector3()).distanceTo(c3.ball.position))) * 12).toFixed(0));
  if (KIND === "clip") for (const r of rows) if (r.i >= 0 && f - r.f0 < 14) { const e = s.ents[r.i]!, g = c3.rigs[r.i]; ((window as any).rise ??= []).push([f - r.f0, "z", e.z.toFixed(2), "up", g.up.toFixed(2), "hand", g.palmAt(1, new THREE.Vector3()).y.toFixed(2), g.palmAt(0, new THREE.Vector3()).y.toFixed(2), "ball", c3.ball.position.y.toFixed(2), "his", g.ballPos.y.toFixed(2), "K", g.ballK.toFixed(2), "clip", (g.shotF ?? 0).toFixed(1), "t", e.shot ? `${e.shot.t}/${e.shot.lift.toFixed(0)}/${e.shot.ideal}` : "-", "hold", String(g.ath.holding())].join(" ")); }
  for (const r of due) {
    if (r.i < 0) { r.shots.push(KIND === "ck" && q.has("close") ? await createImageBitmap(cv, PW * BIG / 2 - 320, PH * BIG - 480, 640, 480, { resizeWidth: 640, resizeHeight: 296 }) : await createImageBitmap(cv, 0, 0, PW * BIG, PH * BIG, { resizeWidth: 640, resizeHeight: 296 })); r.on.push(s.ents.map((_, i) => c3.rigs[i].ath?.playing || c3.rigs[i].walks || "-").join(" ")); continue; }
    const v = new THREE.Vector3().copy(c3.rigs[r.i].root.position).setY(KIND === "clip" || KIND === "block" || KIND === "five" ? c3.rigs[r.i].root.position.y + 4 : 3.4).project(c3.cam);
    r.on.push(c3.rigs[r.i].ath?.playing || c3.rigs[r.i].handle[1]);
    r.shots.push(await createImageBitmap(cv, Math.round((v.x + 1) / 2 * PW * BIG - W / 2), Math.round((1 - v.y) / 2 * PH * BIG - H / 2), W, H));
  }
  // (&kind=play&re=x_windmill : whoever is drawn doing it.)
  if (KIND === "play") s.ents.forEach((_, i) => { const p = String(c3.rigs[i].ath?.playing ?? ""); if (p !== plays[i] && new RegExp(q.get("re")!).test(p)) { count[p] = (count[p] ?? 0) + 1; if (rows.length < EACH && s.n > num("from", 0) * 60) rows.push({ i, f0: f, say: `${p} ${(s.n / 60).toFixed(0)}s man ${i}`, shots: [], on: [] }); } plays[i] = p; });
  s.ents.forEach((_, i) => {
    const r = c3.rigs[i], h = s.ball.state === "held" && s.ball.holder === i && r.ath?.ballBeat !== undefined ? String(r.handle?.[1] ?? "") : "", p = String(r.ath?.playing ?? "");
    const k = /^er?_(yap|shoo)$/.test(p) ? p : !p && /^o_(beckon|where|yawn|ankle|sway)$/.test(h) ? h : "";
    if (k && k !== was[i] && (!q.has("re") || new RegExp(q.get("re")!).test(k))) {
      count[k] = (count[k] ?? 0) + 1;
      if (KIND !== "off" && KIND !== "ck" && KIND !== "clip" && KIND !== "block" && KIND !== "down" && KIND !== "play" && KIND !== "five" && (KIND === "talk") === /^er?_/.test(k) && rows.filter((x) => x.say.startsWith(k)).length < EACH) rows.push({ i, f0: f, say: `${k} ${(s.n / 60).toFixed(0)}s man ${i}`, shots: [], on: [] });
    }
    was[i] = k;
  });
}
const [w, h, per] = KIND === "off" || KIND === "ck" || q.has("floor") ? [640, 296, 3] : [W, H, num("per", N)];
const out = document.createElement("canvas"); out.width = per * w; out.height = rows.reduce((t, r) => t + Math.ceil(r.shots.length / per) * h, 0) || 1;
const c = out.getContext("2d")!; c.font = "14px sans-serif"; c.fillStyle = "#fff";
let y = 0;
for (const r of rows) {
  r.shots.forEach((b, i) => { const [px, py] = [(i % per) * w, y + Math.floor(i / per) * h]; c.drawImage(b, px, py); c.fillText(r.on[i] ?? "", px + 4, py + h - 6); });
  c.fillText(r.say, 6, y + 16);
  y += Math.ceil(r.shots.length / per) * h;
}
if (q.get("save")) await fetch(`/shot?name=work/${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
(window as any).street = { inHand: (window as any).inHand, most: (window as any).most_, ball: [s.ball.state, s.ball.holder], going: s.ents.map((e, i) => [Math.round(c3.rigs[i].going), +e.vx.toFixed(1), +e.vy.toFixed(1), e.jump, e.z]), count, secs: s.n / 60, score: s.score, over: g.over, rows: rows.length };
document.title = "done";
