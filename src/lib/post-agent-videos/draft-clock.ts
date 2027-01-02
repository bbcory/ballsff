/**
 * Draft Clock (social/templates/draft-clock): three picks against a three-second clock, the third taken by autopick,
 * each followed by what that player really scored and the best of the three who were there. A 10-team snake: every
 * choice on a screen was really drafted around that pick (extra.adp, average draft position).
 */
import type { BuildInput, BuildResult } from "./shared";
import { round1, seeded, shuffle } from "./shared";
import { lastName, MIN_WEEK, seasonFacts, seasons, through, type Season } from "./chat-shared";

export const id = "draft-clock";
export const offseason = false;

const CLOSERS = ["my dog drafts better", "i had a plan.", "never again.", "delete the app"];
/** How far around the pick a player's average draft position may be. */
const WINDOWS: Record<number, [number, number]> = { 1: [4, 8], 2: [5, 8], 6: [8, 10] };

interface Pick3 { round: number; pickNo: number; choices: Season[]; taken: Season; best: Season }

export function build(input: BuildInput): BuildResult {
  const { week, all } = seasons(input);
  if (week < MIN_WEEK) return { fail: "Too few weeks played to judge a draft." };
  const drafted = all.filter((s) => s.adp !== null && s.adp < 200);
  if (drafted.length < 40) return { fail: "No average draft positions to build a draft from." };
  const rand = seeded(input.seed);
  // Several seats and shuffles: most give a story, a few don't.
  for (let attempt = 0; attempt < 80; attempt++) {
    const seat = 3 + Math.floor(rand() * 6);
    const used = new Set<string>();
    const picks: Pick3[] = [];
    for (const [round, pickNo] of [[1, seat], [2, 21 - seat], [6, 61 - seat]] as const) {
      const [lo, hi] = WINDOWS[round]!;
      const there = shuffle(drafted.filter((s) => !used.has(s.p.id) && s.adp! >= pickNo - lo && s.adp! <= pickNo + hi), rand);
      // The third one is the autopick: a fourth player, not one of the three on screen.
      const need = round === 6 ? 4 : 3;
      if (there.length < need) break;
      const four = there.slice(0, need);
      const choices = four.slice(0, 3);
      const best = [...choices].sort((a, b) => b.pts - a.pts)[0]!;
      const taken = round === 6 ? four[3]! : [...choices].sort((a, b) => a.pts - b.pts)[0]!;
      if (taken.pts > best.pts * 0.7 || best.games < 2) break;
      four.forEach((s) => used.add(s.p.id));
      picks.push({ round, pickNo, choices, taken, best });
    }
    if (picks.length < 3) continue;
    // The story needs one fresh face, and a gap worth laughing at.
    if (picks.every((k) => input.recent.has(k.taken.p.id))) continue;
    const total = round1(picks.reduce((a, k) => a + k.taken.pts, 0));
    const right = round1(picks.reduce((a, k) => a + k.best.pts, 0));
    if (total > right * 0.6) continue;
    const closer = CLOSERS[input.episode % CLOSERS.length]!;
    const card = (s: Season) => [s.p.name, s.p.pos, s.p.team];
    const data = {
      episode: input.episode, headline: "3 seconds a pick", through: through(week),
      rounds: picks.map((k) => {
        const auto = k.round === 6;
        return {
          round: k.round, pick_no: k.pickNo, choices: k.choices.map(card), pick: auto ? -1 : k.choices.indexOf(k.taken),
          ...(auto ? { auto: card(k.taken), say: "no no no" } : {}),
          pts: k.taken.pts, games: k.taken.games, short: lastName(k.taken.p.name), best: { short: lastName(k.best.p.name), pts: k.best.pts },
        };
      }),
      total, right, closer,
    };
    const facts = {
      ids: picks.map((k) => k.taken.p.id), week, total, best: right,
      picks: picks.map((k) => ({ round: k.round, pick: k.pickNo, autopick: k.round === 6, took: seasonFacts(k.taken), couldHaveHad: k.choices.map(seasonFacts) })),
    };
    return {
      data, facts,
      ask: `This is "Draft Clock", a TikTok: three fantasy picks with three seconds each, the last one taken by autopick, then what those players really scored.
caption: the TikTok caption, max 300 characters, never says how it ends or the totals, asks viewers who they would have taken, up to three hashtags at the end.`,
    };
  }
  return { fail: "No draft with a good enough story today." };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { through: string; total: number; right: number; rounds: Array<{ round: number; pick_no: number; pts: number; games: number; best: { pts: number } }> };
  return [d.through, `${d.total} ${d.right}`, ...d.rounds.map((r) => `${r.round} ${r.pick_no} ${r.pts} ${r.games} ${r.best.pts}`)];
}
