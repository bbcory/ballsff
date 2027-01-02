/**
 * Trade Chain (social/templates/trade-chain): one question (can a bench player become a star?), three trades in the
 * league chat, the second one a big name who has been worse than what was given up, and the last ask turned down.
 * Every number is points a game from the recorded weeks.
 */
import type { BuildInput, BuildResult } from "./shared";
import { seeded, shuffle } from "./shared";
import { lastName, MIN_WEEK, seasonFacts, seasons, type Season } from "./chat-shared";

export const id = "trade-chain";
export const offseason = false;

const FRIENDS = ["marcus", "jay", "my cousin", "sam", "big nick", "tone", "dee"];

export function build(input: BuildInput): BuildResult {
  const { week, all } = seasons(input);
  if (week < MIN_WEEK) return { fail: "Too few weeks played for points a game to mean much." };
  const rand = seeded(input.seed);
  // Runners and receivers people know and that have really played.
  const pool = all.filter((s) => (s.p.pos === "RB" || s.p.pos === "WR") && s.games >= Math.ceil(week / 2));
  const known = (s: Season) => (s.adp !== null && s.adp < 120) || s.p.value >= 60;
  const between = (lo: number, hi: number, used: Set<string>) => shuffle(pool.filter((s) => known(s) && !used.has(s.p.id) && !input.recent.has(s.p.id) && s.ppg >= lo && s.ppg <= hi), rand);
  const stars = [...pool].sort((a, b) => b.ppg - a.ppg).slice(0, 8);
  for (let attempt = 0; attempt < 60; attempt++) {
    const used = new Set<string>();
    const take = (s: Season | undefined) => { if (s) used.add(s.p.id); return s; };
    const goal = take(shuffle(stars, rand)[0]);
    const start = take(between(4, 8, used)[0]);
    if (!goal || !start) continue;
    const first = take(between(start.ppg + 4, start.ppg + 8, used)[0]);
    if (!first) continue;
    // The one that hurts: a name everyone took early, scoring less than what was just given up.
    const hurt = take(between(start.ppg + 1, first.ppg - 1.5, used).find((s) => s.adp !== null && s.adp <= 40));
    if (!hurt) continue;
    const last = take(between(Math.max(first.ppg + 2, hurt.ppg + 4), goal.ppg - 1.5, used)[0]);
    if (!last) continue;
    const [a, b, c] = shuffle(FRIENDS, rand) as [string, string, string];
    const short = (s: Season) => lastName(s.p.name);
    const man = (s: Season) => ({ name: s.p.name, short: short(s), ppg: s.ppg });
    const data = {
      episode: input.episode, through: `points a game, weeks 1-${week}, PPR`, start: man(start), goal: man(goal),
      steps: [
        { from: a, get: man(first), offer: `${short(first)} for ${short(start)}?`, say: "deal" },
        { from: b, get: man(hurt), offer: `${short(hurt)} for ${short(first)}?`, say: `ITS ${short(hurt).toUpperCase()}. yes`, after: "i should've looked" },
        { from: c, get: man(last), offer: `${short(last)} for ${short(hurt)}?`, say: "DONE" },
      ],
      ask: { who: a, text: `${short(last)} for your ${short(goal)}?`, answer: "LOL NO", reply: "you're cooked" },
      poll: [`${short(hurt)} for ${short(last)}:`, "veto or legit?"],
    };
    const chain = [start, first, hurt, last, goal];
    return {
      data,
      facts: { ids: chain.map((s) => s.p.id), week, chain: chain.map(seasonFacts) },
      ask: `This is "Trade Chain", a TikTok: a league chat where ${start.p.name} is traded up three times toward ${goal.p.name}. One trade goes badly and the last ask is turned down.
caption: the TikTok caption, max 300 characters, never says how it ends, asks viewers which trade they would veto, up to three hashtags at the end.`,
    };
  }
  return { fail: "No trade chain with a good enough story today." };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { through: string; start: { ppg: number }; goal: { ppg: number }; steps: Array<{ get: { ppg: number } }> };
  return [d.through, `${d.start.ppg} ${d.goal.ppg}`, ...d.steps.map((s) => `${s.get.ppg}`)];
}
