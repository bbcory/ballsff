/**
 * Birthday Picks (social/templates/birthday-picks): "your birthday picks your RB1". Each day (or month, or
 * last phone digit) maps to the real player at one position who wears that number; the best and worst
 * draws get called out. Needs extra.jerseys (NFL) or extra.nba (basketball season).
 */
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, ordinal, round1, seeded, shuffle, SKILL } from "./shared";

export const id = "birthday-picks";
export const offseason = true;

type Mode = "birthday" | "month" | "digit";
const KEYS: Record<Mode, number[]> = {
  birthday: Array.from({ length: 31 }, (_, i) => i + 1),
  month: Array.from({ length: 12 }, (_, i) => i + 1),
  digit: Array.from({ length: 10 }, (_, i) => i),
};
const SLOT: Record<string, string> = { QB: "QB1", RB: "RB1", WR: "WR1", TE: "TE1", FLEX: "FLEX", NBA: "STARTER" };
/** FLEX = running backs, receivers and tight ends together: the only pool that covers every day of the month. */
const FLEX = ["RB", "WR", "TE"];

interface Cand { id: string; name: string; team: string; pos: string; number: number; stat: number }

export function build(input: BuildInput): BuildResult {
  const rand = seeded(input.seed);
  const nba = input.extra?.nba;
  const jerseys = input.extra?.jerseys;
  const nbaCands: Cand[] = (nba ?? []).filter((p) => p.games >= 5 && /^\d{1,2}$/.test(p.number)).map((p) => ({ id: p.id, name: p.name, team: p.team, pos: p.pos, number: Number(p.number), stat: round1(p.fpg) }));
  const nflCands = (pos: string): Cand[] => (jerseys ? input.pool.players : [])
    .filter((p) => (pos === "FLEX" ? FLEX.includes(p.pos) : p.pos === pos) && p.games >= 3 && p.ppg > 0 && /^\d{1,2}$/.test(jerseys?.[p.id] ?? ""))
    .map((p) => ({ id: p.id, name: p.name, team: p.team, pos: p.pos, number: Number(jerseys![p.id]), stat: round1(p.ppg) }));
  if (!jerseys && !nbaCands.length) return { fail: "Birthday Picks needs jersey numbers (extra.jerseys) or NBA players (extra.nba)." };
  // Try mode x position combos in a seeded order; the first grid that is mostly filled wins.
  const modes = shuffle(["birthday", "birthday", "birthday", "month", "month", "digit"] as Mode[], rand);
  // Single positions first (they read best when they fill the grid), FLEX when none can.
  const positions = [...shuffle([...SKILL] as string[], rand), "FLEX"];
  if (nbaCands.length && rand() < 0.35) positions.unshift("NBA");
  for (const mode of [...new Set(modes)]) for (const pos of positions) {
    const cands = pos === "NBA" ? nbaCands : nflCands(pos);
    // Digit mode: the number ENDS in your phone's last digit (so 0-9 always has someone).
    const match = (c: Cand, k: number) => (mode === "digit" ? c.number % 10 === k : c.number === k);
    const cells = KEYS[mode].map((k) => {
      const best = cands.filter((c) => match(c, k)).sort((a, b) => b.stat - a.stat)[0];
      return best
        ? { key: k, id: best.id, name: best.name, team: best.team, number: best.number, stat: `${best.stat} ${pos === "NBA" ? "FPG" : "PPG"}`, val: best.stat }
        : { key: k, name: "Waiver wire", none: true as const };
    });
    const real = cells.map((c, i) => ({ c, i })).filter((x) => !("none" in x.c));
    // Every day (month, digit) gets a real player. Dec 19, 2026: a grid that was 60% full posted with
    // nine days reading "Waiver wire". The one exception (Jan 2 2027, nobody healthy wore 31 and there was no
    // birthday video at all): a single day without a player is a free pick, and that is its own little prize.
    if (real.length < cells.length - (mode === "birthday" ? 1 : 0)) continue;
    const r = finish(input, mode, pos, cells, real);
    if (!("fail" in r)) return r;
  }
  return { fail: "No position (or FLEX) has a player for every number." };
}

type Cell = { key: number; name: string; none: true } | { key: number; id: string; name: string; team: string; number: number; stat: string; val: number };

