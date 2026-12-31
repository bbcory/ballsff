/**
 * Contract talks over many basketball careers, next to today's way. `bun scripts/career-nba/talks-count.ts [leagues=10]`
 * Every subject is a real player of a league, his deal just run out, offered what the franchise's clubs would bid.
 */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import type { CareerPlayer, CareerSave } from "../../src/lib/career/contract";
import { talk, type Act, type Table, type Terms } from "../../src/lib/career/talks";
import { HOOP_TALKS, makeRoom, talkLift, talkOf } from "../../src/lib/career/nba/world/talks";
import { begin, step, testKit } from "../../src/lib/career/nba/world/testkit";
import type { HoopsWorld } from "../../src/lib/career/nba/world/state";
import { act } from "../../src/lib/career/core";
import { roleFor, teamBid, askScaleOn } from "../../src/lib/rebuild/nba/market";
import { askOf } from "../../src/lib/rebuild/nba/value";
import { makeDeal, signPlayer } from "../../src/lib/rebuild/nba/office";
import type { NPlayer } from "../../src/lib/rebuild/nba/types";

HOOP_TALKS.on = true;
const k = testKit();
type Who = { exp: number; age: number; ovr: number };
let refused = 0, signedTried = 0;
const GROUPS: [string, (x: Who) => boolean, { hurt?: number; only?: number; poor?: boolean }][] = [
  ["end of rookie deal", (x) => x.exp >= 3 && x.exp <= 4 && x.age <= 25 && x.ovr >= 66 && x.ovr < 85, {}],
  ["star, three clubs", (x) => x.ovr >= 85 && x.age <= 31, { only: 3 }],
  ["hurt", (x) => x.ovr >= 66 && x.ovr < 76 && x.age <= 31, { hurt: 40 }],
  ["35 years old", (x) => x.age >= 34 && x.age <= 36 && x.ovr >= 68, {}],
  ["bench, poor season", (x) => x.ovr >= 70 && x.ovr < 76 && x.age >= 26 && x.age <= 31, { poor: true }],
  ["starter", (x) => x.ovr >= 77 && x.ovr < 83 && x.age >= 26 && x.age <= 31, {}],
  ["bench", (x) => x.ovr >= 70 && x.ovr < 76 && x.age >= 26 && x.age <= 31, {}],
];
const WAYS = ["agent", "take first", "ask a fair bit", "always ask high", "always wait"] as const;
type Way = (typeof WAYS)[number];

interface Run {
  got?: Terms;
  t?: number;
  pulled: boolean;
  none: boolean;
}
const total = (t: Terms) => t.years * t.perYear;
function play(at: NonNullable<ReturnType<typeof talkOf>>, way: Way): Run {
  const acts: Act[] = [];
  let pulled = false;
  const now = (): Table => talk(at.facts, at.rules, acts);
  const push = (a: Act) => {
    acts.push(a);
    const t = now();
    if (t.answer?.outcome === "pulled") pulled = true;
    return t;
  };
  let t = now();
  const none = !t.offers.length;
  if (way === "agent" && !none) t = push({ do: "agent" });
  if (way === "take first" && !none) t = push({ do: "take", t: t.offers[0]!.t });
  if (way === "always wait") while (t.ways.includes("wait")) t = push({ do: "wait" });
  if (way === "ask a fair bit" || way === "always ask high")
    for (const first of t.offers)
      for (let k = 0; k < 4; k++) {
        const o = now().offers.find((x) => x.t === first.t);
        if (!o || o.final) break;
        t = push({
          do: "counter",
          t: o.t,
          terms: way === "ask a fair bit" ? o.suggested : { ...o.terms, perYear: o.terms.perYear * 1.25 },
        });
      }
  t = now();
  if (!t.signed && t.offers.length)
    t = push({ do: "take", t: [...t.offers].sort((a, b) => total(b.terms) - total(a.terms))[0]!.t });
  if (!t.signed) t = push({ do: "minimum" });
  return { ...(t.signed ? { got: t.signed.terms, t: t.signed.t } : {}), pulled, none };
}

