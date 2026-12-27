// One on one on the Cage: each time he gets the ball, from then until he goes: a picture every so often as the phone shows it, and what the game and the drawing say: hoops2/cagehas.html?man=4&skip=1&every=0.3&save=cagehas/4
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
setParkCourt("cage", false, { name: "Night Watch", ab: "NW", c: "#1d4f91", c2: "#f4f4f2" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const n = num("man", 4), m = oneMan(n), kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" }, { c: m.team.c, c2: m.team.c2, ab: m.team.ab, city: m.team.name, name: m.player.n }] as Any, W = 844, H = 390, C = [300, 210] as const, COLS = 6, ROWS = 4;
const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H, 1); const game = new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, n, num("seed", 5))), sim = game.sim as Any, out = Object.assign(document.createElement("canvas"), { width: C[0] * COLS, height: C[1] * ROWS }), x = out.getContext("2d")!; x.font = "11px sans-serif"; x.fillStyle = "#fff";
let seen = 0, row = -1, col = 0, t = 0, had = false, gone = false; const log: string[] = [];
for (let k = 0; k < 60 * 240 && !game.over && (row < ROWS - 1 || col < COLS); k++) {
  const his = sim.ents.find((e: Any) => e.team === 1), my = sim.ents.find((e: Any) => e.team === 0), has = sim.ball.state === "held" && sim.ball.holder === his.i; game.stick(0, 0, 0); game.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
  if (has && !had) (t = 0), (gone = false), row < ROWS - 1 ? (row++, (col = 0)) : (col = COLS); if (his.shot) gone = true; had = has; t += 1 / 60;
  const take = has && !gone && row >= 0 && col < COLS && t >= 0.1 + col * num("every", 0.3); court.frame(sim, kits, 1 / 60, my.i, take || k < 3); if (!take) continue;
  const r = court.rigs[his.i], p = sim.park, v = new THREE.Vector3().copy(r.root.position).setY(3.4).project(court.cam), px = ((v.x + 1) / 2) * W, py = ((1 - v.y) / 2) * H, w = `${t.toFixed(1)} ${p.check ? "check " : ""}${sim.phase} ${game.cleared ? "" : "to clear "}${p.since < 9999 ? `s${p.since} ` : ""}lean ${r.leaned.side.toFixed(2)} ${r.ath?.playing ?? r.handle[1]} v${Math.hypot(his.vx, his.vy).toFixed(0)}`;
  x.drawImage(cv, Math.max(0, Math.min(W - C[0], px - C[0] / 2)), Math.max(0, Math.min(H - C[1], py - C[1] / 2)), C[0], C[1], col * C[0], row * C[1], C[0], C[1]); x.fillText(w, col * C[0] + 4, row * C[1] + 12); log.push(`${row}: ${w}`); col++;
}
for (let r = 0; r < ROWS; r++) console.log("done says: " + log.filter((l) => l.startsWith(`${r}:`)).join(" | "));
await fetch(`/shot?name=${q.get("save") ?? "cagehas/a"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
