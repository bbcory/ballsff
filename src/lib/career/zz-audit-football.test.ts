/**
 * Temporary audit: football details that break real sport. Career (high school, college, pro) and the franchise league.
 * It asserts nothing about the findings: every result is a line starting "AUDIT ". Jersey numbers are left out on purpose.
 *
 *   vitest run src/lib/career/zz-audit-football.test.ts     (from the repo root; reads public/)
 *
 * Time: rosters and ties are seconds, the franchise part a few minutes, careers stop themselves after CAREER_BUDGET_MS.
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, it, vi } from "vitest";
import { newSave, playoffSeeds, simWeek, standings, SEASON_OVER } from "@/lib/rebuild/season";
import { simOffseason } from "@/lib/rebuild/offseason";
import { loadPack } from "@/lib/rebuild/store";
import { act, beforeGame, newCareer, reply, simGame, type Kit } from "./core";
import { loadKit } from "./kit";
import { loadPacks } from "./tale/packs";
import { makeRoster } from "./nfl/world/roster";
import { testPlayer } from "./nfl/world/testkit";
import { collegeSchedule } from "./nfl/world/league";
import { simCareerGame } from "./nfl/world/sim";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));

const CAREER_BUDGET_MS = 7 * 60_000;
const CAREERS = 16;

beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).replace(/^https?:\/\/[^/]+/, "").split("?")[0], "utf8")) }));
});

// ---------------------------------------------------------------- counting

const C: Record<string, number> = {};
const EX: Record<string, string[]> = {};
const n = (k: string, by = 1) => (C[k] = (C[k] ?? 0) + by);
const hit = (k: string, ex?: string) => {
  n(k);
  if (ex && (EX[k] ??= []).length < 4) EX[k]!.push(ex);
};
const say = (s: string) => process.stdout.write(`AUDIT ${s}\n`);
const printed: Record<string, number> = {};
/** Prints every count that changed since the last time, with a few examples. */
function flush(section: string) {
  say(`---- ${section}`);
  for (const k of Object.keys(C).sort()) {
    if (printed[k] === C[k]) continue;
    printed[k] = C[k]!;
    say(`${k} = ${C[k]}${EX[k] ? `   e.g. ${EX[k]!.join("  ||  ")}` : ""}`);
  }
}
afterAll(() => flush("final"));

// ---------------------------------------------------------------- box scores

type Line = { stats: Record<string, number>; name: string; pos: string };
const sum = (ls: Line[], key: string) => ls.reduce((t, l) => t + (l.stats[key] ?? 0), 0);
/** Career box (contract keys): points made by players, passing = receiving, thrown interceptions = caught ones. */
function checkBox(tag: string, box: { us: Line[]; them: Line[] }, score: [number, number]) {
  for (const [side, other, pts] of [["us", "them", score[0]], ["them", "us", score[1]]] as const) {
    const ls = box[side];
    n(`${tag}.box.sides`);
    const made = 6 * (sum(ls, "rtd") + sum(ls, "rectd") + sum(ls, "dtd")) + 3 * sum(ls, "fgm") + sum(ls, "xpm");
    const d = pts - made;
    // (A safety is 2 and two-point tries are 2: small gaps upward can be honest. Players making more than the score never is.)
    if (d < 0) hit(`${tag}.box.playersScoreMoreThanTeam`, `${side} scored ${pts}, players make ${made}`);
    if (d >= 6) hit(`${tag}.box.sixOrMorePointsNobodyScored`, `${side} scored ${pts}, players make ${made}`);
    if (sum(ls, "pyd") !== sum(ls, "recyd")) hit(`${tag}.box.passYardsNotReceivingYards`, `${sum(ls, "pyd")} vs ${sum(ls, "recyd")}`);
    if (sum(ls, "cmp") !== sum(ls, "rec")) hit(`${tag}.box.completionsNotCatches`, `${sum(ls, "cmp")} vs ${sum(ls, "rec")}`);
    if (sum(ls, "ptd") !== sum(ls, "rectd")) hit(`${tag}.box.passTdNotReceivingTd`, `${sum(ls, "ptd")} vs ${sum(ls, "rectd")}`);
    if (sum(ls, "int") !== sum(box[other], "dint")) hit(`${tag}.box.interceptionsMismatch`, `thrown ${sum(ls, "int")}, caught ${sum(box[other], "dint")}`);
    for (const l of ls) {
      if ((l.stats.cmp ?? 0) > (l.stats.att ?? 0)) hit(`${tag}.box.moreCompletionsThanThrows`, `${l.name} ${l.stats.cmp}/${l.stats.att}`);
      if (l.stats.rectd && !l.stats.rec) hit(`${tag}.box.tdCatchWithoutCatch`, l.name);
      if (l.stats.rtd && !l.stats.car) hit(`${tag}.box.rushTdWithoutCarry`, `${l.name} ${l.pos}`);
    }
  }
}

