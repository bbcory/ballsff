/**
 * Temporary audit: made-up basketball details that break real sports. It never fails on a finding; it prints them,
 * one per line, starting "AUDIT ". Run alone from the repo root (about 12 minutes at most):
 *   bun x vitest run src/lib/career/zz-audit-hoops.test.ts
 * "AUDIT <part> <check> = <count> | examples". Read each count against the "games"/"teams"/"seasons" totals of its part.
 */
import { readFileSync } from "node:fs";
import { beforeAll, it, vi } from "vitest";
import type { CareerSave } from "./contract";
import { newCareer, reply, act, beforeGame, askFor, finishGame, type Kit } from "./core";
import { loadKit } from "./kit";
import { loadPacks } from "./tale/packs";
import { weekPairs } from "./nba/world/college";
import { schoolRoster } from "./nba/world/people";
import { boxOf, sidesOf, LEVELS } from "./nba/world/sim";
import { SCHOOLS, CONFS } from "./nba/world/schools";
import { NGameSim } from "@/lib/rebuild/nba/engine";
import { BX } from "@/lib/rebuild/nba/types";
import "@/lib/rebuild/nba/wire";
import { newSave, setupGame, standings } from "@/lib/rebuild/nba/league";
import { simDay, todays } from "@/lib/rebuild/nba/season";
import { simOffseason } from "@/lib/rebuild/nba/offseason";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));
const json = (f: string) => JSON.parse(readFileSync("public" + f, "utf8"));
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => json(String(u).replace(/^https?:\/\/[^/]+/, "").split("?")[0]!) }));
});

function book(part: string) {
  const C: Record<string, number> = {};
  const EX: Record<string, string[]> = {};
  const n = (k: string, by = 1) => (C[k] = (C[k] ?? 0) + by);
  const hit = (k: string, ex?: string) => {
    n(k);
    const list = (EX[k] ??= []);
    if (ex && list.length < 4) list.push(ex);
  };
  const print = () => {
    for (const k of Object.keys(C).sort()) console.log(`AUDIT ${part} ${k} = ${Math.round(C[k]! * 10) / 10}${EX[k]?.length ? " | " + EX[k]!.join(" || ") : ""}`);
  };
  return { n, hit, print };
}
type Book = ReturnType<typeof book>;
const last = (s: string) => s.split(" ").slice(1).join(" ");

/** Names, positions, heights and weights on one team. */
function rosterCheck(b: Book, tag: string, ros: any[]) {
  b.n(tag + " teams");
  const names = ros.map((r) => r.n);
  if (new Set(names).size < names.length) b.hit(tag + " two of the same full name", names.filter((x, i) => names.indexOf(x) !== i).join());
  const ls = names.map(last);
  if (new Set(ls).size < ls.length) b.hit(tag + " two of the same surname", names.filter((x) => ls.filter((y) => y === last(x)).length > 1).join(", "));
  const cnt: Record<string, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
  for (const r of ros) cnt[r.p] = (cnt[r.p] ?? 0) + 1;
  if (Object.values(cnt).some((v) => v === 0)) b.hit(tag + " a position with nobody", JSON.stringify(cnt));
  if (Math.max(...Object.values(cnt)) >= 5) b.hit(tag + " five or more at one position", JSON.stringify(cnt));
  const lim: any = { PG: [68, 79], SG: [71, 81], SF: [73, 83], PF: [75, 85], C: [77, 89] };
  for (const r of ros) {
    b.n(tag + " players");
    if (r.ht && (r.ht < lim[r.p][0] || r.ht > lim[r.p][1])) b.hit(tag + " odd height " + r.p, `${r.n} ${r.ht}in`);
    if (r.wt && (r.wt < 150 || r.wt > 300 || r.wt / r.ht < 2.2 || r.wt / r.ht > 3.5)) b.hit(tag + " odd weight", `${r.n} ${r.p} ${r.ht}in ${r.wt}lb`);
  }
}

