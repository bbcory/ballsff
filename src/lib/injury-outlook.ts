/**
 * Injury outlook (pure, tested in tests/injury-outlook.test.ts): how bad, how long, and a
 * plain-language read, for the Status page and player cards.
 *
 * Timeline, best source first:
 *   1. the team's own return date (from the report),
 *   2. our own history of the same injury (injury_stints) when there are enough finished cases,
 *   3. typical return-to-play ranges from public sports-medicine references (REFERENCE below),
 *      picked by how severe the report's wording says it is.
 * History and reference are blended when history is thin. Every result says which it used.
 * Reference ranges are typical figures, not a diagnosis; they are always labelled as typical.
 */
import { injuryByKey, sportFamily, type InjuryEntry } from "./injury-library";
import type { SportKey } from "./sports-config";

export type Severity = "mild" | "moderate" | "severe" | "unknown";
type Range = [number, number];
interface Ref { mild: Range; moderate: Range; severe: Range; /** Used when the report doesn't say how bad. */ usual?: Severity; severe_if?: RegExp; moderate_if?: RegExp; grades?: [string, string, string] }

/** Typical weeks to return to play. Sources: AAOS OrthoInfo, Physiopedia, published return-to-play studies. */
export const REFERENCE: Record<string, Ref> = {
  concussion: { mild: [1, 2], moderate: [2, 4], severe: [4, 8], usual: "mild", grades: ["clears protocol quickly", "symptoms linger", "long symptoms or a repeat concussion"] },
  ac_sprain: { mild: [1, 2], moderate: [2, 4], severe: [6, 12], grades: ["grade 1 (stretched)", "grade 2 (partly torn)", "grade 3+ (fully torn, sometimes surgery)"] },
  shoulder_instability: { mild: [1, 3], moderate: [3, 6], severe: [16, 26], severe_if: /surgery|repair|labr(um|al) (tear|repair)/i, grades: ["slipped and went back in", "full dislocation, no surgery", "labrum surgery"] },
  rotator_cuff: { mild: [2, 4], moderate: [4, 8], severe: [20, 36], grades: ["strain", "partial tear", "surgery"] },
  biceps: { mild: [2, 4], moderate: [4, 8], severe: [16, 26], grades: ["strain", "partial tear", "tendon surgery"] },
  ucl: { mild: [4, 8], moderate: [8, 12], severe: [52, 72], severe_if: /tommy john|reconstruct|surgery|internal brace/i, grades: ["sprain, rest and rehab", "partial tear", "Tommy John surgery"] },
  ribs: { mild: [1, 3], moderate: [3, 6], severe: [6, 8], moderate_if: /fractur|broken|crack/i, grades: ["bruise or cartilage", "cracked rib", "multiple or displaced breaks"] },
  oblique: { mild: [2, 3], moderate: [3, 6], severe: [6, 10] },
  sports_hernia: { mild: [2, 4], moderate: [4, 6], severe: [6, 12], grades: ["rest and rehab", "lingering", "surgery"] },
  hip_flexor: { mild: [1, 2], moderate: [2, 4], severe: [4, 8] },
  groin: { mild: [1, 2], moderate: [3, 6], severe: [8, 12] },
  glute: { mild: [1, 2], moderate: [2, 4], severe: [4, 8] },
  quad: { mild: [1, 2], moderate: [3, 6], severe: [6, 12] },
  hamstring: { mild: [1, 3], moderate: [3, 6], severe: [8, 16], grades: ["grade 1 (tightness, small strain)", "grade 2 (partial tear)", "grade 3 (full tear)"] },
  acl: { mild: [36, 52], moderate: [36, 52], severe: [36, 52], usual: "severe", grades: ["", "", "reconstruction surgery, 9 to 12 months"] },
  mcl: { mild: [1, 3], moderate: [3, 6], severe: [6, 12], grades: ["grade 1 (stretched)", "grade 2 (partly torn)", "grade 3 (fully torn)"] },
  meniscus: { mild: [2, 4], moderate: [4, 8], severe: [16, 26], usual: "moderate", severe_if: /repair/i, moderate_if: /trim|scope|arthroscop|clean|meniscectomy|surgery/i, grades: ["playing through it", "trimmed (scope)", "stitched back together (repair)"] },
  patellar: { mild: [1, 4], moderate: [4, 8], severe: [36, 52], severe_if: /ruptur|torn patellar|tendon (tear|surgery)/i, grades: ["tendon soreness", "kneecap dislocation", "torn patellar tendon"] },
  fracture_leg: { mild: [6, 10], moderate: [10, 16], severe: [16, 36], usual: "moderate", severe_if: /tibia|compound|displaced|rod|surgery/i, grades: ["small break (often fibula)", "clean break", "tibia or surgery"] },
  calf: { mild: [1, 3], moderate: [3, 6], severe: [6, 12] },
  achilles: { mild: [1, 4], moderate: [4, 10], severe: [36, 52], severe_if: /ruptur|torn|tear|surgery/i, grades: ["tendon soreness", "strain or partial tear", "torn Achilles, 9 to 12 months"] },
  high_ankle: { mild: [2, 4], moderate: [4, 8], severe: [8, 14], usual: "moderate", severe_if: /surgery|tightrope/i, grades: ["mild", "typical", "surgery (tightrope)"] },
  ankle: { mild: [0.5, 2], moderate: [2, 4], severe: [4, 8], grades: ["rolled ankle", "partly torn ligament", "fully torn ligament"] },
  lisfranc: { mild: [4, 8], moderate: [8, 12], severe: [20, 36], severe_if: /surgery|fractur|dislocat/i, grades: ["sprain", "unstable sprain", "surgery"] },
  turf_toe: { mild: [1, 3], moderate: [3, 6], severe: [12, 20], grades: ["grade 1", "grade 2", "grade 3 or surgery"] },
  plantar: { mild: [1, 3], moderate: [3, 6], severe: [6, 12], grades: ["sore", "partial tear", "rupture"] },
};

