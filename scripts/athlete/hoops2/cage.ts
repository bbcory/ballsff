// One on one at the Cage: what each man's body says (nba/gameday/habits.ts), in his real game: hoops2/cage.html?men=1,2,3&save=sheets/cage[&off=1: as it was before]
// Two rows a man: he guards (your man stands up top with the ball), and he has it himself. The first picture of a row from the game's own camera, the others from near.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home", name: "You" }, { c: "#8a1538", c2: "#f4f4f2", ab: "HIM", city: "Away", name: "Him" }] as Any;
const W = 230, H = 210, COLS = 8, men = (q.get("men") ?? "1,2,3").split(",").map(Number), out = Object.assign(document.createElement("canvas"), { width: W * COLS, height: H * men.length * 2 }), x = out.getContext("2d")!; x.font = "13px sans-serif";
const eye = new THREE.PerspectiveCamera(30, W / H, 0.5, 400), me = { ...oneMan(4).player, id: "me" };
for (const [mi, n] of men.entries()) for (const has of [false, true]) {
  const m = oneMan(n), said = new Map<string, number>(), gaps: number[] = [], hands = [0, 0], whys = new Map<string, number>(); let col = 0, seen = 0, t = 0, seed = 5, stood = 0;
  const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H);
  let game = new ParkGame(oneSetup(me, n, seed)), last = 0;
  for (let k = 0; k < 9000 && col < COLS; k++) {
    if (game.over) (game = new ParkGame(oneSetup(me, n, ++seed))), (seen = 0);
    const sim = game.sim as Any, his = sim.ents.find((e: Any) => e.team === 1), my = sim.ents.find((e: Any) => e.team === 0), h = sim.handler(), live = sim.phase === "live" && !game.checking && h?.i === (has ? his.i : my.i) && !h.shot && h.act === "idle";
    if (q.has("off")) sim.park.rules.run && (court.plain ??= Object.defineProperty(court.ctx, "habit", { get: () => null, set: () => undefined }));
    // (He has it: mine keeps two steps away, so that he does what he does. I have it: I stand with it, and let him have a go when the clock is low.)
    game.stick(0, 0, 0);
    game.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    t = live ? t + 1 / 60 : 0; const v = Math.hypot(his.vx, his.vy); stood = live && v < 2.5 ? stood + 1 : 0;
    const r = court.rigs[his.i], take = live && t > 0.5 && stood > 14 && k - last > 26; court.frame(sim, kits, 1 / 60, -1, take);
    if (has && sim.ball.state === "held" && h?.i === his.i && his.act === "idle" && sim.park.since <= (m.habit === "left" || m.habit === "right" ? 54 : 24) && r?.ath) { const w = `${sim.phase === "live" ? "live, before he goes" : "before it is live"}: ${r.ath.hand > 0 ? "right" : "left"} hand`; whys.set(w, (whys.get(w) ?? 0) + 1); }
    if (live && t > 0.4) { const a = r.ath?.strides; const id = has ? (r.ath.playing ?? r.handle[1]) : r.stood?.guard; said.set(id, (said.get(id) ?? 0) + 1); void a; if (has) { hands[r.ath.hand > 0 ? 1 : 0]!++; } if (!has) gaps.push(Math.hypot(his.x - my.x, his.y - my.y)); }
    if (!take) continue; last = k;
    if (col > 0) { const at = r.root.position as THREE.Vector3, o = court.rigs[my.i].root.position as THREE.Vector3, d = o.clone().sub(at).setY(0).normalize(), s = new THREE.Vector3(-d.z, 0, d.x), side = col % 2 ? 0.35 : 1; eye.position.copy(at).addScaledVector(d, 15 * (1.15 - side)).addScaledVector(s, 15 * side); eye.position.y = 6; eye.lookAt(at.x + d.x * 1.5, 3, at.z + d.z * 1.5); eye.updateMatrixWorld(); court.renderer.render(court.scene, eye); }
    x.drawImage(cv, col * W, (mi * 2 + +has) * H, W, H); x.fillStyle = "#fff"; x.fillText(col ? `${has ? r.handle[1] : r.stood?.guard} ${t.toFixed(1)}` : `${n} ${m.player.n}: ${m.habit}`, col * W + 4, (mi * 2 + +has) * H + 14); col++;
  }
  gaps.sort((a, b) => a - b); console.log(`done says: ${n} ${m.habit} ${has ? "with it" : "guards"}: ${[...said].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} ${(c / 60).toFixed(1)}s`).join(", ")}${gaps.length ? `; stands ${gaps[gaps.length >> 1]!.toFixed(1)} ft off` : ""}${has ? `; in his left ${(hands[0]! / 60).toFixed(1)}s, in his right ${(hands[1]! / 60).toFixed(1)}s` : ""}; pictures ${col}`); if (whys.size) console.log("done says: " + [...whys].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} ${(c / 60).toFixed(1)}s`).join(" | ")); court.dispose?.();
}
await fetch(`/shot?name=${q.get("save") ?? "sheets/cage"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
