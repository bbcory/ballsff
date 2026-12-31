/**
 * Career — contract talks, both sports (BB Players/CAREER-OFFERS-CONTRACTS.md, sections 3 and 4). Pure. Each sport hands it facts and rules.
 * Nothing is rolled while he talks: only what he tapped is kept (`Act[]`), and the table is worked out again from facts, seed and taps, so
 * reloading changes nothing. Money is in thousands of dollars.
 */
import { dollars } from "./deal";
import { arcadeOn } from "@/lib/rebuild/arcade";

/** Behind a switch that is off: no screen asks for talks yet. */
export const TALKS = { on: false };
/** The agent is some use at the table (352): he says how far each club can go. New look only. */
export const AGENT_READ = { on: true };
export const agentReadOn = () => AGENT_READ.on && arcadeOn();

export interface Terms {
  years: number;
  perYear: number;
  guaranteed: number;
}
export interface Rules {
  /** A rookie deal is set by where he was picked: there is nothing to argue about. */
  kind: "rookie" | "open" | "resign";
  /** A year, least and most he can be paid. */
  min: number;
  max: number;
  years: [number, number];
  /** The most that can be guaranteed, as a share of all of it. */
  gtdMax: number;
  step: number;
}
export interface Club {
  t: number;
  name: string;
  color: string;
  own: boolean;
  /** How badly they need somebody at his spot, and how much cap room they have: 0 to 1. */
  need: number;
  room: number;
  /** Where he would stand on their chart, from 1. */
  standing: number;
  pitch?: "tag" | "option" | "two-way";
}
export interface Facts {
  seed: number;
  /** His market price a year, and the share of a deal usually guaranteed at that price. */
  price: number;
  share: number;
  /** His last season against that price, -1 to 1. */
  form: number;
  age: number;
  /** 0 healthy to 1 badly hurt. */
  hurt: number;
  awards: number;
  /** Times he had already waited before these talks. */
  waited: number;
  askedTrade: boolean;
  clubs: Club[];
  /** Who would call if somebody of theirs got hurt while he waited. */
  reserve?: Club[];
  /** The agent's own word on each offer. `close`: the honest one, who is rarely far off. */
  scout?: "close" | "rough";
}
export type Act =
  | { do: "take" | "turnDown"; t: number }
  | { do: "counter"; t: number; terms: Terms }
  | { do: "agent" | "wait" | "tryout" | "minimum" };

export type Read = "fair" | "reach" | "risky";
export type Outcome = "met" | "moved" | "held" | "pulled";
export interface Offer {
  t: number;
  name: string;
  color: string;
  terms: Terms;
  was?: Terms;
  total: number;
  chips: string[];
  firm: boolean;
  final: boolean;
  note?: string;
  roundsLeft: number;
  suggested: Terms & { say: string };
  /** What the agent has heard about how far they can go. */
  heard?: string;
}
export interface Table {
  offers: Offer[];
  hand: { who: "you" | "them" | "even"; say: string };
  answer?: { t: number; outcome: Outcome; say: string };
  limits: Rules;
  ways: ("wait" | "tryout" | "minimum")[];
  signed?: { t: number; terms: Terms; say: string };
}

/** Camp opens after this many waits: nobody is still bidding. */
export const WAITS = 3;
const WAIT_COST = 0.9;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** A number from 0 to 1 that is the same for the same seed and words, on every phone. */
function hash(seed: number, ...words: (string | number)[]): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (const c of words.join(":")) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const round = (v: number, step: number) => Math.round(v / step) * step;
const shareOf = (x: Terms) => x.guaranteed / Math.max(1, x.years * x.perYear);
/** What `x` costs a club that had `base` in mind: a bigger guaranteed share and other years count as money. */
const cost = (x: Terms, base: Terms) =>
  x.perYear *
  (1 + 0.35 * (shareOf(x) - shareOf(base))) *
  (1 + 0.03 * Math.abs(x.years - base.years));

/** What the screen may say about a counter before it is sent: only from what is on the table, never from their limit. */
export function read(table: Table, t: number, terms: Terms): Read {
  const o = table.offers.find((x) => x.t === t);
  if (!o) return "risky";
  const r = cost(terms, o.terms) / o.terms.perYear;
  return r <= 1.06 ? "fair" : r <= 1.15 ? "reach" : "risky";
}

