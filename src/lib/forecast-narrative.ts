/**
 * Detail-driven write-ups for prediction-engine forecasts. Every sentence is
 * chosen from the evidence present; phrasing rotates by variant and skips
 * anything in `previous`, so regenerating never recycles a used take.
 * Casual, specific, no invented facts, no betting language.
 */
import { CALL_LABEL, CALL_WEIGHTS, type Evidence, type Forecast, type ForecastCall } from "./prediction-engine";

export interface ForecastWriteup { headline: string; thesis: string; evidence: string[]; counter: string | null; script: string | null; action: string; full: string }

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
const pick = (xs: string[], seed: number) => xs[seed % xs.length] ?? "";
const last = (n: string) => n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, "").split(" ").slice(-1)[0] || n;
const sent = (s: string) => s.replace(/[.!?]+$/, "") + ".";

function thesis(f: Forecast, call: ForecastCall, seed: number) {
  const L = last(f.player.name), c = f.confidence >= 70 ? "strong" : f.confidence >= 50 ? "solid" : "early";
  const opts: Record<ForecastCall, string[]> = {
    breakout: [`${L} has the profile of a player about to outrun his ${f.pos} rank`, `The underlying work says ${L} is closer to a jump than his ranking suggests`, `${L} is one of the cleaner breakout setups at ${f.pos} right now — ${c} signal`, `There's a real case that ${L}'s best stretch is ahead of him`],
    buy_low: [`${L}'s price looks cheaper than his role`, `The box score is underselling what ${L} is actually doing`, `${L} is a ${c} buy-low: the work is there, the points haven't followed yet`, `If someone's frustrated with ${L}, this is the window to ask`],
    sell_high: [`${L}'s recent scoring is running ahead of the work behind it`, `This looks like the top of ${L}'s market`, `${L} is a ${c} sell-high — the points are louder than the usage`, `I'd be shopping ${L} while the last few games are fresh in people's minds`],
    hold: [`${L} doesn't have a strong lean either way right now`, `The signals on ${L} mostly cancel out`, `${L} is a hold — nothing in the data is pushing hard`],
  };
  return pick(opts[call], seed);
}

const bridges = ["", "On top of that, ", "Also worth noting: ", "Then there's this — ", "Backing it up, ", "Another piece: "];
function evidenceLine(e: Evidence, seed: number, i: number) {
  const b = i === 0 ? "" : pick(bridges, seed + i);
  const body = b ? e.detail.charAt(0).toLowerCase() + e.detail.slice(1) : e.detail;
  return sent(b + body);
}

function counterLine(e: Evidence | undefined, seed: number) {
  if (!e) return null;
  const lead = pick(["The pushback: ", "What could go wrong: ", "The part that gives me pause: ", "Fair counterpoint — "], seed);
  return sent(lead + e.detail.charAt(0).toLowerCase() + e.detail.slice(1));
}

function scriptLine(f: Forecast, seed: number) {
  const s = f.script, L = last(f.player.name);
  if (!s.length) return null;
  const ease = s.filter((w) => w.ease !== null);
  const soft = ease.filter((w) => (w.ease ?? 0) >= 8).map((w) => w.opp), tough = ease.filter((w) => (w.ease ?? 0) <= -8).map((w) => w.opp);
  const parts: string[] = [];
  const w0 = s[0];
  if (!w0) return null;
  if (w0.script === "trailing" && f.pos !== "RB") parts.push(pick([`Week ${w0.week} sets up as a catch-up spot for his offense, which tends to push volume to pass catchers`, `As an underdog in Week ${w0.week}, his team should be throwing late`], seed));
  else if (w0.script === "leading" && f.pos === "RB") parts.push(pick([`Being favored in Week ${w0.week} usually means a clock-killing second half — good for a lead back`, `A Week ${w0.week} lead would hand him late carries`], seed));
  else if (w0.script === "shootout") parts.push(`Week ${w0.week}'s ${w0.total}-point total is one of the more pass-happy spots on the slate`);
  if (soft.length) parts.push(`${soft.join(" and ")} ${soft.length > 1 ? "have" : "has"} been giving up above-average points to ${f.pos}s`);
  if (tough.length) parts.push(`${tough.join(" and ")} ${tough.length > 1 ? "are" : "is"} a tougher draw`);
  if (!parts.length) return null;
  return sent(pick([`Looking ahead for ${L}: `, "Schedule-wise, ", "Game script and matchups: "], seed + 3) + parts.join("; "));
}

