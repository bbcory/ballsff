/**
 * Career: "How you got here" (Cory, Dec 30): high school, the offers, signing day, the chart, the draft, contracts and teams,
 * one line each with the number that counts. Read from what a save already holds, so careers made before it show what they
 * have; a part with nothing in it isn't there. Pure: the page only draws it.
 */
import type { CareerSave, Fact } from "./contract";
import { school } from "./nfl/world/schools";
import type { NflWorld } from "./nfl/world/state";
import { ord } from "./nfl/world/util";

export interface HowLine {
  what: string;
  /** The number that counts, ready to show. */
  num?: string;
  /** A second, quieter line. */
  note?: string;
  /** The team or school it was at, for its colors and his picture in them. */
  team?: Colors;
  /** The schools behind the number. */
  schools?: (Colors & { name: string })[];
}
export interface Colors {
  c: string;
  c2: string;
  ab: string;
}
export interface HowPart {
  id: "school" | "offers" | "signing" | "chart" | "draft" | "contracts" | "teams";
  title: string;
  lines: HowLine[];
}

/** Stored facts carry the year they happened. */
type Kept = Fact & { s?: number };
const years = (n: number) => `${n} year${n === 1 ? "" : "s"}`;
const schools = (abs: readonly string[]) => abs.map((ab) => school(ab).name).join(", ");
/** The page talks to him; some of what was stored talks about him. */
const toYou = (t: string) => t.replace(/\bHis\b/g, "Your").replace(/\bhis\b/g, "your").replace(/\bhim\b/g, "you");

export function howHere(save: CareerSave): HowPart[] {
  const facts = save.facts as Kept[];
  const of = (...k: string[]) => facts.filter((f) => k.includes(f.k));
  const w = save.world as Partial<NflWorld>;
  const football = save.sport === "nfl";
  const hs = football ? w.hs : undefined;
  const parts: HowPart[] = [];
  const colors = (ab: string) => {
    const s = school(ab);
    return s.ab === ab ? { c: s.c, c2: s.c2, ab } : undefined;
  };
  const club = (ab: unknown) => {
    const t = football ? w.pro?.league.teams.find((x) => x.ab === ab) : undefined;
    return t ? { team: { c: t.c, c2: t.c2, ab: t.ab } } : {};
  };
  const add = (id: HowPart["id"], title: string, lines: HowLine[]) => void (lines.length && parts.push({ id, title, lines }));

  add("school", "High school", (hs?.run.games ?? []).filter((g) => g.res).map((g) => ({ what: `${g.home ? "" : "at "}${g.vs.name}`, num: `${g.res!.won ? "W" : "L"} ${g.res!.us}-${g.res!.them}`, ...(g.res!.line ? { note: g.res!.line.replace(/ · 0 rec, [1-9]\d* yds?(, \d+ TD)?/, "") } : {}) })));

  const offers = w.came?.offers ?? hs?.offers.length ?? 0, pulled = w.came?.pulled ?? hs?.pulled ?? [];
  add("offers", "Who came calling", [
    ...(hs && offers ? [{ what: "Schools that offered", num: String(offers), note: schools(hs.offers.slice(0, 5)) + (hs.offers.length > 5 ? " and more" : ""), schools: hs.offers.slice(0, 8).map((ab) => ({ ...(colors(ab) ?? { c: "", c2: "", ab }), name: school(ab).name })) }] : []),
    ...(football && pulled.length ? [{ what: "Pulled their offer", num: String(pulled.length), note: schools(pulled) }] : []),
  ]);

  add("signing", "Signing day", of("commit", "walkon").filter((f, i, all) => !(f.k === "commit" && all.some((x) => x.k === "walkon" && x.v === f.v))).map((f) => {
    const team = football && typeof f.v === "string" ? colors(f.v) : undefined;
    return { what: f.t ?? "Signed", ...(f.s ? { num: String(f.s) } : {}), ...(team ? { team } : {}) };
  }));

  const at = football ? (w.came?.ab ?? hs?.signed) : undefined, place = at ? hs?.spot?.[at] : undefined;
  add("chart", "The depth chart", at && place ? [{ what: `Where you came in at ${school(at).name}`, num: ord(place) }] : []);

  const pick = of("draft.pick").at(-1), round = of("draft.round").at(-1), none = of("draft.undrafted").at(-1);
  // Draft day is told once: joining that club, and a trade to get him, belong to the draft card. Teams begins after it.
  const moves = of("team", "trade").filter((f) => f.t);
  const joined = pick ? moves.find((f) => f.k === "team" && f.t!.startsWith("Joined")) : undefined;
  let after = 0;
  if (joined) while (moves[after]?.v === joined.v) after++;
  const swap = moves.slice(0, after).find((f) => f.k === "trade");
  const note = [round?.v ? `Round ${round.v}` : "", swap ? toYou(swap.t!) : ""].filter(Boolean).join(" · ");
  add("draft", "The draft", pick ? [{ what: toYou(pick.t ?? "Drafted"), num: `No. ${pick.v}`, ...(note ? { note } : {}), ...club(joined?.v) }] : none ? [{ what: "Went undrafted", ...(none.s ? { num: String(none.s) } : {}) }] : []);

  add("contracts", "Contracts", of("contract").map((f) => ({ what: toYou(f.t ?? "Signed a contract"), ...(typeof f.v === "number" ? { num: years(f.v) } : {}) })));

  // (Every club in the order he joined them after that. The number is the season it happened.)
  add("teams", "Teams", moves.slice(after).filter((f, i, all) => (i ? f.v !== all[i - 1]!.v : !joined || f.v !== joined.v)).map((f) => ({ what: toYou(f.t!), ...(f.s ? { num: String(f.s) } : {}), ...club(f.v) })));
  return parts;
}
