/**
 * Contract talks over many football careers, next to today's way and to real contracts. `bun scripts/career-nfl/talks-count.ts [leagues=12]`
 * Every subject is a real player of a league a year on, put in his career player's place with his deal just run out.
 */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import type { CareerPlayer, CareerSave } from "../../src/lib/career/contract";
import { talk, type Act, type Table, type Terms } from "../../src/lib/career/talks";
import { faOffers, firstDraft, makeLeague, resignOffer, standsAt } from "../../src/lib/career/nfl/world/pro";
import { meId } from "../../src/lib/career/nfl/world/roster";
import type { NflWorld } from "../../src/lib/career/nfl/world/state";
import { talkOf } from "../../src/lib/career/nfl/world/talks";
import { footballWorld as W } from "../../src/lib/career/nfl/world/world";
import { capScale } from "../../src/lib/rebuild/contracts";
import type { Player, RebuildPack } from "../../src/lib/rebuild/types";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const old = JSON.parse(
  brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), {
    params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 },
  }).toString(),
) as Record<string, CareerSave>;

type Who = { exp: number; age: number; ovr: number };
const GROUPS: [string, (x: Who) => boolean, number][] = [
  ["end of rookie deal", (x) => x.exp >= 3 && x.exp <= 5 && x.age <= 27 && x.ovr >= 62 && x.ovr < 86, 30],
  ["star in demand", (x) => x.ovr >= 86 && x.age <= 30, 30],
  ["hurt, few calling", (x) => x.ovr >= 56 && x.ovr < 67 && x.age <= 31, 90],
  ["33 years old", (x) => x.age >= 32 && x.age <= 34 && x.ovr >= 66, 45],
];
const WAYS = ["agent", "take first", "ask a fair bit", "always ask high", "always wait"] as const;
type Way = (typeof WAYS)[number];

interface Run {
  got?: Terms;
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
  return { ...(t.signed ? { got: t.signed.terms } : {}), pulled, none };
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

const leagues = Number(process.argv[2] ?? 12);
const got = new Map<string, Row>();
const row = (k: string) => got.get(k) ?? (got.set(k, blank()), got.get(k)!);
const p = structuredClone(old["open: nfl traded"]!.player) as CareerPlayer;
for (let seed = 1; seed <= leagues; seed++) {
  const save = makeLeague(pack, seed * 101, firstDraft(pack));
  const scale = capScale(save.cap);
  const me = meId(p);
  for (const [group, is, wear] of GROUPS) {
    const pool = save.players.filter((x) => x.t >= 0 && x.st === "act" && x.p !== "K" && x.p !== "P" && is(x));
    const step = Math.max(1, Math.floor(pool.length / 30));
    for (const x of pool.filter((_, i) => i % step === 0).slice(0, 30)) swap(x, () => one(group, x, wear));
  }
  function swap(x: Player, run: () => void) {
    const id = x.id,
      k = x.k;
    const rename = (from: string, to: string) => {
      x.id = to;
      for (const team of Object.values(save.depth))
        for (const list of Object.values(team)) {
          const i = (list as string[]).indexOf(from);
          if (i >= 0) (list as string[])[i] = to;
        }
      for (const a of save.awards) if (a.id === from) a.id = to;
    };
    rename(id, me);
    x.k = { s: save.season, base: [Math.max(900, k?.base[0] ?? 900)], pro: [0], gtd: [0] };
    run();
    rename(me, id);
    if (k) x.k = k;
  }
  function one(group: string, x: Player, wear: number) {
    const w = {
      seed: seed * 7 + x.age,
      tale: { arcade: true },
      pro: {
        league: save,
        phase: "decide",
        decided: ["trade"],
        lines: { [String(save.season)]: { gs: standsAt(save, x, x.t) === 1 ? 17 : 6 } },
      },
    } as unknown as NflWorld;
    const at = talkOf(w, { ...p, wear })!;
    for (const way of WAYS) {
      const r = play(at, way);
      add(row(`${group}|${way}`), (r.got?.perYear ?? 0) / scale, r.got?.years ?? 0, r.none, r.pulled);
    }
    // Today: his own club's offer or what free agency brings, whichever is more in all.
    const offers = faOffers(save, x, w.seed);
    const own = resignOffer(save, x);
    const all = [...(own ? [own] : []), ...offers].sort((a, b) => b.years * b.apy - a.years * a.apy);
    add(row(`${group}|today, best`), (all[0]?.apy ?? 0) / scale, all[0]?.years ?? 0, !all.length, false);
  }
  console.log(`league ${seed} done`);
}
for (const [group, is] of GROUPS) {
  console.log(`\n${group.toUpperCase()}`);
  for (const way of [...WAYS, "today, best"]) say(way, row(`${group}|${way}`));
  // Real deals in today's data (the years are the ones still to run, not how long it was signed for).
  const real = blank();
  for (const x of pack.players)
    if (x.k?.real && !x.k.rk && x.p !== "K" && x.p !== "P" && is({ exp: x.exp + 1, age: x.age + 1, ovr: x.ovr }))
      add(real, x.k.base.reduce((s, b, i) => s + b + (x.k!.pro[i] ?? 0), 0) / x.k.base.length, x.k.base.length, false, false);
  if (real.n) say("real (data)", real);
}

// A save from before, with a decision open the old way, finishes under the talks.
let tried = 0,
  done = 0;
for (const [name, saved] of Object.entries(old)) {
  if (saved.sport !== "nfl" || !(saved.world as unknown as NflWorld).pro) continue;
  for (const stage of ["asked", "testing", "waited"] as const) {
    const s = structuredClone(saved),
      w = s.world as unknown as NflWorld,
      q = s.player;
    const me = w.pro!.league.players.find((x) => x.id === meId(q));
    if (!me || me.t < 0 || w.pro!.retired) continue;
    me.k = { s: w.pro!.league.season, base: [2000], pro: [0], gtd: [0] };
    w.pro!.phase = "decide";
    w.pro!.decided = ["trade", "retire"];
    delete w.pro!.offers;
    let now = w;
    if (stage !== "asked") {
      const ask = W.now(now, q).todos.find((t) => t.kind === "contract");
      if (!ask) continue;
      now = W.act(now, q, ask.id, { option: "test" }).world;
      if (stage === "waited" && now.pro!.offers) now = W.act(now, q, "p:fa", { option: "wait" }).world;
    }
    if (!W.now(now, q).todos.some((t) => t.kind === "contract")) continue;
    tried++;
    const at = talkOf(now, q);
    if (!at) {
      console.log(`  STUCK (no talks): ${name}, ${stage}`);
      continue;
    }
    const acts: Act[] = [{ do: "agent" }];
    const last: Act[] = talk(at.facts, at.rules, acts).signed ? acts : [{ do: "minimum" }];
    const after = W.act(W.act(now, q, "p:talk", { option: JSON.stringify(last) }).world, q, "p:talk-sign").world;
    if (W.now(after, q).todos.some((t) => t.kind === "contract")) console.log(`  STUCK: ${name}, ${stage}`);
    else done++;
  }
}
console.log(`\nOLD SAVES with an open contract decision: ${done} of ${tried} finished`);