function actionLine(f: Forecast, call: ForecastCall, seed: number) {
  const L = last(f.player.name), hedge = f.confidence < 50 ? " — but it's an early read, so size it small" : "";
  const opts: Record<ForecastCall, string[]> = {
    breakout: [`Stash or add ${L} before the points catch up${hedge}`, `I'd get ${L} on the roster now rather than chase after the big week${hedge}`],
    buy_low: [`Send a modest offer for ${L} and see if the manager bites${hedge}`, `Ask about ${L} without overpaying — let the role do the work${hedge}`],
    sell_high: [`Shop ${L} for a steadier piece while his recent line looks great${hedge}`, `Listen to offers on ${L}; don't hand him away, but this is his peak price${hedge}`],
    hold: [`Keep ${L} and re-check after next week's usage`, `No move needed on ${L} yet`],
  };
  return sent(pick(opts[call], seed));
}

export function forecastWriteup(f: Forecast, opts: { call?: ForecastCall; variant?: number; previous?: readonly string[] } = {}): ForecastWriteup {
  const call = opts.call ?? f.call;
  const seen = new Set((opts.previous ?? []).map((s) => s.trim().toLowerCase()));
  for (let attempt = 0; attempt < 24; attempt++) {
    const seed = hash(`${f.id}:${call}:${(opts.variant ?? 0) + attempt * 7}`);
    // An explicit board selection may differ from the strongest call; never reuse the wrong support.
    const weights = call === "hold" ? {} : CALL_WEIGHTS[call];
    const direction = (e: Evidence) => { const weight = weights[e.key]; return e.scale === "context" ? (call === "sell_high" ? 50-e.score : e.score-50)*.3 : typeof weight === "number" ? (weight>0 ? e.score-50 : 50-e.score)*Math.abs(weight) : 0; };
    const supports = f.evidence.filter(e=>direction(e)>1.2).sort((a,b)=>direction(b)-direction(a));
    const contextual = supports.filter(e => e.scale === "context");
    const order = [...contextual.slice(0,1), ...rotate(supports.filter(e => !contextual.includes(e)).slice(0,4),seed)];
    const evidence = order.slice(0, 3).map((e, i) => evidenceLine(e, seed, i));
    const opposing = f.evidence.filter(e=>direction(e)<-1.2).sort((a,b)=>direction(a)-direction(b));
    const counter = counterLine(opposing[seed % Math.max(1, Math.min(2, opposing.length))], seed);
    const script = scriptLine(f, seed);
    const t = sent(thesis(f, call, seed));
    const action = actionLine(f, call, seed);
    const full = [t, ...evidence, counter, script, action].filter(Boolean).join(" ");
    if (seen.has(full.toLowerCase()) && attempt < 23) continue;
    return { headline: `${CALL_LABEL[call]}: ${f.player.name}`, thesis: t, evidence, counter, script, action, full };
  }
  return { headline: f.player.name, thesis: "", evidence: [], counter: null, script: null, action: "", full: "" };
}

function rotate<T>(xs: T[], seed: number) {
  if (xs.length < 2) return xs;
  // Keep the strongest first most of the time; swap 2nd/3rd for variety.
  const [a, ...rest] = xs;
  return a === undefined ? xs : seed % 3 === 0 ? [a, ...rest.reverse()] : xs;
}