interface Row {
  n: number;
  apy: number;
  years: number;
  none: number;
  pulled: number;
}
const blank = (): Row => ({ n: 0, apy: 0, years: 0, none: 0, pulled: 0 });
const add = (r: Row, apy: number, years: number, none: boolean, pulled: boolean) => {
  r.n++;
  r.apy += apy;
  r.years += years;
  r.none += +none;
  r.pulled += +pulled;
};
const say = (name: string, r: Row) =>
  console.log(
    `  ${name.padEnd(18)} n=${r.n} $${(r.apy / r.n / 1000).toFixed(2)}M a year, ${(r.years / r.n).toFixed(2)} years, no offer ${((100 * r.none) / r.n).toFixed(1)}%, a pulled offer ${((100 * r.pulled) / r.n).toFixed(1)}%`,
  );

/** Real 2026-27 salaries by role, $ thousands: basketball-reference.com/contracts/players.html (read Dec 30, 2026; top 30, next 45, next 75, next 150). */
const REAL: [string, number, number, number][] = [["star", 0, 30, 51726], ["good starter", 30, 75, 35051], ["average starter", 75, 150, 18015], ["backup", 150, 300, 7678]];
{
  const save = (begin(k, { seed: 3, up: 10 }).world as HoopsWorld).lg;
  const all = [...save.players].filter((x) => x.t >= -1).sort((a, b) => b.ovr - a.ovr);
  console.log(`BY ROLE (cap ${save.cap}; real cap 164961)`);
  for (const [name, a, b, real] of REAL) {
    const g = all.slice(a, b);
    const mean = (f: (x: NPlayer) => number) => g.reduce((n, x) => n + f(x), 0) / g.length;
    console.log(`  ${name.padEnd(16)} ovr ${mean((x) => x.ovr).toFixed(1)}, game price $${(mean((x) => askOf(save, x).sal) / 1000).toFixed(1)}M, talks start $${(mean((x) => askOf(save, x).sal * talkLift(x.ovr)) / 1000).toFixed(1)}M, real $${(real / 1000).toFixed(1)}M`);
  }
}

