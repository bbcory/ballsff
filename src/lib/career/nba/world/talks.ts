/**
 * Career · Basketball: what the contract talks (lib/career/talks.ts) are told about him and the clubs. Pure: the same league gives the same facts.
 * The rules are the league's as the franchise already keeps them (cba.ts): max by years of service, the minimum, up to five years with his
 * own club and four elsewhere. A rookie deal is signed at the draft, and his own option stays a yes or no, so neither is talked over.
 */
import { maxSalary, minSalary } from "@/lib/rebuild/nba/cba";
import { roleFor } from "@/lib/rebuild/nba/market";
import type { NPlayer } from "@/lib/rebuild/nba/types";
import type { CareerPlayer } from "../../contract";
import type { Act, Club, Facts, Rules } from "../../talks";
import type { HoopsWorld, ProState } from "./state";

/** Basketball's own switch (football's talks go out first): off, a contract is chosen from the list as before. */
export const HOOP_TALKS = { on: false };

/**
 * Real clubs pay stars and good starters about 1.3 times what the game's market bids (2026-27: top 30 $51.7M against $39.2M, the next 45
 * $35.1M against $26.6M, basketball-reference.com/contracts/players.html, read Dec 30, 2026); average starters and backups match. So the
 * talks start higher for them, and the franchise keeps its own.
 */
export const talkLift = (ovr: number) => (ovr >= 81 ? 1.25 : 1);
/** Basketball's clubs nearly all have minutes for him, so here any of them walks away from a number that is far over. */
const KEEN = 1.01;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Offered = NonNullable<ProState["offers"]>[number];

/** The offers there is something to argue about: real money from a club (never his own option, a two-way or a camp look). */
export const talkable = (pro: ProState): Offered[] => (pro.ph === "deal" || pro.ph === "free" ? (pro.offers ?? []).filter((o) => o.way !== "opt" && o.way !== "tw" && !o.k?.startsWith("camp") && o.k !== "tw") : []);

function clubOf(w: HoopsWorld, me: NPlayer, o: Offered, price: number): Club {
  const team = w.lg.teams[o.t]!;
  const role = roleFor(w.lg, o.t, me);
  return { t: o.t, name: `${team.city} ${team.n}`, color: team.c ?? "#374151", own: o.t === me.t, need: clamp(role.minutes / 32, 0, 1), room: clamp(o.first / Math.max(1, price), 0, 1), standing: role.rank };
}

export function talkOf(w: HoopsWorld, p: CareerPlayer): { facts: Facts; rules: Rules; acts: Act[] } | null {
  const pro = w.pro;
  const me = pro && w.lg.players.find((x) => x.id === p.id);
  if (!pro || !me) return null;
  const offers = talkable(pro);
  if (!offers.length) return null;
  const cap = w.lg.cap, min = minSalary(cap, me.exp), max = maxSalary(cap, me.exp);
  const bid = clamp(Math.max(...offers.map((o) => o.first)), min, max);
  const price = clamp(Math.round(bid * talkLift(me.ovr)), min, max);
  const grades = pro.grades.slice(-40);
  const form = grades.length ? clamp((grades.reduce((a, b) => a + b, 0) / grades.length - 60) / 20, -1, 1) : 0;
  // (One table a club: its best offer speaks for it.)
  const clubs = offers.filter((o, i) => offers.findIndex((x) => x.t === o.t) === i).map((o) => clubOf(w, me, o, bid));
  return {
    facts: {
      seed: (w.seed ^ (w.lg.season * 7919)) >>> 0,
      price,
      // (The franchise's contracts are guaranteed to the dollar, so there is no share to argue about.)
      share: 1,
      form,
      age: p.age,
      hurt: me.inj && me.inj.d > 0 ? 0.6 : 0,
      awards: 0,
      waited: pro.waits,
      askedTrade: !!pro.asked,
      clubs,
    },
    rules: { kind: offers.every((o) => o.k === "ext") ? "resign" : "open", min, max, years: [1, clubs.some((c) => c.own) ? 5 : 4], gtdMax: 1, step: 100, keen: KEEN, asks: 1.2 },
    acts: pro.talk ?? [],
  };
}
