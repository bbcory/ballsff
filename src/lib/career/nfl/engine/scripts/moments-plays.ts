/** What a back, a receiver or a tight end gets to do in "Just the moments", over many games: bun src/lib/career/nfl/engine/scripts/moments-plays.ts [games=200] [skill=0.7] */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { CareerPlayer, FootballPos, GameAsk } from "../../../contract";
import { autoDown } from "../auto";
import { CareerSession } from "../session";
import { tables } from "../tables";

const [games = 200, skill = 0.7] = process.argv.slice(2).map(Number);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3), T = tables();
const player = (pos: FootballPos): CareerPlayer => {
  const b = T[pos].starters[0]!.build;
  return {
    id: "me-1", first: "Test", last: "Player", num: "7", town: "", origin: "", sport: "nfl", pos, age: 24, body: b.body, ceil: b.ceil, now: T[pos].start(b, 24), part: {}, points: 0, breaks: 0,
    look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} },
    gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10,
  };
};
const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111111", c2: "#eeeeee", ovr: 80, roster: rosterOf(save, t) });
for (const arcade of [true, false])
  for (const pos of ["WR", "TE", "RB"] as FootballPos[]) {
    const n: Record<string, number> = {};
    const add = (k: string, by = 1) => (n[k] = (n[k] ?? 0) + by);
    let none = 0, won = 0;
    for (let g = 0; g < games; g++) {
      const seed = 1000 + g * 17, a: GameAsk = { sport: "nfl", mode: "moments", level: "pro", seed, player: player(pos), us: side(6), them: side(20 + (g % 8)), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 };
      const s = new CareerSession(a), thumb = makeRng(seed + 99);
      if (arcade) s.arcade = [0, 0];
      let his = 0;
      for (let b = s.next(), i = 0; b && i < 60; b = s.next(), i++) {
        const sim = b.down.sim, me = sim.byId.get("me-1")!, p = sim.o.play, route = (sim.routes as Record<string, unknown>)[me.role];
        const what = p.run?.carrier === me.role ? "carries it" : p.kind === "run" ? "blocks a run" : route ? "runs a route" : "stays in";
        add(what), add("plays");
        if (what === "carries it" || what === "runs a route") his++;
        s.done(autoDown(b.down, skill, thumb));
      }
      const r = s.result();
      if (!his) none++;
      won += +r.won;
      for (const k of ["tgt", "rec", "recyd", "car", "ryd"]) add(k, r.stats[k] ?? 0);
    }
    const pc = (k: string) => `${((100 * (n[k] ?? 0)) / n["plays"]!).toFixed(1)}%`, per = (k: string) => ((n[k] ?? 0) / games).toFixed(1);
    console.log(`arcade ${arcade ? "on " : "off"} ${pos}: ${per("plays")} plays a game | route ${pc("runs a route")}, carries ${pc("carries it")}, blocks a run ${pc("blocks a run")}, stays in ${pc("stays in")} | games with nothing for him ${none} | targets ${per("tgt")}, catches ${per("rec")}, yards ${per("recyd")}, runs ${per("car")} for ${per("ryd")} | won ${((100 * won) / games).toFixed(0)}%`);
  }