const NOT = /\b(no|not|without|avoid\w*|won't need|doesn't need|does not need|will not need|ruled out|negative for)\s+(a\s+|any\s+|significant\s+|major\s+)?(surgery|fracture|break|tear|structural damage|ligament damage)\b/gi;
const SEVERE = /\bgrade\s*(3|iii)\b|ruptur|\btorn\b|complete tear|full tear|\bsurgery\b|surgical|season[- ]ending|out for (the )?(season|year)|avulsion|displaced/i;
const MODERATE = /\bgrade\s*(2|ii)\b|moderate|partial(ly)? (tear|torn)|week[- ]to[- ]week|multiple weeks|several weeks|a few weeks|extended (time|absence)|significant/i;
const MILD = /\bgrade\s*(1|i)\b|\bmild\b|\bminor\b|slight|day[- ]to[- ]day|tweak|precaution|low[- ]grade|limited (in )?practice|full participant|expected to play|no structural damage|soreness|tightness/i;
const SEASON_OVER = /season[- ]ending|out for (the )?(rest of the )?(season|year)|miss(es)? the (rest|remainder) of the season|will not return this season/i;

/** How bad the report's own wording says it is. */
export function severityOf(key: string | null, text: string): Severity {
  const ref = key ? REFERENCE[key] : undefined;
  const clean = text.replace(NOT, " no structural damage ");
  if (ref?.severe_if?.test(clean)) return "severe";
  if (ref?.moderate_if?.test(clean)) return "moderate";
  if (SEVERE.test(clean)) return "severe";
  if (MODERATE.test(clean)) return "moderate";
  if (MILD.test(clean)) return "mild";
  return ref?.usual ?? "unknown";
}

export interface OutlookInput {
  key: string | null;
  sport: SportKey;
  level: string;
  /** Raw status ("Injured Reserve", "Out"). */
  status?: string;
  text: string;
  /** First day we saw him on the report (YYYY-MM-DD). */
  since?: string | null;
  returnDate?: string | null;
  history?: { low: number; median: number; high: number; cases: number } | null;
  now?: Date;
}
export interface Outlook {
  severity: Severity;
  /** True when the report itself said how bad (not our default for this injury). */
  stated: boolean;
  basis: "team" | "history" | "blend" | "reference" | "none";
  /** Whole typical window in weeks from the day he got hurt. */
  lowWeeks: number | null;
  highWeeks: number | null;
  weeksIn: number | null;
  /** Dates of the realistic return window. */
  earliest: string | null;
  latest: string | null;
  seasonOver: boolean;
  /** 0–1 through the typical window (for the bar). */
  progress: number | null;
  /** Headline: "Back around Dec 6 – Dec 20". */
  label: string;
  /** Short chip: "2–4 wks left". */
  short: string;
  /** Where the timeline came from, in words. */
  source: string;
}