interface Seat {
  club: Club;
  terms: Terms;
  was?: Terms;
  /** Never shown. */
  limit: number;
  firm: boolean;
  patience: number;
  final: boolean;
}

function legal(x: Terms, rules: Rules): Terms {
  const years = clamp(Math.round(x.years), rules.years[0], rules.years[1]);
  const perYear = clamp(round(x.perYear, rules.step), rules.min, rules.max);
  return {
    years,
    perYear,
    guaranteed: clamp(
      round(x.guaranteed, rules.step),
      0,
      Math.round(years * perYear * rules.gtdMax),
    ),
  };
}

/** Little choice: they badly need somebody there and he would start. */
const short = (c: Club) => c.need > 0.75 && c.standing <= 1;

/** What the whole picture does to every opening number: several clubs after a player coming off a big year bid it up; a hurt man few are calling about is offered well under. */
function leverage(f: Facts): number {
  const n = f.clubs.length;
  if (f.hurt > 0.3 && n <= 1) return 0.82;
  if (f.form > 0.25 && n >= 2) return 1 + Math.min(0.14, 0.06 * (n - 1));
  return 1;
}

function seatOf(f: Facts, rules: Rules, club: Club, cut: number): Seat {
  const h = (w: string) => hash(f.seed, w, club.t);
  const rookie = rules.kind === "rookie";
  const worth =
    f.price *
    (0.86 + 0.08 * club.need + 0.02 * club.room + (club.standing <= 1 ? 0.04 : 0)) *
    (1 + 0.06 * f.form) *
    (1 - 0.12 * f.hurt) *
    leverage(f);
  const years = rookie ? rules.years[1] : f.age <= 27 ? 4 : f.age <= 30 ? 3 : f.age <= 32 ? 2 : 1;
  const perYear = rookie ? f.price : worth * cut;
  const base = legal({ years, perYear, guaranteed: 0 }, rules);
  const terms = legal({ ...base, guaranteed: base.years * base.perYear * f.share }, rules);
  const firm = rookie || h("firm") < 0.12 + 0.3 * (1 - club.need);
  const give = rookie
    ? 0
    : firm
      ? 0.01 + 0.02 * h("give")
      : 0.05 + 0.09 * h("give") + 0.04 * club.need + (short(club) ? 0.1 : 0);
  const patience = firm ? 1 : club.need > 0.5 && h("patience") > 0.5 ? 3 : 2;
  return {
    club,
    terms,
    limit: terms.perYear * (1 + give),
    firm,
    patience: rookie ? 0 : patience,
    final: rookie,
  };
}

const SAY: Record<Outcome, string[]> = {
  met: ["We can do that.", "Done. That works for us."],
  moved: [
    "We can come up a little. Not all the way.",
    "That's more than we had. Here is what we can do.",
  ],
  held: ["That's a long way from where we are.", "We like you. Not at that number."],
  pulled: ["Then we'll go another way.", "We can't get there. Good luck."],
};

function handOf(f: Facts, seats: Seat[], waited: number): Table["hand"] {
  const why: [number, string][] = [];
  if (f.form > 0.25) why.push([f.form, "you had a big year"]);
  if (f.form < -0.25) why.push([f.form, "last season was down"]);
  if (f.awards > 0) why.push([0.5, "you have the awards"]);
  if (seats.length >= 2) why.push([0.4 * (seats.length - 1), `${seats.length} teams are calling`]);
  else if (seats.length === 1) why.push([-0.5, "only one team called"]);
  else why.push([-1.5, "nobody has called"]);
  if (seats.some((s) => s.club.need > 0.7)) why.push([0.5, "they badly need you"]);
  if (seats.length && seats.every((s) => s.club.room < 0.3))
    why.push([-0.6, "they're short on cap room"]);
  if (f.age >= 31) why.push([-0.6, "they're looking at your age"]);
  if (f.hurt > 0.3) why.push([-f.hurt, "you're coming off an injury"]);
  if (waited > 0) why.push([-0.4 * waited, "camp is close"]);
  if (f.askedTrade) why.push([-0.4, "you asked out"]);
  const sum = why.reduce((a, b) => a + b[0], 0);
  const who = sum > 0.5 ? "you" : sum < -0.5 ? "them" : "even";
  const best =
    [...why].sort((a, b) => (who === "them" ? a[0] - b[0] : b[0] - a[0]))[0]?.[1] ??
    "nothing stands out";
  return {
    who,
    say:
      who === "you"
        ? `You have the upper hand: ${best}.`
        : who === "them"
          ? `They do: ${best}.`
          : `It's even: ${best}.`,
  };
}

