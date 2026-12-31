/**
 * Ten seasons of one franchise, one after another, on the old overalls or the new ones, set up the way the door sets up a new-look franchise.
 *   bun scripts/ratings-count.ts <nfl|nba> <old|new> <seed> [seasons]
 * One "Y" line a season and a "T" line for the ten. An error stops that franchise and says which season.
 */
import { readFileSync } from "node:fs";
import { forceArcade } from "../src/lib/rebuild/arcade";

const [sport, arm, seedArg, n] = process.argv.slice(2) as ["nfl" | "nba", "old" | "new", string, string?];
const seed = Number(seedArg), YEARS = Number(n || 10);
forceArcade(true);
const json = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const f1 = (x: number) => x.toFixed(1);
const tag = `${sport} ${arm} seed ${seed}`;
const totals: Record<string, number[]> = {};
const add = (k: string, v: number) => (totals[k] ??= []).push(v);
let year = 0;

async function football() {
  const { newSave, simWeek, standings, teamOverall, SEASON_OVER } = await import("../src/lib/rebuild/season");
  const { aiRosterUpkeep, capSheet } = await import("../src/lib/rebuild/office");
  const { simOffseason } = await import("../src/lib/rebuild/offseason");
  const { startSeasonGoals } = await import("../src/lib/rebuild/owner");
  const { KICK_BLOCKS } = await import("../src/lib/rebuild/kick-block");
  const pack = json(arm === "new" ? "nfl.v8.json" : "nfl.v7.json");
  const save = newSave(pack, 6, 0, seed);
  if (KICK_BLOCKS.on) save.blk = 1;
  save.goals2 = 1;
  startSeasonGoals(save);
  if ((save.ratings === 2) !== (arm === "new")) throw new Error(`ratings ${save.ratings} on the ${arm} pack`);
  const deals = new Set<string>();
  const note = () => {
    for (const x of save.tx) if (x.k === "trade") deals.add(JSON.stringify(x));
  };
  for (year = 1; year <= YEARS; year++) {
    let guard = 0;
    while (save.week < SEASON_OVER && guard++ < 40) {
      aiRosterUpkeep(save, -1);
      simWeek(save);
      note();
    }
    let pts = 0, games = 0;
    const per: Record<string, { py: number; ry: number; wy: number; sks: number }> = {};
    for (const g of save.schedule) {
      const box = save.box[g.id];
      if (!box || g.po) continue;
      games++;
      pts += box.team[0].pts + box.team[1].pts;
      for (const [id, l] of Object.entries(box.players)) {
        const p = (per[id] ??= { py: 0, ry: 0, wy: 0, sks: 0 });
        p.py += l.py ?? 0;
        p.ry += l.ry ?? 0;
        p.wy += l.wy ?? 0;
        p.sks += l.sks ?? 0;
      }
    }
    const top = (k: "py" | "ry" | "wy" | "sks") => Math.max(0, ...Object.values(per).map((p) => p[k]));
    const w = standings(save).map((r) => r.w);
    const ovr = save.teams.map((_, t) => teamOverall(save, t)).map((o) => (typeof o === "number" ? o : (o as { ovr: number }).ovr));
    const over = () => save.teams.filter((_, t) => capSheet(save, t).space < 0).length;
    const endOver = over();
    const played = save.season;
    simOffseason(save, { auto: true });
    note();
    const startOver = over();
    const rosters = save.teams.map((_, t) => capSheet(save, t).active);
    const v = { ppg: pts / (games * 2), best: Math.max(...w), worst: Math.min(...w), passYds: top("py"), rushYds: top("ry"), recYds: top("wy"), sacks: top("sks"), trades: [...deals].filter((d) => JSON.parse(d).s === played).length, overCapEnd: endOver, overCapStart: startOver, minRoster: Math.min(...rosters), teamHi: Math.max(...ovr), teamLo: Math.min(...ovr) };
    for (const [k, x] of Object.entries(v)) add(k, x);
    console.log(`Y ${tag} y${year} ${Object.entries(v).map(([k, x]) => `${k}=${f1(x)}`).join(" ")}`);
    if (save.off) throw new Error(`the offseason didn't finish: ${save.off.stage}`);
  }
}

