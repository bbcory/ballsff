// One on one on the Cage: the next man comes in, as the phone shows it, from the game's own camera, both ways up: hoops2/cagecome.html?men=1,2&up=1. The times are seconds since he began; past 1.2 the game is on.
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { setParkCourt } from "@/lib/park/court";
import { COMES } from "@/components/rebuild/nba/gameday/comes-in";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
setParkCourt("cage", false, { name: "Night Watch", ab: "NW", c: "#1d4f91", c2: "#f4f4f2" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const [W, H] = q.has("up") ? [390, 844] : [844, 390], AT = (q.get("at") ?? "0.05,0.25,0.45,0.65,1.1,1.7").split(",").map(Number), men = (q.get("men") ?? "1,2,3").split(",").map(Number);
for (const n of men) {
  const m = oneMan(n), kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" }, { c: m.team.c, c2: m.team.c2, ab: m.team.ab, city: m.team.name, name: m.player.n }] as Any, cols = q.has("up") ? AT.length : 2;
  const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H, 1); let game = new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, n, num("seed", 5))); const guards = ["back", "up", "reaches", "jumps", "shadesLeft", "shadesRight"].includes(m.habit); for (let k = 1; k < 60 && (game.sim.handler()?.team === 1) === guards; k++) game = new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, n, num("seed", 5) + k)); const sim = game.sim as Any; let seen = 0, i = 0;
  const out = Object.assign(document.createElement("canvas"), { width: W * cols, height: H * Math.ceil(AT.length / cols) }), x = out.getContext("2d")!; x.font = "15px sans-serif"; x.fillStyle = "#fff"; const his = sim.ents.find((e: Any) => e.team === 1), my = sim.ents.find((e: Any) => e.team === 0);
  let most = 0, was: Any = null; const said: string[] = [];
  for (let k = 0; i < AT.length && k < 400; k++) {
    const t = k / 60; court.nextIn = t < COMES.secs && !q.has("none") ? t / COMES.secs : null; if (court.nextIn === null) { game.stick(0, 0, 0); game.step(); }
    const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh); const take = t >= AT[i]!; court.frame(sim, kits, 1 / 60, my.i, take || k < 3);
    const p = court.rigs[his.i].root.position; if (was) most = Math.max(most, Math.hypot(p.x - was[0], p.z - was[1])); was = [p.x, p.z];
    if (!take) continue; const r = court.rigs[his.i]; said.push(`${t.toFixed(2)} ${game.checking ? "check " : ""}${r.ath?.playing ?? (sim.handler()?.i === his.i ? r.handle[1] : r.stood?.guard)} lean ${r.leaned.side.toFixed(2)}`); x.drawImage(cv, (i % cols) * W, Math.floor(i / cols) * H, W, H); x.fillText(`${n} ${m.habit} ${t.toFixed(2)} s`, (i % cols) * W + 6, Math.floor(i / cols) * H + H - 10); i++;
  }
  console.log(`done says: ${n} ${m.habit}, ball ${sim.handler()?.team === 1 ? "his" : "yours"}: ${said.join(" | ")}; most in a picture ${most.toFixed(2)} ft`);
  await fetch(`/shot?name=${q.get("to") ?? "come"}/${n}${q.has("up") ? "-up" : ""}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); court.dispose?.();
}
document.title = "done";