const WEEK = 7 * 86_400_000;
const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** A YYYY-MM-DD day as local noon, so date math never slips a day across time zones. */
const day = (s: string) => new Date(`${s.slice(0, 10)}T12:00:00`).getTime();
const r1 = (n: number) => Math.round(n * 10) / 10;
const wk = (n: number) => (n < 1 ? "under a week" : `${Math.round(n)} wk${Math.round(n) === 1 ? "" : "s"}`);

export function injuryOutlook(i: OutlookInput): Outlook {
  const now = i.now ?? new Date();
  const severity = severityOf(i.key, i.text);
  const weeksIn = i.since ? Math.max(0, r1((now.getTime() - day(i.since)) / WEEK)) : null;
  const stated = severity !== "unknown" && severityOf(null, i.text) !== "unknown" || Boolean(i.key && (REFERENCE[i.key]?.severe_if?.test(i.text) || REFERENCE[i.key]?.moderate_if?.test(i.text)));
  const base: Outlook = { severity, stated, basis: "none", lowWeeks: null, highWeeks: null, weeksIn, earliest: null, latest: null, seasonOver: false, progress: null, label: "", short: "", source: "" };
  if (SEASON_OVER.test(i.text)) return { ...base, seasonOver: true, severity: "severe", label: "Out for the season", short: "Season over", source: "From the team's announcement" };

  // 1. The team's own date.
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i.returnDate ?? "");
  if (m) {
    const back = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const left = (back.getTime() - now.getTime()) / WEEK;
    if (left > -0.2) {
      const total = (weeksIn ?? 0) + Math.max(0, left);
      return { ...base, basis: "team", lowWeeks: r1(total), highWeeks: r1(total), earliest: iso(back), latest: iso(back), progress: total > 0 ? Math.min(1, (weeksIn ?? 0) / total) : null, label: `Expected back ${fmt(back)}`, short: left < 1 ? "This week" : `${wk(left)} left`, source: "Date given on the injury report" };
    }
  }

  // 2/3. History, reference, or both.
  const ref = i.key ? REFERENCE[i.key] : undefined;
  const refRange: Range | null = ref ? (severity === "unknown" ? [ref.mild[0], ref.moderate[1]] : ref[severity]) : null;
  const h = i.history && i.history.cases >= 3 ? i.history : null;
  let range: Range | null = null;
  let basis: Outlook["basis"] = "none";
  // Our history mixes every severity, so a report that says how bad it is trusts the reference more.
  if (h && h.cases >= 8 && (severity === "unknown" || !refRange)) { range = [h.low, h.high]; basis = "history"; }
  else if (h && refRange && severity === "unknown") { range = [(h.low + refRange[0]) / 2, (h.high + refRange[1]) / 2]; basis = "blend"; }
  else if (refRange) { range = refRange; basis = "reference"; }
  else if (h) { range = [h.low, h.high]; basis = "history"; }
  if (!range) return { ...base, label: i.level === "out" ? "No timeline given" : "Game-time decision", short: "", source: "The report doesn't say enough to estimate" };

  let [low, high] = range;
  // NFL injured reserve: at least four games.
  if ((i.sport === "nfl") && /injured reserve|^ir$/i.test(i.status ?? "")) { low = Math.max(low, 4); high = Math.max(high, low + 1); }
  const source = basis === "history" ? `From ${h!.cases} past cases of this injury` : basis === "blend" ? `Typical range, adjusted by ${h!.cases} past cases` : `Typical for ${severity === "unknown" ? "this injury" : `a ${severity} one`} (sports-medicine references)`;
  const start = i.since ? day(i.since) : now.getTime();
  const earliestD = new Date(Math.max(now.getTime(), start + low * WEEK));
  const latestD = new Date(Math.max(now.getTime(), start + high * WEEK));
  const leftLow = Math.max(0, low - (weeksIn ?? 0)), leftHigh = Math.max(0, high - (weeksIn ?? 0));
  const out: Outlook = { ...base, basis, lowWeeks: r1(low), highWeeks: r1(high), earliest: iso(earliestD), latest: iso(latestD), progress: high > 0 ? Math.min(1, (weeksIn ?? 0) / high) : null, source, label: "", short: "" };
  const playing = !/^(out)$/i.test(i.level);
  if (leftHigh <= 0.3) {
    out.label = playing ? "Should be close to full go" : "Past the usual window, could return any week";
    out.short = "Any week now";
  } else if (playing) {
    out.label = `Could play through it; when players sit it's usually ${low < 1 ? "up to" : `${Math.round(low)} to`} ${Math.round(high)} wk${Math.round(high) === 1 ? "" : "s"}`;
    out.short = "Game-time call";
  } else if (high >= 30) {
    out.label = `Long-term: back around ${earliestD.toLocaleDateString("en-US", { month: "short", year: "numeric" })} to ${latestD.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
    out.short = `${Math.round(leftLow / 4.3)}–${Math.round(leftHigh / 4.3)} mos left`;
  } else {
    out.label = leftLow < 0.5 ? `Could be back by ${fmt(latestD)}` : `Back around ${fmt(earliestD)} to ${fmt(latestD)}`;
    out.short = leftLow < 0.5 ? `Up to ${wk(leftHigh)} left` : `${Math.round(leftLow)}–${Math.round(leftHigh)} wks left`;
  }
  return out;
}

const firstSentence = (s: string) => (/^.*?[.!?](?=\s|$)/.exec(s.trim())?.[0] ?? s).trim();
const article = (s: string) => (/^[aeiou]/i.test(s) ? "an" : "a");

/** Two or three plain sentences: what it is, how long, what to expect when he's back. */
export function plainRead(o: { name: string; position?: string; sport: SportKey; entry: InjuryEntry | null; reason: string; outlook: Outlook; level: string; side?: string | undefined }): string {
  const first = o.name.split(" ").slice(-1)[0] ?? o.name;
  const e = o.entry;
  const out: string[] = [];
  if (e) {
    const ref = REFERENCE[e.key];
    const idx = o.outlook.severity === "mild" ? 0 : o.outlook.severity === "moderate" ? 1 : o.outlook.severity === "severe" ? 2 : -1;
    const grade = idx >= 0 && o.outlook.stated ? (ref?.grades as string[] | undefined)?.[idx] : "";
    const nm = e.name.toLowerCase().replace("acl", "ACL").replace("mcl", "MCL").replace("ucl", "UCL").replace("(ac joint)", "(AC joint)").replace("achilles", "Achilles").replace("lisfranc", "Lisfranc").replace("tommy john", "Tommy John");
    out.push(`${first} has ${article(nm)} ${nm}${o.side ? ` (${o.side.toLowerCase()} side)` : ""}${grade ? `: ${grade}` : ""}. ${firstSentence(e.what)}`);
  } else {
    out.push(o.reason ? `The team has listed ${first} with "${o.reason.toLowerCase()}" and hasn't said more.` : `The team hasn't said what ${first}'s injury is.`);
  }
  const k = o.outlook;
  if (k.seasonOver) out.push("He's done for the season.");
  else if (k.basis === "team") out.push(`${k.label}, the date on the injury report.`);
  else if (k.basis !== "none") {
    const inn = k.weeksIn != null && k.weeksIn >= 1 ? `He's ${wk(k.weeksIn)} in. ` : "";
    out.push(`${inn}${k.label}.`);
  } else if (o.level !== "out") out.push("He has a chance to play; watch the final practice report.");
  const fam = sportFamily(o.sport);
  const eff = e && fam ? e.effects[fam] : undefined;
  if (eff && !k.seasonOver) out.push(firstSentence(eff));
  return out.join(" ");
}