async function basketball() {
  await import("../src/lib/rebuild/nba/wire");
  const { newSave, standings } = await import("../src/lib/rebuild/nba/league");
  const { simDay } = await import("../src/lib/rebuild/nba/season");
  const { simOffseason } = await import("../src/lib/rebuild/nba/offseason");
  const { setGoal } = await import("../src/lib/rebuild/nba/people");
  const { payroll } = await import("../src/lib/rebuild/nba/office");
  const { levels } = await import("../src/lib/rebuild/nba/cba");
  const pack = json(arm === "new" ? "nba.v2.json" : "nba.v1.json");
  const save = newSave(pack, { slot: 0, team: 0, seed, start: "opening" });
  save.goals2 = 1;
  setGoal(save);
  if (arm === "new") (save.blk2 = 1), process.env["NOFOULS"] || (save.ft2 = 1);
  save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
  if ((save.ratings === 2) !== (arm === "new")) throw new Error(`ratings ${save.ratings} on the ${arm} pack`);
  const deals = new Set<string>();
  const note = () => {
    for (const x of save.news) if (x.k === "trade") deals.add(JSON.stringify([x.s, x.d, x.t, x.x]));
  };
  for (year = 1; year <= YEARS; year++) {
    for (let i = 0; save.phase !== "off" && i < 500; i++) {
      simDay(save);
      note();
    }
    if (save.phase !== "off") throw new Error("the season didn't end");
    const played = save.season;
    const men = save.players.filter((p) => p.s.gp > 0);
    const pts = men.reduce((a, p) => a + p.s.pts, 0);
    const full = men.filter((p) => p.s.gp >= 58);
    const top = (f: (s: (typeof men)[number]["s"]) => number) => Math.max(0, ...full.map((p) => f(p.s)));
    const lead = { ptsLeader: top((s) => s.pts / s.gp), rebLeader: top((s) => (s.orb + s.drb) / s.gp), astLeader: top((s) => s.ast / s.gp), stlLeader: top((s) => s.stl / s.gp), blkLeader: top((s) => s.blk / s.gp), threes: Math.max(0, ...men.map((p) => p.s.tpm)) };
    const w = standings(save).map((r) => r.w);
    const perGame = (k: "blk" | "ftm" | "fta") => men.reduce((a, p) => a + p.s[k], 0) / (30 * 82);
    const g = men.find((p) => /Giannis Antetokounmpo/i.test(p.n))?.s;
    const team = { blk: perGame("blk"), ftm: perGame("ftm"), fta: perGame("fta") };
    const giannis = g ? { gGp: g.gp, gFtm: g.ftm / g.gp, gFta: g.fta / g.gp, gPts: g.pts / g.gp } : {};
    const second = () => save.teams.filter((_, t) => payroll(save, t) > levels(save.cap).apron2).length;
    const endOver = second();
    simOffseason(save);
    note();
    if (save.phase === "off") throw new Error(`the offseason didn't finish: ${save.off?.step}`);
    const rosters = save.teams.map((_, t) => save.players.filter((p) => p.t === t && p.r !== "tw").length);
    const v = { ppg: pts / (30 * 82), best: Math.max(...w), worst: Math.min(...w), ...lead, ...team, ...giannis, trades: [...deals].filter((d) => JSON.parse(d)[0] === played).length, secondApronEnd: endOver, secondApronStart: second(), minRoster: Math.min(...rosters), maxRoster: Math.max(...rosters) };
    for (const [k, x] of Object.entries(v)) add(k, x);
    console.log(`Y ${tag} y${year} ${Object.entries(v).map(([k, x]) => `${k}=${f1(x)}`).join(" ")}`);
  }
}

try {
  await (sport === "nfl" ? football() : basketball());
} catch (e) {
  console.log(`ERROR ${tag} season ${year}: ${String((e as Error)?.stack ?? e).split("\n").slice(0, 5).join(" / ")}`);
  process.exitCode = 1;
}
console.log(`T ${tag} seasons=${totals["ppg"]?.length ?? 0} ${Object.entries(totals).map(([k, x]) => `${k}=${f1(x.reduce((a, b) => a + b, 0) / x.length)}[${f1(Math.min(...x))}..${f1(Math.max(...x))}]`).join(" ")}`);
process.exit();
