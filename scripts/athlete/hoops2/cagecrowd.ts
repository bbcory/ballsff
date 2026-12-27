// ONE ON ONE at the Cage after so many wins in a row, as the phone shows it: one picture a number at 844 by 390 from the game's own camera, with what it
// costs to draw: hoops2/cagecrowd.html?wins=0,3,6,10[&dpr=2][&man=1][&mine][&lite=1][&to=name][&loud][&noshot]   (served by hoops2/play.config.ts)
//   man=1: always against that man, on his court (to compare one number with another: else the man that many wins bring).
//   mine: he has the ball himself (else the other man has it). loud: taken just after a cheer. The answers land in window.crowd and the title says "done".
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { CT } from "@/lib/rebuild/nba/play/court";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), lite = q.get("lite") === "1";
// (dpr=2: what a phone draws, twice the points each way.)
if (q.get("dpr")) Object.defineProperty(window, "devicePixelRatio", { value: num("dpr", 1), configurable: true });
const out: Record<string, unknown> = {};
(window as Any).crowd = out;
await Promise.all([loadAthletes("nba"), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
for (const wins of (q.get("wins") ?? "0,3,6,10").split(",").map(Number)) {
  // (The man he meets after that many wins, on that man's court, as cage-one.tsx sets it.)
  const m = oneMan(q.has("man") ? num("man", 1) : wins + 1), t = m.team;
  setParkCourt("cage", lite, { name: m.player.n, ab: t.ab, c: t.c, c2: t.c2 }, wins);
  await arcadeReady(lite);
  const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" }, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: m.player.n }] as Any;
  const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any;
  document.body.append(cv);
  court.resize(num("w", 844), num("h", 390));
  const info = court.renderer.info; info.autoReset = false;
  const game = new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, q.has("man") ? num("man", 1) : wins + 1, num("seed", 5))), sim = game.sim as Any;
  let seen = 0, still = 0;
  for (let k = 0; k < 9000; k++) {
    const his = sim.ents.find((e: Any) => e.team === 1), my = sim.ents.find((e: Any) => e.team === 0), h = sim.handler();
    const live = sim.phase === "live" && !game.checking && h?.i === (q.has("mine") ? my.i : his.i) && !h.shot && h.act === "idle" && Math.hypot(CT.rimX - h.x, CT.rimY - h.y) > 17;
    game.stick(0, 0, 0); if (game.checking && k % 30 === 0) game.shootDown(0); else if (k % 30 === 3) game.shootUp(0); game.step();
    const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    still = live ? still + 1 / 60 : 0;
    const take = still >= num("at", 0.6);
    if (take && q.has("loud")) { court.arc?.arena.cheer(1); for (let j = 0; j < 40; j++) court.frame(sim, kits, 1 / 60, my.i, false); }
    if (take) info.reset();
    court.frame(sim, kits, 1 / 60, my.i, take || k < 3 || k % 40 === 0);
    if (!take) continue;
    out[wins] = { draws: info.render.calls, triangles: info.render.triangles, people: court.arc?.arena.people?.count, against: m.player.n, px: `${cv.width}x${cv.height}` };
    if (!q.has("noshot")) await fetch(`/shot?name=${q.get("to") ?? "cagecrowd"}/${wins}`, { method: "POST", body: await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!))) });
    break;
  }
  court.dispose?.(); cv.remove();
}
console.log("crowd says: " + JSON.stringify(out));
document.title = "done";
