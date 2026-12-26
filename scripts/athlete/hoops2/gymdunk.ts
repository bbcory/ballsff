// Five on five in the Old Gym: a dunk and the two seconds after it (&mate=1: a teammate's, not his own), from the game's own camera at 844 by 390: hoops2/gymdunk.html?team=0&save=gymdunk/0 (team=1: he is dunked on)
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
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), team = num("team", 0), AT = [0.1, 0.35, 0.6, 0.85, 1.1, 1.4, 1.7, 2];
setParkCourt("gym", false);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const [a, b] = [PARK_TEAMS[1]!, PARK_TEAMS[3]!], W = 844, H = 390, kit = (t: Any, ab: string) => ({ c: t.c, c2: t.c2, ab, city: t.name, name: t.name }), kits = [kit(a, "YOU"), kit(b, "GYM")] as Any;
const five = (i: number, j: number, tag: string) => [...PARK_TEAMS[i]!.players, ...PARK_TEAMS[j]!.players.slice(0, 2)].map((p) => ({ ...p, id: tag + p.id }));
const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H, 1);
const game = new ParkGame({ seed: num("seed", 5), squad: five(1, 2, "a"), seats: [], foe: b.id, gym: { them: five(3, 4, "b") } } as Any), sim = game.sim as Any;
const out = Object.assign(document.createElement("canvas"), { width: W * 2, height: H * 4 }), x = out.getContext("2d")!; x.font = "16px sans-serif"; x.fillStyle = "#fff"; let seen = 0, at = -1, who = -1, i = 0, nth = 0, down = -1, turned = -1, plays = -1, went = false, over = -1; const me = () => (sim.ents.find((e: Any) => e.team === 0 && e.i === sim.handler()?.i) ?? sim.ents.find((e: Any) => e.team === 0)).i;
for (let k = 0; k < 60 * 300 && i < AT.length; k++) {
  game.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
  for (const ev of fresh) if (at < 0 && ev.k === "make" && ev.kind === "dunk" && sim.ents[ev.e].team === team && sim.n > 200 && ++nth > num("skip", 0)) (at = sim.n), (who = ev.e);
  const t = at < 0 ? -1 : (sim.n - at) / 60, take = at >= 0 && t >= AT[i]!; court.frame(sim, kits, 1 / 60, at >= 0 && t < 3 && !q.has("mate") && team === 0 ? who : me(), take || k < 3 || at >= 0);
  if (at < 0) continue; if (down < 0 && court.rigs[who].root.position.y < 0.05) down = t; if (court.turnAt) went = true; if (turned < 0 && went && !court.turnAt) turned = t; if (plays < 0 && sim.ball.state === "held" && sim.handler()?.team !== team && t > 0.8) plays = t; if (over < 0 && plays >= 0 && (sim.handler()?.y ?? 99) < 47) over = t;
  if (!take) continue; x.drawImage(cv, (i % 2) * W, Math.floor(i / 2) * H, W, H); x.fillText(`${t.toFixed(2)} s after the basket`, (i % 2) * W + 8, Math.floor(i / 2) * H + H - 12); i++;
}
console.log(`done says: dunk by ${team ? "them" : "you"}: he is down at ${down.toFixed(2)}, the camera is round at ${turned.toFixed(2)}, somebody plays the ball at ${plays.toFixed(2)}, over half court at ${over.toFixed(2)}`);
await fetch(`/shot?name=${q.get("save") ?? "gymdunk/0"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
