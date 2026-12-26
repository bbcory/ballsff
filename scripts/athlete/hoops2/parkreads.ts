// Three on three on the Cage, a whole game from the game's own camera at 844 by 390: which moves happen how often, and what of each a phone shows.
// hoops2/parkreads.html?seed=5&part=0&save=reads/a : every kind a row, up to six of them, cut out at the phone's own size as each is half done; the count is of the whole game.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS } from "@/lib/park/game/teams";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
setParkCourt("cage", false, { name: "Night Watch", ab: "NW", c: "#1d4f91", c2: "#f4f4f2" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
/** What a move is to the one who watches. */
const KINDS: [string, RegExp][] = [["wind-up", /^t_(left|right|ahead|d|c|stay)/], ["pump fake", /^t_pump/], ["runs into a wall", /^(t_stop|x_wall)/], ["pass wind-up", /^t_(pass|in)/], ["crossover", /^m_(cross|x)/], ["between the legs", /^m_(between|tween)/], ["behind the back", /^m_(behind|btb|wrap)/], ["in and out", /^m_(inout|half|shoulder)/], ["hesitation", /^m_(hesi|stutter|lookoff|hop$|hang|rocker|shimmy)/], ["step back", /^m_(back|snatch|hopback|retreat|sidestep)/], ["burst", /^m_(push|jab|dip|throwby)/], ["spin", /^spin/], ["pass", /^p_/], ["catch", /^(catch|c_)/], ["jump shot", /^j_/], ["layup", /^l_/], ["dunk", /^d_/], ["landing of a dunk", /^ef_/], ["reach for the ball", /^s_/], ["contest", /^g_(high|late|wall|turn|fly|long|chase)/], ["block", /^g_(block|spike|pin|swat|smash|sweep)/], ["rebound", /^r_(two|one|snatch|tip|fly|wide)/], ["beaten or bumped", /^(x_|bk_|v_|f_)/], ["cheer or look", /^(e_|k_)/]];
const W = 844, H = 390, C = [190, 150] as const, [a, b] = [PARK_TEAMS[1]!, PARK_TEAMS[3]!], kit = (t: Any, ab: string) => ({ c: t.c, c2: t.c2, ab, city: t.name, name: t.name }), kits = [kit(a, "YOU"), { ...kit(b, "HIM"), c: "#f4f4f2", c2: b.c }] as Any;
const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H, 1);
const game = new ParkGame({ seed: num("seed", 5), squad: a.players, seats: [], foe: b.id } as Any), sim = game.sim as Any, was = new Map<number, string>(), due: { i: number; id: string; kind: string; at: number }[] = [], got = new Map<string, HTMLCanvasElement[]>(), count = new Map<string, number>(), ids = new Map<string, Map<string, number>>(); let seen = 0, k = 0;
const PER = 6, v = new THREE.Vector3(), mine = (n: string) => !q.has("only") || q.get("only")!.split(",").includes(n);
for (; k < 60 * 420 && !game.over; k++) {
  game.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
  const take = due.filter((d) => d.at === k), me = sim.ents.find((e: Any) => e.team === 0 && e.i === sim.handler()?.i) ?? sim.ents[0]; court.frame(sim, kits, 1 / 60, me.i, take.length > 0 || k < 3);
  for (const d of take) { v.copy(court.rigs[d.i].root.position).setY(3.4).project(court.cam); const x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H, c = Object.assign(document.createElement("canvas"), { width: C[0], height: C[1] }), g = c.getContext("2d")!; g.drawImage(cv, Math.round(x - C[0] / 2), Math.round(y - C[1] / 2), C[0], C[1], 0, 0, C[0], C[1]); g.fillStyle = "#fff"; g.font = "11px sans-serif"; g.fillText(d.id, 4, 12); g.fillStyle = "#ffd400"; g.fillRect(C[0] / 2 - 2, C[1] - 6, 4, 4); got.set(d.kind, [...(got.get(d.kind) ?? []), c]); }
  sim.ents.forEach((e: Any, i: number) => { const r = court.rigs[i], id = r?.ath?.playing ?? ""; if (id && id !== was.get(i)) { const kind = KINDS.find(([, re]) => re.test(id))?.[0] ?? `other ${id.split("_")[0]}`; count.set(kind, (count.get(kind) ?? 0) + 1); const m = ids.get(kind) ?? new Map(); m.set(id, (m.get(id) ?? 0) + 1); ids.set(kind, m); const n = (got.get(kind)?.length ?? 0) + due.filter((d) => d.kind === kind && d.at > k).length; if (n < PER && mine(kind)) due.push({ i, id, kind, at: k + (/^(j_|l_|d_)/.test(id) ? 26 : /^(e_|ef_|k_)/.test(id) ? 30 : 13) }); } was.set(i, id); });
}
const list = [...count].sort((p, q2) => q2[1] - p[1]); console.log(`done says: game ${(k / 3600).toFixed(1)} min, ${sim.score.join(":")}. ${list.map(([n, c]) => `${n} ${c}`).join(", ")}`);
for (const [n, m] of ids) if (/other|cheer/.test(n)) console.log(`done says: ${n}: ${[...m].sort((p, q2) => q2[1] - p[1]).slice(0, 14).map(([i, c]) => `${i} ${c}`).join(", ")}`);
const rows = list.filter(([n]) => got.has(n)), out = Object.assign(document.createElement("canvas"), { width: 130 + C[0] * PER, height: C[1] * rows.length }), x = out.getContext("2d")!; x.fillStyle = "#111"; x.fillRect(0, 0, out.width, out.height); x.fillStyle = "#fff"; x.font = "14px sans-serif";
rows.forEach(([n, c], r) => { x.fillText(n, 6, r * C[1] + 60); x.fillText(`${c} a game`, 6, r * C[1] + 82); got.get(n)!.forEach((p, i) => x.drawImage(p, 130 + i * C[0], r * C[1])); });
await fetch(`/shot?name=${q.get("save") ?? "reads/a"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((o) => ok(o!))) }); document.title = "done";