/** One engine box score. */
function boxCheck(b: Book, lv: "hs" | "college" | "pro", box: any) {
  const full = LEVELS[lv].mins + 5 * box.ot;
  for (const [lines, score] of [[box.hl, box.hs], [box.al, box.as]] as [number[][], number][]) {
    b.n(`box ${lv} team nights`);
    const sum = (j: number) => lines.reduce((a, x) => a + x[j]!, 0);
    if (sum(BX.pts) !== score) b.hit(`box ${lv} players' points differ from team score`, `${sum(BX.pts)} vs ${score}`);
    if (Math.abs(sum(BX.min) - 5 * full) > 3) b.hit(`box ${lv} team minutes wrong`, `${sum(BX.min).toFixed(1)} vs ${5 * full}`);
    if (sum(BX.ast) > sum(BX.fgm)) b.hit(`box ${lv} more assists than baskets`);
    for (const x of lines) {
      if (x[BX.min]! > full + 0.5) b.hit(`box ${lv} player over game length`, `${x[BX.min]} of ${full}`);
      if (x[BX.fgm]! > x[BX.fga]! || x[BX.tpm]! > x[BX.tpa]! || x[BX.ftm]! > x[BX.fta]! || x[BX.tpm]! > x[BX.fgm]!) b.hit(`box ${lv} made more than tried`);
      if (x[BX.pts]! !== 2 * x[BX.fgm]! + x[BX.tpm]! + x[BX.ftm]!) b.hit(`box ${lv} points do not add up from shots`);
      if (lv !== "pro" && x[BX.pf]! >= 6) b.hit(`box ${lv} player with 6 fouls (school fouls out at 5)`, `${x[BX.pf]} fouls`);
    }
    const top = Math.max(...lines.map((x) => x[BX.pts]!));
    if (top >= score * 0.6) b.hit(`box ${lv} one man 60%+ of the points`, `${top} of ${score}`);
    if (top >= (lv === "pro" ? 55 : 45)) b.hit(`box ${lv} huge scoring night`, `${top} of ${score}`);
    b.n(`box ${lv} sum pts`, score);
    b.n(`box ${lv} sum reb`, sum(BX.orb) + sum(BX.drb));
    b.n(`box ${lv} sum ast`, sum(BX.ast));
  }
  if (box.hs === box.as) b.hit(`box ${lv} tie`);
  if (box.ot) b.n(`box ${lv} overtime games`);
}

it("college rosters and schedules", { timeout: 120_000 }, () => {
  const b = book("school");
  console.log("AUDIT school conference sizes " + CONFS.map((c, k) => `${c.short}:${SCHOOLS.filter((s) => s.conf === k).length}`).join(" "));
  for (const seed of [1, 99, 5555]) {
    for (const season of [2027, 2028, 2029, 2031]) {
      for (const s of SCHOOLS) rosterCheck(b, "college roster", schoolRoster(seed, s.i, season));
      const w: any = { seed, season };
      const sch: { opp: number; home: boolean; wk: number }[][] = SCHOOLS.map(() => []);
      for (let wk = 1; wk <= 15; wk++)
        for (const slot of [0, 1])
          for (const [h, a] of weekPairs(w, wk, slot)) {
            sch[h]!.push({ opp: a, home: true, wk });
            sch[a]!.push({ opp: h, home: false, wk });
          }
      sch.forEach((g, i) => {
        const name = SCHOOLS[i]!.name;
        b.n("schedule team-seasons");
        b.n("schedule games total", g.length);
        const h = g.filter((x) => x.home).length;
        if (g.length < 28) b.hit("schedule under 28 games", `${name} ${g.length}`);
        if (h / g.length <= 0.33 || h / g.length >= 0.67) b.hit("schedule home/away lopsided", `${name} ${h} home ${g.length - h} away`);
        for (let k = 1; k < g.length; k++)
          if (g[k]!.opp === g[k - 1]!.opp) {
            b.hit("schedule same opponent twice running", `${season} ${name} vs ${SCHOOLS[g[k]!.opp]!.name}, weeks ${g[k - 1]!.wk} and ${g[k]!.wk}`);
            break;
          }
        const ct = new Map<number, number>();
        for (const x of g) ct.set(x.opp, (ct.get(x.opp) ?? 0) + 1);
        const three = [...ct].find((x) => x[1] >= 3);
        if (three) b.hit("schedule same opponent 3+ times", `${name} vs ${SCHOOLS[three[0]]!.name} x${three[1]}`);
        for (const [o, c] of ct)
          if (c === 2) {
            const at = g.filter((x) => x.opp === o).map((x) => x.home);
            if (at[0] === at[1]) {
              b.hit("schedule both meetings in the same gym", `${name} vs ${SCHOOLS[o]!.name}`);
              break;
            }
          }
      });
    }
  }
  b.print();
});