function suggest(s: Seat, rules: Rules): Offer["suggested"] {
  const want = legal(
    {
      years: s.terms.years,
      perYear: s.terms.perYear * (s.firm ? 1.02 : 1.05),
      guaranteed: s.terms.guaranteed,
    },
    rules,
  );
  return {
    ...want,
    say: s.firm
      ? "They won't move much. I'd barely push."
      : "I'd ask for this. They can live with it.",
  };
}

const signedSay = (name: string, x: Terms) =>
  `Signed with ${name}: ${x.years} ${x.years === 1 ? "year" : "years"}, ${dollars(x.perYear)} a year, ${dollars(x.guaranteed)} guaranteed.`;

/** What the agent has heard: their limit, give or take. The honest one is rarely out by more than a little. */
function heardOf(f: Facts, rules: Rules, s: Seat): string {
  if (s.final) return "That's their number now. Take it or leave it.";
  const off = (hash(f.seed, "heard", s.club.t) - 0.5) * 2 * (f.scout === "close" ? 0.015 : 0.07);
  const at = clamp(round(s.limit * (1 + off), rules.step), rules.min, rules.max);
  if (at <= s.terms.perYear * 1.015) return f.scout === "close" ? "I've asked around. There's nothing more in it." : "I don't think there's more in it. I could be wrong.";
  return f.scout === "close" ? `I've asked around. They can get to about ${dollars(at)} a year. I'd stop there.` : `My guess is they can get near ${dollars(at)} a year. Don't hold me to it.`;
}

