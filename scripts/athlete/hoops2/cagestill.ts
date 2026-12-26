// One on one on the Cage, as the phone shows it: one picture a man at 844 by 390 from the game's own camera, nothing written on it: hoops2/cagestill.html?men=1,2,3[&dpr=2]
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
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), WITH = ["shoots", "left", "right", "quick", "rim", "pulls", "waits", "fakes"];
setParkCourt("cage", false, { name: "Night Watch", ab: "NW", c: "#1d4f91", c2: "#f4f4f2" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
for (const n of (q.get("men") ?? "1,2,3").split(",").map(Number)) {
  const m = oneMan(n), has = q.has("guards") ? false : WITH.includes(m.habit), kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" }, { c: m.team.c, c2: m.team.c2, ab: m.team.ab, city: m.team.name, name: m.player.n }] as Any;
  const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390, num("dpr", 2)); const game = new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, n, num("seed", 5))), sim = game.sim as Any; let seen = 0, t = 0;
  // (&body={"guard":"i_hips","back":0.1}: another way of saying it, to look at.)
  if (q.has("body")) { const b = JSON.parse(q.get("body")!); let who: Any = null; Object.defineProperty(court.ctx, "habit", { get: () => (who ? { ...who, ...b } : null), set: (v) => (who = v) }); }
  for (let k = 0; k < 9000; k++) {
    const his = sim.ents.find((e: Any) => e.team === 1), my = sim.ents.find((e: Any) => e.team === 0), h = sim.handler(), live = sim.phase === "live" && !game.checking && h?.i === (has ? his.i : my.i) && !h.shot && h.act === "idle" && Math.hypot(CT.rimX - h.x, CT.rimY - h.y) > 17;
    game.stick(0, 0, 0); game.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    t = live ? t + 1 / 60 : 0; const take = t >= num("at", has ? 0.6 : 1); court.frame(sim, kits, 1 / 60, my.i, take || k < 3 || k % 40 === 0);
    if (!take) { if (k === 8999) console.log(`done says: ${n} never stood there`); continue; }
    console.log(`done says: ${n} ${m.habit}: ${has ? court.rigs[his.i].handle[1] : court.rigs[his.i].stood?.guard} ${Math.hypot(his.x - my.x, his.y - my.y).toFixed(1)} ft, from the rim ${Math.hypot(CT.rimX - h.x, CT.rimY - h.y).toFixed(0)} ft, ${cv.width}x${cv.height}`);
    await fetch(`/shot?name=${q.get("to") ?? "cagestill"}/${n}`, { method: "POST", body: await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!))) }); break;
  }
  court.dispose?.();
}
document.title = "done";
