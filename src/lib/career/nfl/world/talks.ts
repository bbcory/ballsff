/** Career · Football: what the contract talks (lib/career/talks.ts) are told about him and the clubs. Pure: the same league gives the same facts. */
import { capScale, MARKET_TOP, marketApy, yearsLeft } from "@/lib/rebuild/contracts";
import { capSheet } from "@/lib/rebuild/office";
import { rngFor } from "./util";
import { needAt } from "@/lib/rebuild/trade";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import type { CareerPlayer } from "../../contract";
import { agentReadOn } from "../../talks";
import type { Act, Club, Facts, Rules } from "../../talks";
import { belongs, faOffers, leagueMe, resignOffer, standsAt, lateNow } from "./pro";
import { lateMoney } from "../../late";
import type { NflWorld, ProState } from "./state";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** The published 2026 minimums by seasons played (mail.overthecap.com/minimum-salaries), for his talks only: the franchise keeps its own. */
export const talkMin = (exp: number, scale: number) =>
  Math.round([885, 1005, 1075, 1145, 1215, 1215, 1215, 1300][clamp(exp, 0, 7)]! * scale);

/**
 * Where the game pays a starter clearly less than real clubs do, his talks start higher (the franchise keeps its own). Checked
 * Dec 30, 2026 role by role against average salaries by position at overthecap.com/position/ (left-tackle, right-tackle,
 * tight-end, running-back and the rest), veterans 26 and up: everywhere else the two are within a fifth, or the game pays more.
 */
export const talkLift = (pos: string, ovr: number) =>
  ovr < 72 || ovr >= 90 ? 1 : pos === "OT" ? 1.35 : pos === "TE" || pos === "RB" ? 1.2 : 1;

/** Whether there is a contract to talk about: his deal has run out, or he is picking among offers. */
export function talking(w: NflWorld, p: CareerPlayer): boolean {
  const pro = w.pro;
  const me = pro && leagueMe(pro.league, p);
  if (!pro || !me || pro.phase !== "decide") return false;
  const late = lateNow(w, p);
  if (late === "camp" || late === "last") return false;
  if (pro.offers) return true;
  return (
    !pro.decided?.includes("contract") && me.t >= 0 && yearsLeft(me.k, pro.league.season + 1) <= 0
  );
}

function clubOf(save: RebuildSave, me: Player, t: number, price: number): Club {
  const team = save.teams[t]!;
  return {
    t,
    name: team.n,
    color: team.c ?? "#374151",
    own: t === me.t,
    need: clamp((needAt(save, t, me.p) - 0.8) / 0.45, 0, 1),
    room: clamp(capSheet(save, t).space / Math.max(1, price * 2), 0, 1),
    standing: standsAt(save, me, t),
  };
}

export function talkOf(
  w: NflWorld,
  p: CareerPlayer,
): { facts: Facts; rules: Rules; acts: Act[] } | null {
  if (!talking(w, p)) return null;
  const pro = w.pro as ProState;
  const save = pro.league;
  const me = leagueMe(save, p) as Player;
  const price = Math.round(
    marketApy(me.p, me.ovr, me.age, me.exp, capScale(save.cap)) * talkLift(me.p, me.ovr) * lateMoney(p.pos, p.age),
  );
  const season = save.season;
  const awards = save.awards.filter(
    (a) => a.s === season && a.id === me.id && a.k !== "opow" && a.k !== "dpow" && a.k !== "rpow",
  ).length;
  const starts = pro.lines?.[String(season)]?.gs ?? 0;
  const form = awards ? 0.8 : starts >= 12 ? 0.4 : starts <= 3 ? -0.5 : 0;
  // (The clubs that call are today's, and after a good season a couple more who badly need him.)
  const hurt = p.wear >= 85 ? 0.6 : 0;
  // (Not every club that has a spot picks up the phone: a hurt, fading or old man, or one who wouldn't make their side, can hear from
  //  nobody. A star always hears. Clubs he has already been shown stay.)
  const quiet =
    me.ovr >= 80
      ? 0
      : clamp(
          (hurt ? 0.3 : 0) + (form < -0.25 ? 0.2 : 0) + (me.age >= 32 ? 0.2 : 0),
          0,
          0.75,
        );
  const silent = (t: number) =>
    !pro.offers &&
    rngFor(w.seed, "talks-call", season, me.id, t).int(100) <
      100 * clamp(quiet + (belongs(save, me, t) ? 0 : quiet ? 0.15 : 0), 0, 0.85);
  const calls = (pro.offers ?? faOffers(save, me, w.seed))
    .map((o) => o.t)
    .filter((t) => t !== me.t && !silent(t));
  const keen = save.teams
    .map((_, t) => t)
    .filter((t) => t !== me.t && !calls.includes(t) && belongs(save, me, t))
    .sort((a, b) => needAt(save, b, me.p) - needAt(save, a, me.p) || a - b);
  const more = form > 0.25 ? keen.filter((t) => needAt(save, t, me.p) >= 1.12).slice(0, 2) : [];
  // (Having gone out to test the market, his old club is not at the table again; the clubs he was shown stay.)
  const own = !pro.offers && me.t >= 0 && resignOffer(save, me) && !silent(me.t) ? [me.t] : [];
  const ids = [...own, ...calls, ...more];
  return {
    facts: {
      ...(agentReadOn() ? { scout: w.pre?.agent === "steady" ? ("close" as const) : ("rough" as const) } : {}),
      seed: (w.seed ^ (season * 7919)) >>> 0,
      price: Math.max(talkMin(me.exp, capScale(save.cap)), price),
      share: price >= 20_000 ? 0.6 : price >= 8_000 ? 0.45 : price >= 3_000 ? 0.25 : 0.05,
      form,
      age: me.age,
      hurt,
      awards,
      waited: pro.waited ?? 0,
      askedTrade: false,
      clubs: ids.map((t) => clubOf(save, me, t, price)),
      reserve: keen
        .filter((t) => !ids.includes(t))
        .slice(0, 2)
        .map((t) => clubOf(save, me, t, price)),
    },
    rules: {
      kind: "open",
      min: talkMin(me.exp, capScale(save.cap)),
      max: Math.max(
        talkMin(me.exp, capScale(save.cap)),
        Math.round((MARKET_TOP[me.p] * capScale(save.cap) * 1.2) / 100) * 100,
      ),
      years: [1, w.tale?.bye || lateNow(w, p) !== "no" ? 1 : 5],
      gtdMax: 0.9,
      step: 100,
    },
    acts: pro.talk ?? [],
  };
}
