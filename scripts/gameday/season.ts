// A season for one man of the open builder: whole career games by hand (the scripted thumb), his finishing at one level, everything else what he is at 25.
//   bun scripts/gameday/season.ts <POS> <level> <first game> <last game>        OLD=1: a man from before the open builder (none of the new rules)
import { readFileSync } from "node:fs";
const { HoopSim, toPlayer } = await import("@/lib/rebuild/nba/play/sim");
const { WholeThumb } = await import("@/lib/rebuild/nba/play/bot");
const { makeRng } = await import("@/lib/games/rng");
const data = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")), POS = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => data.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg).slice(0, 10).sort((a: any, b: any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const { CareerGame } = await import("@/lib/career/nba/engine/game"), { Thumb } = await import("@/lib/career/nba/engine/thumb"), { TABLES } = await import("@/lib/career/nba/engine/tables"), { FEEL } = await import("@/lib/career/nba/engine/attrs"), { toGame } = await import("@/lib/career/nba/engine/player") as any;
const me = (at: number) => { const pos = POS[at]!, t = (TABLES as any)[pos], b = t.starters[1].build; return { id: "me-test", first: "Test", last: "Player", num: "7", town: "Here", origin: "smalltown", sport: "nba", pos, age: 25, body: b.body, ceil: { ...b.ceil, [FEEL]: 99 }, now: { ...t.start(b, 25) }, look: { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: { arms: 1.1, waist: 9 }, tattoos: {} }, gear: { home: {} }, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 } as any; };
// (WITHOUT=gone,acc: those of ratings.ts's jobs switched off, to see what one is worth.)
{ const { FEEL: F } = (await import("@/lib/rebuild/nba/play/ratings")) as any; for (const k of (process.env["WITHOUT"] ?? "").split(",").filter(Boolean)) F[k] = Array.isArray(F[k]) ? F[k].map(() => 0) : 0; }
const [pos, lv, from, to] = [process.argv[2]!, Number(process.argv[3]), Number(process.argv[4]), Number(process.argv[5])];
const at = POS.indexOf(pos), S = { n: 0, pts: 0, fga: 0, fgm: 0, min: 0, us: 0, them: 0, best: 0 };
for (let sd = from; sd <= to; sd++) {
  const pl = me(at);
  if (!process.env["OLD"]) pl.open = true;
  for (const k of ["cls", "lay", "dnk", "pst", "str"]) (pl.now[k] = lv), (pl.ceil[k] = 99);
  const us = ros((sd * 7) % 30); us[at] = toGame(pl);
  const side = (t: number, roster: any) => ({ name: data.teams[t].ab, ab: data.teams[t].ab, c: data.teams[t].c, c2: data.teams[t].c2, ovr: 78, roster });
const game = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed: sd, player: pl, us: side(12, us), them: side(7, ros((sd * 7 + 11) % 30)), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 } as any, { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(sd + 5);
  let steps = 0;
  while (game.carry() && steps < 400000) {
    const t = new Thumb(game.hoop as any, rng, 0.7);
    for (;;) { t.press(); steps++; if (game.tick() || steps > 400000) break; }
    game.settle();
  }
  const b = (game as any).byHand; S.n++; S.pts += b.pts; S.fga += b.fga ?? 0; S.fgm += b.fgm ?? 0; S.min += (b.sec ?? 0) / 60; S.best = Math.max(S.best, b.pts);
  const sc = (game as any).score ?? (game.hoop as any)?.score ?? [0, 0]; S.us += sc[0]; S.them += sc[1];
}
console.log(JSON.stringify({ pos, lv, old: !!process.env["OLD"], without: process.env["WITHOUT"] ?? "", fine: Object.fromEntries(["hnd", "acc", "swb", "tp", "mid", "vsn"].map((k) => [k, Math.round((me(at).now as any)[k])])), ...S }));