const leagues = Number(process.argv[2] ?? 10);
const got = new Map<string, Row>();
const waits = new Map<string, number[]>();
const worth = new Map<string, number[]>();
const row = (key: string) => got.get(key) ?? (got.set(key, blank()), got.get(key)!);
for (let seed = 1; seed <= leagues; seed++) {
  const start = begin(k, { seed: seed * 101, up: 10 });
  const world = start.world as HoopsWorld;
  const save = world.lg;
  const year = 2025 + 1;
  const age = (x: NPlayer) => year - Math.floor(x.bd / 10000);
  for (const [group, is, how] of GROUPS) {
    const pool = save.players.filter((x) => x.t >= 0 && x.id !== start.player.id && is({ exp: x.exp, age: age(x), ovr: x.ovr }));
    const step = Math.max(1, Math.floor(pool.length / 30));
    for (const me of pool.filter((_, i) => i % step === 0).slice(0, 30)) {
      const keep = structuredClone(me);
      const home = me.t;
      me.t = -1;
      me.own = home;
      // (As a deal that runs out leaves him: his last salary is what his own club's right to keep him is counted from.)
      me.ls = me.c?.y.at(-1) ?? me.ls;
      delete me.c;
      if (how.hurt) me.inj = { d: how.hurt, what: "Sprain" } as NPlayer["inj"];
      let bids = save.teams
        .map((_, t) => teamBid(save, t, me, askScaleOn(1)))
        .filter((b): b is NonNullable<typeof b> => !!b)
        .sort((a, b) => b.score - a.score)
        .slice(0, how.only ?? 6);
      if (how.hurt) bids = bids.slice(0, 3);
      const offers = bids.map((b) => ({ t: b.t, first: b.o.first, years: b.o.years, way: b.o.way, min: roleFor(save, b.t, me).minutes, why: "", ...(b.o.opt ? { opt: b.o.opt } : {}) }));
      const w = { seed: seed * 7 + age(me), lg: save, pro: { t: home, ph: "free", offers, grades: how.poor ? [45, 45, 45] : [], waits: 0 } } as unknown as HoopsWorld;
      const at = talkOf(w, { id: me.id, age: age(me) } as unknown as CareerPlayer);
      if (at) worth.set(group, [(worth.get(group)?.[0] ?? 0) + at.facts.price, (worth.get(group)?.[1] ?? 0) + 1, (worth.get(group)?.[2] ?? 0) + +offers.some((o) => o.t === home && o.way === "bird")]);
      let asked = 0;
      for (const way of WAYS) {
        const r = at ? play(at, way) : { pulled: false, none: true };
        if (way === "agent") asked = r.got?.perYear ?? 0;
        // (And the franchise must take it: the signing goes through its own rules.)
        const club = way === "agent" && r.got ? bids.find((b) => b.t === (r as Run).t) : undefined;
        if (club && r.got) {
          signedTried++;
          const books = structuredClone(save);
          makeRoom(books, club.t);
          const res = signPlayer(books, club.t, me.id, makeDeal(save, r.got.perYear, r.got.years, 0), club.o.way);
          if (!res.ok) { refused++; console.log("REFUSED", club.o.way, "bid", club.o.first, "got", r.got.perYear, JSON.stringify(res)); }
        }
        if (way === "always wait" && asked) waits.set(group, [(waits.get(group)?.[0] ?? 0) + +((r.got?.perYear ?? 0) > asked * 1.02), (waits.get(group)?.[1] ?? 0) + 1]);
        add(row(`${group}|${way}`), r.got?.perYear ?? 0, r.got?.years ?? 0, r.none, r.pulled);
      }
      const all = [...offers].sort((a, b) => b.years * b.first - a.years * a.first);
      add(row(`${group}|today, best`), all[0]?.first ?? 0, all[0]?.years ?? 0, !all.length, false);
      Object.assign(me, keep);
      delete me.own;
      if (!keep.inj) delete me.inj;
      if (keep.ls === undefined) delete me.ls;
    }
  }
  console.log(`league ${seed} done (cap ${save.cap})`);
}
for (const [group] of GROUPS) {
  console.log(`\n${group.toUpperCase()}`);
  for (const way of [...WAYS, "today, best"]) say(way, row(`${group}|${way}`));
  const v = worth.get(group);
  if (v) console.log(`  talks price $${(v[0]! / v[1]! / 1000).toFixed(2)}M, his own club can go over the cap for him in ${((100 * v[2]!) / v[1]!).toFixed(0)}%`);
  const w = waits.get(group);
  if (w) console.log(`  waiting beat the agent's money a year in ${((100 * w[0]!) / w[1]!).toFixed(1)}%`);
}

// A save from before, with a decision open the old way, finishes under the talks.
const old = JSON.parse(
  brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), {
    params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 },
  }).toString(),
) as Record<string, CareerSave>;
let tried = 0,
  done = 0;
for (const [name, saved] of Object.entries(old)) {
  if (saved.sport !== "nba" || !(saved.world as unknown as HoopsWorld).pro) continue;
  let s = structuredClone(saved);
  if (k.world.mend) k.world.mend(s.world, s.player);
  // Play him on until there is something to talk about, the old way.
  for (let i = 0; i < 1500 && !talkOf(s.world as unknown as HoopsWorld, s.player); i++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage === "retired") break;
    s = step(k, s, { skip: true });
  }
  const at = talkOf(s.world as unknown as HoopsWorld, s.player);
  if (!at) continue;
  tried++;
  const acts: Act[] = [{ do: "agent" }];
  const last: Act[] = talk(at.facts, at.rules, acts).signed ? acts : [{ do: "minimum" }];
  const after = act(k, act(k, s, "p:talk", { option: JSON.stringify(last) }).save, "p:talk-sign", {}).save;
  if (talkOf(after.world as unknown as HoopsWorld, after.player)) console.log(`  STUCK: ${name}`);
  else done++;
}
console.log(`\nSIGNINGS the franchise refused: ${refused} of ${signedTried}`);
console.log(`\nOLD SAVES carried on to a contract decision: ${done} of ${tried} finished under the talks`);
