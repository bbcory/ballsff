/**
 * Fleece or Fair (social/templates/fleece-or-fair): three one-for-one trades, three seconds each to say yes or no, then
 * what the Trade Calculator says. One of each: a fleece, a fair one and a steal, in any order.
 *
 * Every trade is a real question (Jan 2 2027): in the fleece the man you get scores at least as much a game as the one
 * you give, in the steal he scores no more, so points a game alone gives the wrong answer. Values that are neither close
 * nor clearly apart are left out: a 66 for an 87 was stamped FAIR before.
 */
import type { LabPlayer } from "@/lib/lab";
import { isRelevant } from "../post-agent-sense";
import type { BuildInput, BuildResult } from "./shared";
import { playerFacts, round1, seeded, shuffle } from "./shared";

export const id = "fleece-or-fair";
export const offseason = false;

type Verdict = "FLEECE" | "FAIR" | "STEAL";
interface Trade { verdict: Verdict; get: LabPlayer; give: LabPlayer }

/** How far apart two values are, seen from what you get. */
const gap = (get: LabPlayer, give: LabPlayer) => (get.value - give.value) / (get.value + give.value);
/** Same lineup spot: a runner and a receiver can be swapped, a passer or a tight end only for his own kind. */
const spot = (p: LabPlayer) => (p.pos === "RB" || p.pos === "WR" ? "FLEX" : p.pos);

const FITS: Record<Verdict, (get: LabPlayer, give: LabPlayer) => boolean> = {
  FLEECE: (get, give) => gap(get, give) <= -0.1 && gap(get, give) >= -0.35 && get.ppg >= give.ppg,
  STEAL: (get, give) => gap(get, give) >= 0.1 && gap(get, give) <= 0.35 && get.ppg <= give.ppg,
  FAIR: (get, give) => Math.abs(gap(get, give)) <= 0.03 && Math.abs(get.ppg - give.ppg) >= 1,
};

export function build(input: BuildInput): BuildResult {
  const rand = seeded(input.seed);
  const pool = input.pool.players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && !input.recent.has(p.id) && p.games >= 6 && p.ppg >= 9 && p.value >= 40 && isRelevant(p, input.intel))
    .sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : 1)).slice(0, 60);
  const used = new Set<string>(), trades: Trade[] = [];
  // The hardest to find first; two of a kind when one kind has none.
  for (const verdict of ["STEAL", "FLEECE", "FAIR", "FLEECE", "STEAL", "FAIR"] as Verdict[]) {
    if (trades.length === 3 || (trades.length < 3 && trades.filter((t) => t.verdict === verdict).length > 1)) continue;
    const all = pool.flatMap((get) => pool.filter((give) => give !== get && spot(give) === spot(get) && give.team !== get.team && FITS[verdict](get, give)).map((give) => ({ verdict, get, give })))
      .filter((t) => !used.has(t.get.id) && !used.has(t.give.id));
    // Names people know: the better the two together, the likelier.
    const best = all.sort((a, b) => b.get.value + b.give.value - a.get.value - a.give.value).slice(0, 24), t = best[Math.floor(rand() * best.length)];
    if (!t) continue;
    used.add(t.get.id); used.add(t.give.id);
    trades.push(t);
  }
  if (trades.length < 3) return { fail: `Only ${trades.length} good trades for Fleece or Fair today.` };
  const order = shuffle(trades, rand);
  const num = (p: LabPlayer) => { const n = (input.extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const side = (p: LabPlayer) => ({ name: p.name, team: p.team, pos: p.pos, ...num(p), ppg: round1(p.ppg), value: p.value });
  return {
    data: { episode: input.episode, trades: order.map((t) => ({ get: side(t.get), give: side(t.give), verdict: t.verdict })) },
    facts: {
      ids: order.flatMap((t) => [t.get.id, t.give.id]),
      trades: order.map((t) => ({ youGet: playerFacts(t.get, input.intel), youGive: playerFacts(t.give, input.intel), getValue: t.get.value, giveValue: t.give.value, verdict: t.verdict })),
    },
    ask: `This is "Fleece or Fair", a TikTok with three trades. Viewers say yes or no before the Trade Calculator's verdict (FLEECE = decline, STEAL = accept, FAIR = even). The first one: you get ${order[0]!.get.name}, you give ${order[0]!.give.name}.
caption: the TikTok caption, max 300 characters, never gives a verdict away, asks viewers how many of the three they got right, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { trades: Array<Record<"get" | "give", { ppg: number; value: number }>> };
  return d.trades.flatMap((t) => [`${t.get.ppg} ${t.give.ppg}`, `${t.get.value} ${t.give.value}`]);
}
