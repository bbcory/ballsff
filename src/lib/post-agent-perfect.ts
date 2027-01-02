/**
 * Perfect Season TikTok episodes for the Post Agent (pure, tested in tests/post-agent.test.ts).
 * The run is the in-app game itself: perfect.ts botRun (the sharp-player bot) + finishRun, seeded by day,
 * so the video shows exactly what the game would do. Rendered by social/templates/perfect-season.
 */
import { statLine } from "@/components/games/stat-lines";
import { botRun, finishRun, PerfectError, type PerfectConfig } from "./games/perfect";
import { player, row, type PackIndex } from "./games/pack";
import { spinLabel } from "./games/spin";
import { SPORT_GAMES } from "./games/sports";

export interface PerfectEpisode {
  ep: number;
  picks: Array<{ slot: string; season: number; team: string; abbr: string; color: string; color2: string; name: string; pos: string; line: string }>;
  projected: string;
  games: Array<{ opp: string; home: boolean; us: number; them: number; win: boolean }>;
  record: string;
  perfect: boolean;
  /** "Lost to the 2019 Ravens in game 6" / playoffs line; written by the code, not the model. */
  endLine: string;
  champion: boolean;
  /** The playoff game that ended it. */
  last?: { opp: string; us: number; them: number };
}

export function perfectEpisode(index: PackIndex, seed: number, ep: number): PerfectEpisode | null {
  const config: PerfectConfig = { sport: "nfl", seed, mode: "classic", era: "all", playoffs: true };
  let state;
  try {
    state = botRun(index, config);
    if (state.phase !== "done") return null;
  } catch (e) {
    if (e instanceof PerfectError) return null;
    throw e;
  }
  const result = finishRun(index, state);
  const slots = SPORT_GAMES.nfl.slots;
  const picks = state.picks.map((p) => {
    const lbl = spinLabel(index, p.ts);
    const pl = player(index, row(index, p.row).p);
    return {
      slot: slots.find((s) => s.key === p.slot)?.label.toUpperCase() ?? p.slot,
      season: lbl.season, team: lbl.name, abbr: lbl.abbr, color: lbl.color, color2: lbl.color2,
      name: pl.n, pos: pl.p, line: statLine(index, p.row),
    };
  });
  const games = result.season.games.map((g) => {
    const o = spinLabel(index, g.opp);
    return { opp: `'${String(o.season).slice(2)} ${o.abbr}`, home: g.home, us: g.us, them: g.them, win: g.win };
  });
  const p = result.projected;
  const first = result.season.firstLoss;
  let endLine: string;
  if (result.perfect) endLine = result.playoffs ? `Perfect regular season. ${result.playoffs}.` : "Perfect regular season.";
  else if (first >= 0) {
    const g = result.season.games[first]!;
    const o = spinLabel(index, g.opp);
    endLine = `First loss: game ${first + 1}, ${g.us}-${g.them} to the ${o.season} ${o.name}.${result.playoffs ? ` ${result.playoffs}.` : ""}`;
  } else endLine = result.playoffs ?? "";
  // The game it ended with, when the playoffs were lost: the last thing the video shows.
  const out = result.season.champion ? undefined : result.season.playoffs?.at(-1)?.games.at(-1), by = out && spinLabel(index, out.opp);
  const last = out && by ? { opp: `'${String(by.season).slice(2)} ${by.abbr}`, us: out.us, them: out.them } : undefined;
  return { ep, picks, champion: result.season.champion, ...(last ? { last } : {}), projected: `${p.wins}-${p.losses}`, games, record: result.record, perfect: result.perfect, endLine: endLine.replace(/\.\./g, ".") };
}