// ---------------------------------------------------------------- made-up rosters and the college schedule

describe("made-up rosters and schedules", () => {
  it("rosters", { timeout: 300_000 }, () => {
    for (let seed = 1; seed <= 150; seed++)
      for (const [level, str] of [["hs", 52], ["college", 68]] as const) {
        const r = makeRoster(seed * 977, `T${seed}`, str, level, 2027);
        n(`${level}.teams`);
        const names = new Set<string>();
        let dup = false;
        for (const p of r) {
          n(`${level}.players`);
          if (names.has(p.n)) {
            dup = true;
            hit(`${level}.sameNameTwiceOnATeam.players`, p.n);
          }
          names.add(p.n);
          n(`${level}.classExp${p.exp}.age${p.age}`);
          if (level === "hs" && (p.p === "OT" || p.p === "IOL" || p.p === "IDL")) {
            n("hs.linemen");
            if (p.ht >= 78) n("hs.linemen.6ft6orTaller");
            if (p.wt >= 290) n("hs.linemen.290lbOrMore");
          }
        }
        if (dup) n(`${level}.teamsWithASameName`);
      }
    for (let seed = 1; seed <= 20; seed++) {
      const g: Record<string, { n: number; h: number; vs: string[] }> = {};
      for (const week of collegeSchedule(seed * 31, 2027 + (seed % 4)))
        for (const [h, a] of week) {
          const H = (g[h] ??= { n: 0, h: 0, vs: [] }), A = (g[a] ??= { n: 0, h: 0, vs: [] });
          H.n++; H.h++; A.n++; H.vs.push(a); A.vs.push(h);
        }
      for (const [ab, x] of Object.entries(g)) {
        n("college.schedule.teamSeasons");
        if (x.n < 12) n("college.schedule.fewerThan12Games");
        if (x.h <= 3 || x.h >= x.n - 2) hit("college.schedule.3orFewerHomeOr2orFewerAway", `${ab} ${x.h} home of ${x.n}`);
        if (new Set(x.vs).size < x.vs.length) hit("college.schedule.sameOpponentTwiceInRegularSeason", `${ab}: ${x.vs.join(",")}`);
      }
    }
    flush("rosters and schedules");
  });

  it("simmed games that end level", { timeout: 300_000 }, async () => {
    await loadKit("nfl");
    for (let i = 0; i < 1500; i++)
      for (const level of ["hs", "college", "pro"] as const) {
        const str = level === "hs" ? 52 : level === "college" ? 68 : 78;
        const us = makeRoster(i + 1, "us", str, level, 2027), them = makeRoster(i + 9999, "them", str, level, 2027);
        const r = simCareerGame({ sport: "nfl", mode: "sim", level, seed: i * 7919, player: testPlayer("WR", 65), us: { name: "A", ab: "A", c: "", c2: "", ovr: str, roster: us }, them: { name: "B", ab: "B", c: "", c2: "", ovr: str, roster: them }, home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60, ...(level === "pro" ? { big: true, stakes: "Championship game" } : {}) });
        n(`${level}.simmed.games`);
        if (r.score[0] === r.score[1]) hit(`${level}.simmed.tie`, `${r.score.join("-")} said: ${r.moments.map((m) => m.text).join(" / ")}`);
        if (i < 400 && r.box) checkBox(`${level}.simmed`, r.box as never, r.score);
      }
    flush("simmed games");
  });
});

// ---------------------------------------------------------------- the franchise league