/** Doctor and team talk in plain words. Only the terms that appear in the report are shown. */
export const GLOSSARY: { match: RegExp; term: string; plain: string }[] = [
  { match: /\bsprain/i, term: "Sprain", plain: "A stretched or torn ligament (the bands that hold a joint together)." },
  { match: /\bstrain/i, term: "Strain", plain: "A stretched or torn muscle or tendon. A 'pulled' muscle." },
  { match: /\bcontusion/i, term: "Contusion", plain: "A deep bruise." },
  { match: /\bgrade\s*(1|2|3|i{1,3})\b/i, term: "Grade 1 / 2 / 3", plain: "How much is torn: 1 is stretched, 2 is partly torn, 3 is fully torn." },
  { match: /\bmri\b/i, term: "MRI", plain: "A scan that shows soft tissue (ligaments, muscle, cartilage) to see how bad the damage is." },
  { match: /\bx-?rays?\b/i, term: "X-ray", plain: "A scan for broken bones. A clean X-ray doesn't rule out ligament or muscle damage." },
  { match: /week[- ]to[- ]week/i, term: "Week-to-week", plain: "Expected to miss multiple games; checked again each week." },
  { match: /day[- ]to[- ]day|\bdtd\b/i, term: "Day-to-day", plain: "Minor. Could play in the next game or two." },
  { match: /injured reserve|\bir\b/i, term: "Injured reserve (IR)", plain: "Off the active roster. In the NFL that's at least four games." },
  { match: /\bpup\b|physically unable/i, term: "PUP list", plain: "Not ready after an offseason injury. Must miss at least the first four games." },
  { match: /\bprotocol\b/i, term: "Concussion protocol", plain: "Five steps a player must pass, cleared by an independent doctor, before he can play." },
  { match: /non-?contact/i, term: "Non-contact injury", plain: "Happened without being hit. For knees and Achilles that's often a sign of a tear." },
  { match: /arthroscop|\bscope\b|scoped/i, term: "Scope (arthroscopy)", plain: "Minor surgery through small cuts with a camera, usually to clean up or trim tissue." },
  { match: /\blabrum|labral/i, term: "Labrum", plain: "The cartilage ring that keeps the shoulder or hip in its socket." },
  { match: /meniscus/i, term: "Meniscus", plain: "The cartilage cushion in the knee. Trimming it heals fast; stitching it takes months." },
  { match: /syndesmo|high[- ]ankle/i, term: "High ankle sprain", plain: "The ligaments above the ankle that hold the two leg bones together. Slower to heal than a normal rolled ankle." },
  { match: /\bturf toe/i, term: "Turf toe", plain: "A sprained big-toe joint. Small injury, but it takes away the push-off." },
  { match: /\bfractur|\bbroken\b/i, term: "Fracture", plain: "A broken bone. 'Hairline' or 'stress' fractures are small cracks." },
  { match: /\bstinger|\bburner/i, term: "Stinger", plain: "A pinched nerve in the neck or shoulder that sends burning pain down the arm for a short time." },
  { match: /limited (participant|in practice|practice)|\blp\b/i, term: "Limited in practice", plain: "Did part of practice. A good sign if it follows a missed practice." },
  { match: /did not practice|\bdnp\b|missed practice/i, term: "Did not practice (DNP)", plain: "Sat out. On a Friday it usually means he won't play." },
  { match: /\bquestionable\b/i, term: "Questionable", plain: "About 50/50 to play. Most questionable players do end up playing." },
  { match: /\bdoubtful\b/i, term: "Doubtful", plain: "Very unlikely to play." },
  { match: /tightrope/i, term: "Tightrope surgery", plain: "A brace stitched inside a high ankle sprain so it heals faster and stronger." },
  { match: /tommy john/i, term: "Tommy John surgery", plain: "Rebuilding the elbow ligament with a tendon. Pitchers miss a year or more." },
  { match: /\bacl\b/i, term: "ACL", plain: "The main stabilizing ligament in the middle of the knee. A tear needs surgery." },
  { match: /\bmcl\b/i, term: "MCL", plain: "The ligament on the inside of the knee. Usually heals without surgery." },
];

export function glossaryFor(text: string, max = 4) {
  return GLOSSARY.filter((g) => g.match.test(text)).slice(0, max);
}

export { injuryByKey };