function finish(input: BuildInput, mode: Mode, pos: string, cells: Cell[], real: Array<{ c: Cell; i: number }>): BuildResult {
  const useNba = pos === "NBA";
  const unit = useNba ? "FPG" : "PPG";
  // Best and worst are the real best and worst on the grid. Picking them from "fresh" players only
  // (Dec 18, 2026) called Kenneth Walker (22.6) the best draw while Chuba Hubbard (23.3) sat on the grid.
  if (real.length < 2) return { fail: "Too few players on the grid." };
  const byVal = [...real].sort((a, b) => (b.c as { val: number }).val - (a.c as { val: number }).val);
  const best = byVal[0]!, worst = byVal[byVal.length - 1]!;
  const isRecent = (x: { c: Cell }) => input.recent.has((x.c as { id: string }).id);
  if (isRecent(best) && isRecent(worst)) return { fail: "The best and worst picks were both used in the last three days." };
  const bc = best.c as { key: number; name: string; stat: string; val: number; id: string };
  const wc = worst.c as { key: number; name: string; stat: string; val: number; id: string };
  const lead = (k: number) => (mode === "birthday" ? `BORN ON THE ${ordinal(k).toUpperCase()}?` : mode === "month" ? `BORN IN MONTH ${k}?` : `PHONE ENDS IN ${k}?`);
  const slot = SLOT[pos] ?? "PICK";
  const title = mode === "birthday" ? ["YOUR BIRTHDAY PICKS", `YOUR ${slot}`] : mode === "month" ? ["YOUR BIRTH MONTH PICKS", `YOUR ${slot}`] : ["LAST DIGIT OF YOUR PHONE", `= YOUR ${slot}`];
  const what = mode === "birthday" ? "birthday" : mode === "month" ? "birth month" : "phone's last digit";
  const who = useNba ? "player" : pos === "FLEX" ? "RB, WR or TE" : pos;
  const noteText = mode === "digit" ? `The ${who} whose number ends in your phone's last digit.` : `The ${who} who wears your ${what}'s number.`;
  const data = {
    episode: input.episode, mode, league: useNba ? "NBA" : "NFL", pos,
    eyebrow: eyebrow(`EP ${input.episode}`, useNba ? "NBA" : `${input.pool.season} PPR`),
    title_top: title[0], title_gold: title[1],
    note: noteText,
    cells: cells.map((c) => ("none" in c ? { key: c.key, name: "Anybody", free: true } : { key: c.key, name: c.name, team: c.team, number: c.number, stat: c.stat })),
    best: best.i, worst: worst.i,
    best_line: [lead(bc.key), bc.name.toUpperCase(), `${bc.stat}. You eat.`],
    worst_line: [lead(wc.key), wc.name.toUpperCase(), `${wc.stat}. Rough.`],
    cta: `Comment your ${what}.`, cta_sub: "Tag whoever got the worst draw.",
  };
  const facts = {
    ids: [bc.id, wc.id], mode, position: pos, league: useNba ? "NBA" : "NFL", unit,
    best: { key: bc.key, name: bc.name, value: bc.val }, worst: { key: wc.key, name: wc.name, value: wc.val },
    grid: cells.filter((c) => !("none" in c)).map((c) => ({ key: c.key, name: c.name, value: (c as { val: number }).val })),
    emptyKeys: cells.filter((c) => "none" in c).map((c) => c.key), episode: input.episode, season: input.pool.season,
  };
  return {
    data, facts,
    ask: `This is "Birthday Picks", a TikTok: every ${what} maps to the real ${useNba ? "NBA player" : who} who wears that number. Best draw: ${bc.name} (${bc.stat}). Worst: ${wc.name} (${wc.stat}).
caption: the TikTok caption, max 300 characters, roast or hype what people drew, tell them to comment their ${what} and who they got, up to three hashtags at the end.`,
  };
}

/** Everything the video prints, for the fact check (numbers only matter). */
export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { cells: Array<{ name: string; stat?: string }>; best_line: string[]; worst_line: string[] };
  return [...d.cells.map((c) => `${c.name} ${c.stat ?? ""}`), ...d.best_line, ...d.worst_line];
}