it("basketball careers", { timeout: 420_000 }, async () => {
  const b = book("career");
  const kit = (await loadKit("nba"))!;
  const k: Kit = { ...kit, tale: await loadPacks("nba") };
  const POS = ["PG", "SG", "SF", "PF", "C"] as const;
  const t0 = Date.now();
  const spent = () => Date.now() - t0;
  for (let i = 0; i < 25 && spent() < 330_000; i++) {
    const t = k.engine.tables[POS[i % 5]!]!;
    const body = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
    let s: CareerSave = newCareer(k, "nba", 0, { first: "Test", last: "Player", num: "7", town: ["Mill Creek, OH", "Union, TX", "Reno, NV"][i % 3]!, origin: ["bluechip", "smalltown", "latebloomer", "coachkid"][i % 4]!, build: t.starters[i % t.starters.length]!.build, look: body as never, gear: {} }, 2026, 1000 + i * 7919, 0, i % 4 === 3);
    s = { ...s, storyMode: "full" };
    b.n("careers started");
    const seen = new Set<string>();
    const started = spent();
    try {
      for (let guard = 0; guard < 900 && spent() < 340_000 && spent() - started < 60_000; guard++) {
        for (let q = 0; q < 40 && s.story.queue.length; q++) {
          const sc: any = s.story.queue[0];
          s = reply(k, s, sc.id, sc.choices?.[0]?.id);
        }
        let w: any = s.world;
        if (w.stage === "retired" || (w.stage === "pro" && w.hist.filter((h: any) => h.stage === "pro").length >= 2)) break;
        const now = k.world.now(s.world, s.player);
        const todo = now.todos[0] as any;
        if (!todo) {
          b.hit("stuck with nothing to do", `${w.stage} ${now.when}`);
          break;
        }
        let out: any;
        if (todo.kind === "game") {
          s = beforeGame(k, s, todo.id);
          const ask = askFor(k, s, todo.id, "sim", { earn: true });
          const res = k.world.sim(ask);
          const lv = ask.level;
          b.n(`games ${lv}`);
          if (lv !== "pro") {
            rosterCheck(b, `${lv} game, his team`, ask.us.roster as any[]);
            rosterCheck(b, `${lv} game, other team`, ask.them.roster as any[]);
          }
          boxCheck(b, lv, boxOf(ask).box);
          const min = res.stats["min"] ?? 0;
          if (ask.role.starter && min < 8) b.hit(`${lv} starter played under 8 minutes`, `${min}`);
          if (!ask.role.starter && min > LEVELS[lv].mins * 0.75) b.hit(`${lv} bench man played over 3/4 of the game`, `${min}`);
          if (res.moments.some((m) => m.text.includes("winning basket"))) {
            b.n(`${lv} "you hit the winning basket" lines`);
            const { h, w: away, all, at, mins } = sidesOf(ask);
            const eng = new NGameSim(h, away, ask.seed, { mins, log: true });
            eng.runAll();
            let go: any, prev = 0;
            for (const e of eng.log!) {
              if (e.k !== "make" && e.k !== "ft") continue;
              const lead = at === 0 ? e.hs - e.as : e.as - e.hs;
              if (lead > 0 && prev <= 0) go = e;
              prev = lead;
            }
            const who = go ? (go.s === 0 ? h : away).pl[go.p] : undefined;
            const me = all.find((p) => p.id.startsWith("me-"))!;
            if (go && (who?.id !== me.id || go.k !== "make")) b.hit(`${lv} "winning basket" line is false`, `go-ahead was a ${go.k === "ft" ? "free throw" : "basket"} by ${who?.n}, period ${go.q}; game ${res.score.join("-")}`);
          }
          out = finishGame(k, s, todo.id, ask, res, { show: true });
          s = out.save;
          w = s.world;
          if (lv === "pro" && !ask.where) {
            const g = w.lg?.games.find((x: any) => `game:${x.id}` === todo.id);
            const me = w.lg?.players.find((x: any) => x.id === w.id);
            if (g && me && g.hs !== undefined) {
              b.n("pro simmed games checked against the schedule");
              const booked = g.h === me.t ? [g.hs, g.as] : [g.as, g.hs];
              if (booked[0] !== res.score[0] || booked[1] !== res.score[1]) b.hit("pro schedule shows a different score than the game he was shown", `shown ${res.score.join("-")}, booked ${booked.join("-")}`);
              if (booked[0]! > booked[1]! !== res.won) b.hit("pro win shown as a loss in the books (or the other way)", `shown ${res.score.join("-")}, booked ${booked.join("-")}`);
            }
          }
          if (ask.where === "in Summer League") {
            const fact = out.facts.find((f: any) => f.k === "game.win" || f.k === "game.loss");
            if (fact) {
              b.n("Summer League games checked");
              if (fact.v !== ask.them.ab) b.hit("Summer League result filed against a team he did not play", `played ${ask.them.ab}, filed ${fact.v}`);
            }
          }
          if (res.injury) {
            b.n(`${lv} injuries rolled for him`);
            const held = w.stage === "hs" ? false : w.stage === "college" ? w.col.hurt > 0 : w.stage === "pro" ? !!w.lg.players.find((x: any) => x.id === w.id)?.inj : false;
            if (!held) b.hit(`${lv} injury rolled but nothing keeps him out`, `${w.stage}: ${res.injury.what}, ${res.injury.weeks} weeks, told: ${JSON.stringify(out.notes)}`);
          }
        } else {
          const open = todo.options?.filter((x: any) => !x.locked) ?? [];
          let opt = open[0]?.id;
          if (todo.id === "decide") opt = i % 3 === 0 || w.col.yr >= 4 ? "declare" : i % 3 === 1 && w.col.yr === 1 ? "portal" : open.some((x: any) => x.id === "stay") ? "stay" : "declare";
          if (todo.id === "stayin") opt = "in";
          const skip = w.stage === "college" && i % 2 === 1 && now.todos.find((x: any) => x.id === "skip");
          out = act(k, s, skip ? "skip" : todo.id, { ...(skip ? { option: "month" } : todo.id === "skip" ? { option: "month" } : opt !== undefined ? { option: opt } : {}), score: 70 }, { show: true });
          s = out.save;
          w = s.world;
        }
        if (w.stage === "college" && w.col.ph === "review" && !seen.has(String(w.season))) {
          seen.add(String(w.season));
          const c = w.col;
          b.n("college seasons finished");
          const W = c.w.reduce((a: number, x: number) => a + x, 0), L = c.l.reduce((a: number, x: number) => a + x, 0);
          if (W !== L) b.hit("standings wins and losses differ", `${W} ${L}`);
          const mg = c.games.filter((g: any) => g.res);
          const mw = mg.filter((g: any) => g.res[0] > g.res[1]).length;
          if (c.w[c.s] !== mw || c.l[c.s] !== mg.length - mw) b.hit("his school's record differs from its results", `${c.w[c.s]}-${c.l[c.s]} vs ${mw}-${mg.length - mw}`);
          if (c.br?.champ === undefined) b.hit("season ended with no national champion", c.finish);
          for (let j = 1; j < c.games.length; j++) if (c.games[j].opp === c.games[j - 1].opp) b.hit("his schedule: same opponent twice running", `${SCHOOLS[c.games[j].opp]!.name} ${c.games[j - 1].k} then ${c.games[j].k}`);
          rosterCheck(b, "his college team", c.squad);
          if (k.world.season(s.world, s.player).depth.filter((d) => d.me).length !== 1) b.hit("depth chart without him");
        }
      }
      const w: any = s.world;
      b.n(`careers ended at ${w.stage}`);
      for (const h of w.hist) {
        if (h.stage !== "hs") continue;
        b.n("high school seasons");
        const [win, loss] = h.record.split("-").map(Number);
        if (h.finish === "Regional champions" && loss >= win) b.hit("high school regional champions without a winning record", `${h.record} in ${h.gp} games`);
      }
    } catch (e: any) {
      b.hit("CRASH", `career ${i}: ${String(e?.stack).slice(0, 400)}`);
    }
    console.log(`AUDIT progress career ${i} done at ${Math.round(spent() / 1000)}s`);
  }
  b.print();
});