describe("franchise league", () => {
  it("three seeds, three seasons", { timeout: 600_000 }, async () => {
    const pack = await loadPack();
    const stop = Date.now() + 4 * 60_000;
    for (let seed = 1; seed <= 3 && Date.now() < stop; seed++) {
      const save: any = newSave(pack, 0, 0, seed * 101);
      save.team = -1;
      for (let season = 0; season < 3 && Date.now() < stop; season++) {
        const year = save.season;
        while (save.week < SEASON_OVER) {
          const hurt = new Set<string>(save.players.filter((p: any) => p.inj && p.inj.w > 0).map((p: any) => p.id));
          const games = simWeek(save);
          if (!games.length) break;
          for (const g of games) {
            const b = save.box[g.id];
            if (!b) continue;
            n("franchise.games");
            for (const side of [0, 1]) {
              const ids = Object.keys(b.players).filter((id) => b.side[id] === side);
              const s = (k: string) => ids.reduce((t, id) => t + (b.players[id][k] ?? 0), 0);
              const pts = side === 0 ? g.hs! : g.as!;
              const made = 6 * (s("rtd") + s("wtd") + s("dtd")) + 3 * s("fgm") + s("xpm");
              n("franchise.box.sides");
              if (pts < made) hit("franchise.box.playersScoreMoreThanTeam", `${g.id} ${pts} vs ${made}`);
              if (pts - made >= 6) hit("franchise.box.sixOrMorePointsNobodyScored", `${g.id} ${pts} vs ${made}`);
              if (s("py") !== s("wy")) hit("franchise.box.passYardsNotReceivingYards", `${g.id} ${s("py")} vs ${s("wy")}`);
              if (s("pc") !== s("rc")) hit("franchise.box.completionsNotCatches", `${g.id} ${s("pc")} vs ${s("rc")}`);
            }
            for (const id of Object.keys(b.players)) if (hurt.has(id)) hit("franchise.hurtPlayerInBoxScore", `${g.id} ${id}`);
          }
        }
        const rows = standings(save);
        const w = rows.reduce((t, r) => t + r.w, 0), l = rows.reduce((t, r) => t + r.l, 0);
        n("franchise.seasons");
        if (w !== l) hit("franchise.standings.winsNotLosses", `${year}: ${w} vs ${l}`);
        for (const r of rows) if (r.w + r.l + r.ties !== 17) hit("franchise.standings.not17Games", `${save.teams[r.t].ab} ${r.w}-${r.l}-${r.ties}`);
        const reg = save.schedule.filter((g: any) => !g.po && g.week <= 18 && String(g.id).startsWith(String(year)));
        save.teams.forEach((tm: any, t: number) => {
          const mine = reg.filter((g: any) => g.h === t || g.a === t);
          if (!mine.length) return;
          const home = mine.filter((g: any) => g.h === t).length;
          n("franchise.schedule.teamSeasons");
          if (home < 8 || home > 9) hit("franchise.schedule.homeNot8or9", `${tm.ab} ${year}: ${home}`);
          const vs: Record<number, number> = {};
          for (const g of mine) vs[g.h === t ? g.a : g.h] = (vs[g.h === t ? g.a : g.h] ?? 0) + 1;
          for (const [o, c] of Object.entries(vs)) if (c > 1 && save.teams[+o].div + save.teams[+o].conf !== tm.div + tm.conf) hit("franchise.schedule.nonDivisionOpponentTwice", `${tm.ab} v ${save.teams[+o].ab} ${year}`);
          const roster = save.players.filter((p: any) => p.t === t);
          n("franchise.rosters");
          const names = roster.map((p: any) => p.n);
          if (new Set(names).size < names.length) hit("franchise.sameNameTwiceOnATeam", names.find((x: string, i: number) => names.indexOf(x) !== i));
          const of = (pos: string) => roster.filter((p: any) => p.p === pos && p.st === "act").length;
          if (of("QB") < 2) hit("franchise.roster.fewerThan2QB", `${tm.ab} ${year}: ${of("QB")}`);
          if (of("QB") > 4) hit("franchise.roster.moreThan4QB", `${tm.ab} ${year}: ${of("QB")}`);
          if (of("K") !== 1) hit("franchise.roster.kickersNotOne", `${tm.ab} ${year}: ${of("K")}`);
          if (of("P") !== 1) hit("franchise.roster.puntersNotOne", `${tm.ab} ${year}: ${of("P")}`);
        });
        simOffseason(save, { auto: true });
        for (const p of save.players) {
          if (p.exp === 0 && (p.age < 20 || p.age > 26)) hit("franchise.rookieAgeOdd", `${p.n} ${p.p} ${p.age}`);
          if (p.age > 42) hit("franchise.over42", `${p.n} ${p.p} ${p.age}`);
          const skill = ["QB", "RB", "WR", "CB", "S"].includes(p.p);
          if ((skill && p.wt > 270) || (["OT", "IOL", "IDL"].includes(p.p) && p.wt < 250)) hit("franchise.weightWrongForPosition", `${p.n} ${p.p} ${p.ht}in ${p.wt}lb`);
        }
        const all = save.players.map((p: any) => p.n);
        n("franchise.league.sameNamePairs", all.length - new Set(all).size);
      }
      flush(`franchise seed ${seed}`);
    }
  });
});