/** The table as it stands after `acts`. The same facts, rules and acts give the same table. */
export function talk(f: Facts, rules: Rules, acts: readonly Act[] = []): Table {
  let waited = f.waited;
  let seats = waited >= WAITS ? [] : f.clubs.map((c) => seatOf(f, rules, c, WAIT_COST ** waited));
  let answer: Table["answer"];
  let signed: Table["signed"];
  const sign = (t: number, name: string, terms: Terms) =>
    (signed = { t, terms, say: signedSay(name, terms) });
  const minimum = (): Terms => ({ years: 1, perYear: rules.min, guaranteed: 0 });
  const counter = (s: Seat, want: Terms) => {
    if (s.final) return;
    const x = legal(want, rules);
    const r = cost(x, s.terms) / s.limit;
    const before = s.terms;
    let outcome: Outcome;
    if (r <= 1) {
      outcome = "met";
      s.terms = x;
      s.final = true;
      s.patience = 0;
    } else if (r <= 1.1) {
      outcome = "moved";
      s.terms = legal(
        { ...s.terms, perYear: s.terms.perYear + (s.limit - s.terms.perYear) * 0.6 },
        rules,
      );
      s.terms.guaranteed = legal(
        { ...s.terms, guaranteed: s.terms.years * s.terms.perYear * shareOf(before) },
        rules,
      ).guaranteed;
      s.patience -= 1;
    } else if (short(s.club) && !s.firm) {
      // (With little choice they move nearly all the way, however much he asked.)
      outcome = "moved";
      s.terms = legal(
        {
          ...s.terms,
          perYear: s.limit * 0.98,
          guaranteed: s.terms.years * s.limit * 0.98 * shareOf(before),
        },
        rules,
      );
      s.patience -= 2;
    } else {
      outcome = "held";
      s.patience -= 2;
    }
    if (s.patience <= 0 && outcome !== "met") {
      // (Far over, and they have other choices: it is gone. Otherwise it is their last offer.)
      if (r > 1.25 && s.club.need < 0.5) {
        outcome = "pulled";
        seats = seats.filter((o) => o !== s);
      }
      s.final = true;
    }
    if (s.terms.perYear !== before.perYear || s.terms.years !== before.years) s.was = before;
    answer = {
      t: s.club.t,
      outcome,
      say: SAY[outcome][Math.floor(hash(f.seed, "say", s.club.t, outcome) * 2)]!,
    };
  };
  for (const [i, a] of acts.entries()) {
    if (signed) break;
    answer = undefined;
    const s = "t" in a ? seats.find((o) => o.club.t === a.t) : undefined;
    if (a.do === "take" && s) sign(s.club.t, s.club.name, s.terms);
    else if (a.do === "turnDown" && s) seats = seats.filter((o) => o !== s);
    else if (a.do === "counter" && s && rules.kind !== "rookie") counter(s, a.terms);
    else if (a.do === "agent") {
      // (Asks only what reads "fair", once from each, then signs the most money in all. It never loses him an offer.)
      for (const o of [...seats]) counter(o, suggest(o, rules));
      answer = undefined;
      const best = [...seats].sort(
        (x, y) => y.terms.perYear * y.terms.years - x.terms.perYear * x.terms.years,
      )[0];
      if (best) sign(best.club.t, best.club.name, best.terms);
    } else if (a.do === "wait" && rules.kind !== "rookie") {
      waited++;
      // (Clubs that hardly needed him have found somebody, the others offer less.)
      seats = waited >= WAITS ? [] : seats.filter((o) => o.club.need >= 0.3 * waited);
      for (const o of seats) {
        o.terms = legal(
          {
            ...o.terms,
            perYear: o.terms.perYear * WAIT_COST,
            guaranteed: o.terms.guaranteed * WAIT_COST,
          },
          rules,
        );
        o.limit *= WAIT_COST;
      }
      const spare = f.reserve?.find((c) => !seats.some((o) => o.club.t === c.t));
      if (spare && waited < WAITS && hash(f.seed, "injury", waited) < 0.18)
        seats.push(seatOf(f, rules, { ...spare, need: 1 }, 1));
    } else if (a.do === "minimum" && !seats.length) {
      // (No club left at all: the sport finds him one (t -1).)
      const c = f.clubs[0] ?? f.reserve?.[0];
      sign(c?.t ?? -1, c?.name ?? "a team", minimum());
    } else if (a.do === "tryout" && !seats.length) {
      const c = f.clubs[0] ?? f.reserve?.[0];
      if (c && hash(f.seed, "tryout", i) < 0.5) sign(c.t, c.name, minimum());
      else waited++;
    }
  }
  const top = (of: (s: Seat) => number) =>
    seats.length > 1 ? [...seats].sort((a, b) => of(b) - of(a))[0] : undefined;
  const money = top((s) => s.terms.perYear * s.terms.years),
    sure = top((s) => s.terms.guaranteed),
    keen = top((s) => s.club.need);
  const offers: Offer[] = seats.map((s) => ({
    t: s.club.t,
    name: s.club.name,
    color: s.club.color,
    terms: s.terms,
    ...(s.was ? { was: s.was } : {}),
    total: s.terms.years * s.terms.perYear,
    chips: [
      s === money ? "Best money" : "",
      s === sure ? "Most guaranteed" : "",
      s === keen ? "Wants you most" : "",
      s.firm && rules.kind !== "rookie" ? "Firm" : "",
    ].filter(Boolean),
    firm: s.firm,
    final: s.final,
    ...(rules.kind === "rookie"
      ? { note: "Rookie deals are set by where you were picked." }
      : s.club.pitch === "tag"
        ? { note: "Franchise tag: one year, all of it guaranteed." }
        : {}),
    roundsLeft: s.final ? 0 : Math.max(0, s.patience),
    suggested: suggest(s, rules),
    ...(f.scout && rules.kind !== "rookie" ? { heard: heardOf(f, rules, s) } : {}),
  }));
  const ways: Table["ways"] =
    signed || offers.length
      ? signed || rules.kind === "rookie" || waited >= WAITS - 1
        ? []
        : ["wait"]
      : ["tryout", "minimum"];
  return {
    offers,
    hand: handOf(f, seats, waited),
    ...(answer ? { answer } : {}),
    limits: rules,
    ways,
    ...(signed ? { signed } : {}),
  };
}
