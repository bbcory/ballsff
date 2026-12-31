import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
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

// A takeover coming on in real career games: he earns it with a good play (his meter only starts nearly full), and this says what he then does, how
// long after, for how long, and how far a hand went in one frame meanwhile. lit.html?min=3 (minutes for each kind of player) &to=<name> saves pictures.
const cv = document.createElement("canvas"); document.body.append(cv);
const V = () => new THREE.Vector3(), rows: { t: string; pics: HTMLCanvasElement[] }[] = [], eye = new THREE.PerspectiveCamera(36, 1, 0.5, 400), out: Record<string, string[]> = {};
const shoot = q.get("to");
for (const [ki, kind] of ["fin", "sht", "ply", "def", "reb"].entries()) {
  const kits = [kit(12), kit(7)] as Any, court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390);
  const seed = num("seed", 1) + ki, at = [3, 1, 0, 2, 4][ki]!, us = ros(12), side = (t: number, roster: Any) => ({ name: data.teams[t].ab, ab: data.teams[t].ab, c: data.teams[t].c, c2: data.teams[t].c2, ovr: 78, roster });
  const { toGame } = (await import("@/lib/career/nba/engine/player")) as Any, player = me(at); us[at] = toGame(player);
  const game = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player, us: side(12, us), them: side(7, ros(7)), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 } as Any, { ease: 0.3, cpu: 0, arcade: true, sharp: true } as Any), rng = makeRng(seed + 5);
  let left = num("min", 3) * 3600; const list = (out[kind] = [] as string[]);
  while (left > 0 && game.carry()) {
    const sim = game.hoop as Any, t = new Thumb(sim, rng, 0.8);
    let seen = sim.events.length, was: THREE.Vector3[] | null = null, now: { n: number; why: string; from: number; on: string; frames: number; worst: number; pics: HTMLCanvasElement[] } | null = null;
    const done = () => { if (!now) return; list.push(`${now.why}: ${now.on ? `${now.on} after ${((now.from - now.n) / 60).toFixed(2)} s, for ${(now.frames / 60).toFixed(2)} s, fastest hand ${now.worst.toFixed(3)}` : "nothing shown"}`); if (now.on && now.pics.length) rows.push({ t: `${kind}: ${now.on}`, pics: now.pics }); now = null; };
    while (left-- > 0) {
      const i = sim.ents.findIndex((e: Any) => e.pl.id === sim.career?.id), cx = i >= 0 ? sim.ents[i].pl.cx : null;
      if (cx) { cx.kind = kind; cx.sig = "test-takeover"; cx.hot ??= {}; if (sim.sigHeat < 85 && sim.n > sim.sigUntil) sim.sigHeat = 85; }
      // (It waits for his tap now: he taps the moment it is full.)
      const had = sim.ball.state === "held" && sim.ball.holder === i, tapped = !!sim.sigReady && sim.takeOver();
      t.press(); const over = game.tick(), fresh = sim.events.slice(seen); seen = sim.events.length;
      const lit = fresh.find((e: Any) => e.k === "badge" && e.id === "test-takeover");
      if (lit) { done(); now = { n: sim.n, why: (tapped ? `tapped ${had ? "with the ball" : "without it"}, ` : "") + (fresh.filter((e: Any) => e.k !== "badge").map((e: Any) => (e.k === "make" ? `${e.kind} make` : e.k)).join("+") || "in play"), from: 0, on: "", frames: 0, worst: 0, pics: [] }; }
      court.events(sim, fresh); court.frame(sim, kits, 1 / 60, -1, !!shoot && !!now);
      if (i >= 0) {
        const r = court.rigs[i], on = r.ath?.playing ?? "", hip = r.ath.bones[BI.hips].getWorldPosition(V()) as THREE.Vector3;
        const hands = [0, 1].map((h) => r.ath.palm(h, V()).sub(hip)) as THREE.Vector3[];
        if (now) {
          const his = /^er?_/.test(on) && !!court.comes && court.comes.at >= 0;
          if (his && !now.on) [now.on, now.from] = [on, sim.n];
          if (now.on && on === now.on) { now.frames++; if (was) now.worst = Math.max(now.worst, ...hands.map((p, h) => p.distanceTo(was![h]!) / (sim.ents[i].pl.ht / 12)));
            if (shoot && now.frames % 9 === 1 && now.pics.length < 10 && rows.filter((x) => x.t.startsWith(kind)).length < 2) {
              const f = r.yaw; eye.position.set(hip.x + Math.sin(f) * 13 + 3, hip.y + 2, hip.z + Math.cos(f) * 13); eye.lookAt(hip); eye.updateMatrixWorld();
              court.renderer.render(court.scene, eye); const c = Object.assign(document.createElement("canvas"), { width: 190, height: 190 }); const H = cv.height; c.getContext("2d")!.drawImage(cv, (cv.width - H) / 2, 0, H, H, 0, 0, 190, 190); now.pics.push(c);
            } }
          if (now.on && on !== now.on && court.comes && now.frames < 24) [now.on, now.frames] = ["", 0]; // (cut off as he began: another go)
          if ((now.on && on !== now.on) || sim.n - now.n > 420) done();
        }
        was = hands;
      }
      if (over) break;
      if (left % 240 === 0) { document.title = `${kind} ${left}`; await new Promise((r) => setTimeout(r)); }
    }
    done(); game.settle();
  }
}
if (rows.length && shoot) {
  const W = Math.max(...rows.map((r) => r.pics.length)), sheet = Object.assign(document.createElement("canvas"), { width: W * 190, height: rows.length * 204 }), g = sheet.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = "#fff"; g.font = "12px sans-serif"; rows.forEach((r, k) => { g.fillText(r.t, 4, k * 204 + 11); r.pics.forEach((p, i) => g.drawImage(p, i * 190, k * 204 + 14)); });
  await fetch(`/shot?name=critic/${shoot}`, { method: "POST", body: await new Promise<Blob>((r) => sheet.toBlob((b) => r(b!), "image/png")) });
}
(window as Any).lit = out; document.body.append(Object.assign(document.createElement("pre"), { textContent: JSON.stringify(out, null, 1) })); document.title = "done";