// ---------------------------------------------------------------- careers

const POS = ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] as const;
const body = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };

function career(k: Kit, pos: (typeof POS)[number], seed: number, stop: number) {
  const t = k.engine.tables[pos]!;
  let s = newCareer(k, "nfl", 0, { first: "Test", last: "Player", num: "7", town: "Mill Creek", origin: "bluechip", build: t.starters[0]!.build, look: body as never, gear: {} }, 2026, seed, 0, true);
  s = { ...s, storyMode: "full" };
  let seasonsPro = 0, lastGame: { won: boolean; tie: boolean } | null = null;
  let prev: { ab: string; year: number; names: string[]; young: string[] } | null = null;
  const seen = new Set<string>();
  const readScenes = (i: number) => {
    for (let j = 0; j < 60 && s.story.queue.length; j++) {
      const q: any = s.story.queue[0]!;
      if (!seen.has(q.id)) {
        seen.add(q.id);
        n("career.scenes");
        const text = JSON.stringify(q);
        if (lastGame && !lastGame.won && /\b(you won|we won|great win|big win|after that win|won the game|nice win)\b/i.test(text)) hit(`career.sceneSaysWonAfterA${lastGame.tie ? "Tie" : "Loss"}`, `${q.id}: ${text.slice(0, 300)}`);
        if (lastGame?.won && /\b(you lost|we lost|tough loss|that loss|lost the game)\b/i.test(text)) hit("career.sceneSaysLostAfterAWin", `${q.id}: ${text.slice(0, 300)}`);
      }
      s = reply(k, s, q.id, q.choices?.[(seed + i + j) % q.choices.length]?.id);
    }
  };
  for (let i = 0; i < 700 && seasonsPro < 3 && Date.now() < stop; i++) {
    readScenes(i);
    const w: any = s.world;
    if (w.stage === "retired") break;
    if (w.stage === "college" && w.col) {
      const col = w.col, year = col.run.year;
      if (!prev || prev.year !== year || prev.ab !== col.ab) {
        n("career.college.seasons");
        const names: string[] = col.roster.map((x: any) => x.n);
        if (new Set(names).size < names.length) hit("career.college.sameNameTwiceOnHisTeam", `${col.ab} ${year}`);
        if (prev && prev.ab === col.ab) {
          n("career.college.teammatesWhoShouldReturn", prev.young.length);
          n("career.college.teammatesWhoDidReturn", prev.young.filter((x) => names.includes(x)).length);
        }
        const rival = col.roster.find((x: any) => x.id === col.rival);
        if (rival && col.years >= 1 && rival.exp === 0) hit("career.college.rivalOfHisClassIsAFreshmanAgain", `${rival.n}, his year ${col.years + 1} at ${col.ab}`);
        prev = { ab: col.ab, year, names, young: col.roster.filter((x: any) => x.exp < 3 && x.id !== col.rival).map((x: any) => x.n) };
      }
      const rec = col.table[col.ab];
      const done = col.run.games.filter((g: any) => g.res);
      if (rec && col.phase === "season" && done.length) {
        const wins = done.filter((g: any) => g.res.won).length;
        if (rec.w !== wins || rec.l !== done.length - wins) hit("career.college.standingsDisagreeWithHisRecord", `table ${rec.w}-${rec.l}, schedule ${wins}-${done.length - wins}`);
      }
    }
    const todo: any = k.world.now(s.world, s.player).todos[0];
    if (!todo) {
      hit("career.stuckNoNextThing", `${w.stage}`);
      break;
    }
    if (todo.kind === "game") {
      const level = w.stage === "hs" ? "hs" : w.stage === "pro" ? "pro" : "college";
      const wk = level === "pro" ? w.pro.league.week : 0;
      s = beforeGame(k, s, todo.id);
      readScenes(i);
      const out = simGame(k, s, todo.id, { show: true, earn: true });
      s = out.save;
      const r = out.result;
      const tie = r.score[0] === r.score[1];
      lastGame = { won: r.won, tie };
      n(`career.${level}.games`);
      if (tie) hit(`career.${level}${wk >= 19 ? ".playoff" : ""}.tie`, `${todo.title} ${r.score.join("-")}: ${out.facts.map((f) => f.t).filter(Boolean).join(" | ")}`);
      if (r.injury) n(`career.${level}.injuries`);
      const after: any = s.world;
      if (level === "hs" && r.injury) {
        const next = k.world.now(s.world, s.player).todos.find((x) => x.kind === "game");
        if (next) hit("career.hs.hurtButPlaysTheNextGame", `${r.injury.what}, out ${r.injury.weeks} -> ${next.title}`);
      }
      if (level === "pro" && after.pro) {
        const lg = after.pro.league;
        const me = lg.players.find((x: any) => x.id.startsWith("me-"));
        if (me?.inj && !r.injury) hit("career.pro.hurtWithoutBeingTold", `${me.inj.t}, ${me.inj.w} weeks, after ${todo.title}`);
        if (wk === 18 && lg.week === 19) {
          n("career.pro.playoffFieldsChecked");
          const should = Object.values(playoffSeeds(lg)).flatMap((x: any) => x.slice(1, 7)).sort().join(",");
          const are = lg.schedule.filter((g: any) => g.po === 1).flatMap((g: any) => [g.h, g.a]).sort().join(",");
          if (should !== are) hit("career.pro.playoffFieldDoesNotMatchStandings", `season ${lg.season}: should be ${should}, is ${are}`);
        }
      }
      if (r.box) checkBox(`career.${level}`, r.box as never, r.score);
      for (const f of out.facts) {
        const txt = String(f.t ?? "");
        if (/^Beat /.test(txt) && !r.won) hit("career.messageSaysBeatButDidNot", `${txt} (${r.score.join("-")})`);
        if (/^Lost to /.test(txt) && (r.won || tie)) hit("career.messageSaysLostButDidNot", `${txt} (${r.score.join("-")})`);
      }
      readScenes(i);
    } else {
      const opts = (todo.options ?? []).filter((x: any) => !x.locked);
      const has = (id: string) => opts.find((x: any) => x.id === id);
      // Odd seeds transfer once (the rival check), everybody declares after three years.
      const pick = todo.id === "c:next" ? ((w.col.years >= 3 ? has("declare") : seed % 2 && !w.col.transfers ? has("portal") : has("stay")) ?? has("stay") ?? opts[0]) : todo.id === "c:portal-pick" ? opts[0] : opts[(seed + i) % Math.max(1, opts.length)];
      if (todo.id === "p:season-end") seasonsPro++;
      s = act(k, s, todo.id, { ...(pick ? { option: pick.id } : {}), score: 70 }, { show: true }).save;
    }
  }
  n("career.careers");
  n("career.proSeasons", seasonsPro);
  return seasonsPro;
}

describe("careers", () => {
  it("as many as fit in the time", { timeout: CAREER_BUDGET_MS + 240_000 }, async () => {
    const kit = (await loadKit("nfl"))!;
    const k: Kit = { ...kit, tale: await loadPacks("nfl") };
    const stop = Date.now() + CAREER_BUDGET_MS;
    for (let c = 0; c < CAREERS && Date.now() < stop; c++) {
      const pos = POS[c % POS.length]!;
      try {
        const pro = career(k, pos, 55433 + c * 1013, Math.min(stop, Date.now() + 90_000));
        say(`career ${c} ${pos} done, pro seasons ${pro}`);
      } catch (e) {
        hit("career.crashed", `career ${c} ${pos}: ${String((e as Error)?.stack ?? e).slice(0, 400)}`);
      }
      flush(`after career ${c}`);
    }
  });
});