it("franchise (rebuild) seasons", { timeout: 300_000 }, () => {
  const b = book("franchise");
  const pack = json("/rebuild-data/nba.v1.json");
  const t0 = Date.now();
  const s = newSave(pack, { slot: 0, team: 0, seed: 77, start: "opening" });
  s.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
  for (let year = 0; year < 5 && Date.now() - t0 < 200_000; year++) {
    const teams = s.teams.length;
    for (let t = 0; t < teams; t++) {
      const ros = s.players.filter((p) => p.t === t);
      b.n("team-seasons");
      const std = ros.filter((p) => p.r !== "tw").length;
      if (std < 13 || std > 15) b.hit("opening roster not 13 to 15 standard deals", `${s.teams[t]!.ab} ${std} (year ${year})`);
      rosterCheck(b, "opening roster", ros);
    }
    for (const p of s.players.filter((p) => p.t >= -1 && p.gen)) {
      if (p.age < 18 || p.age > 41) b.hit("made-up player with odd age", `${p.n} ${p.age}`);
    }
    for (const p of s.players.filter((p) => p.t >= 0)) if (p.age >= 42) b.hit("player 42 or older still on a roster", `${p.n} ${p.age} (year ${year})`);
    const reg = s.games.filter((g) => g.k === undefined || g.k === "reg" || g.k === "cup").sort((x, y) => x.d - y.d);
    for (let t = 0; t < teams; t++) {
      const g = reg.filter((x) => x.h === t || x.a === t);
      const home = g.filter((x) => x.h === t).length;
      if (Math.abs(home * 2 - g.length) > 4) b.hit("schedule home/away off", `${s.teams[t]!.ab} ${home} of ${g.length}`);
      if (new Set(g.map((x) => x.d)).size < g.length) b.hit("schedule two games in one day", s.teams[t]!.ab);
      let run = 1;
      for (let j = 1; j < g.length; j++) {
        const opp = (x: (typeof g)[number]) => (x.h === t ? x.a : x.h);
        run = opp(g[j]!) === opp(g[j - 1]!) ? run + 1 : 1;
        if (run === 3) b.hit("schedule same opponent three times running", `${s.teams[t]!.ab} vs ${s.teams[opp(g[j]!)]!.ab}`);
      }
    }
    let seen = 0;
    for (let day = 0; s.phase !== "off" && day < 500; day++) {
      for (const g of todays(s)) {
        const set = setupGame(s, g);
        b.n("games");
        for (const side of [set.home, set.away]) {
          const hurt = side.pl.find((p) => p.inj && p.inj.d > 0);
          if (hurt) b.hit("hurt player dressed for a game", `${hurt.n} ${hurt.inj!.t} ${hurt.inj!.d}d`);
          if (side.pl.length < 8) b.hit("team dressed under 8", `${side.pl.length}`);
        }
        if (seen++ % 12 === 0) boxCheck(b, "pro", new NGameSim(set.home, set.away, set.seed).runAll());
      }
      simDay(s);
    }
    b.n("seasons played");
    standings(s).forEach((r, t) => {
      if (r.w + r.l !== 82) b.hit("team record not 82 games", `${s.teams[t]!.ab} ${r.w}-${r.l}`);
    });
    for (let t = 0; t < teams; t++) {
      const ros = s.players.filter((p) => p.t === t && p.s.gp >= 40).sort((x, y) => y.ovr - x.ovr);
      for (const p of ros.slice(0, 3)) if (p.s.min / p.s.gp < 18) b.hit("a top-three player averaging under 18 minutes", `${p.n} ${Math.round(p.ovr)} ovr ${(p.s.min / p.s.gp).toFixed(1)} mpg`);
      for (const p of ros.slice(10)) if (p.s.min / p.s.gp > 30) b.hit("an 11th-best or worse player averaging over 30 minutes", `${p.n} ${Math.round(p.ovr)} ovr`);
    }
    simOffseason(s);
    console.log(`AUDIT progress franchise year ${year} done at ${Math.round((Date.now() - t0) / 1000)}s`);
  }
  b.print();
});
