/**
 * Four Doors (social/templates/four-doors): four players at one position behind four doors. Three have had big
 * seasons and one, drafted just as early, has not: "three studs. one bust. pick." The position moves on each episode.
 */
import type { BuildInput, BuildResult } from "./shared";
import { seeded, shuffle } from "./shared";
import { lastName, MIN_WEEK, seasonFacts, seasons, through, type Season } from "./chat-shared";

export const id = "four-doors";
export const offseason = false;

const POSITIONS = ["RB", "WR", "QB", "TE"] as const;
const WORDS: Record<string, string> = { RB: "running back", WR: "receiver", QB: "quarterback", TE: "tight end" };
/** The way a chat names a team's town (short enough for a door). */
export const CITY: Record<string, string> = {
  ARI: "arizona", ATL: "atlanta", BAL: "baltimore", BUF: "buffalo", CAR: "carolina", CHI: "chicago", CIN: "cincy", CLE: "cleveland",
  DAL: "dallas", DEN: "denver", DET: "detroit", GB: "green bay", HOU: "houston", IND: "indy", JAX: "jax", KC: "kc", LV: "vegas",
  LAC: "l.a.", LA: "l.a.", LAR: "l.a.", MIA: "miami", MIN: "minny", NE: "boston", NO: "nola", NYG: "new york", NYJ: "new york",
  PHI: "philly", PIT: "pittsburgh", SF: "san fran", SEA: "seattle", TB: "tampa", TEN: "nashville", WAS: "d.c.", WSH: "d.c.",
};
const HURT = /^(out|ir|o|pup|sus|doubtful|d)$/i;

export function build(input: BuildInput): BuildResult {
  const { week, all } = seasons(input);
  if (week < MIN_WEEK) return { fail: "Too few weeks played to call anyone a bust." };
  const rand = seeded(input.seed);
  for (let i = 0; i < POSITIONS.length; i++) {
    const pos = POSITIONS[(input.episode + i) % POSITIONS.length]!;
    const here = all.filter((s) => s.p.pos === pos && CITY[s.p.team]);
    const ranked = [...here].sort((a, b) => b.pts - a.pts);
    const deep = pos === "QB" || pos === "TE" ? 8 : 14;
    const studs = shuffle(ranked.slice(0, deep).filter((s) => !input.recent.has(s.p.id)), rand).slice(0, 3);
    if (studs.length < 3) continue;
    const low = Math.min(...studs.map((s) => s.pts));
    // Drafted as early as a stud, and nowhere near one.
    const busts = here.filter((s) => s.adp !== null && s.adp <= (pos === "QB" || pos === "TE" ? 90 : 48) && s.pts <= low * 0.6 && !input.recent.has(s.p.id));
    const bust = shuffle(busts, rand)[0];
    if (!bust) continue;
    const four: Season[] = shuffle([...studs, bust], rand);
    const mine = four.indexOf(bust);
    const best = [...studs].sort((a, b) => b.pts - a.pts)[0]!;
    const switchTo = four.indexOf(best);
    const hurt = HURT.test((bust.p.injury ?? "").trim());
    const missed = bust.games <= week - 3;
    const names = four.map((s) => lastName(s.p.name));
    const name = (s: Season, k: number) => (names.filter((n) => n === names[k]).length > 1 ? `${s.p.name[0]}. ${names[k]}` : names[k]!);
    const others = [0, 1, 2, 3].filter((k) => k !== mine && k !== switchTo);
    const doors = four.map((s, k) => ({
      name: name(s, k), team: s.p.team, city: CITY[s.p.team]!, pts: s.pts, games: s.games,
      why: s === bust && missed ? `${s.games} game${s.games === 1 ? "" : "s"}` : "points",
      ...(s === bust ? { bad: true } : {}),
      react: s === bust ? (hurt ? "he got hurt." : missed ? "not enough." : "yikes.") : k === switchTo ? "oh no." : k === others[0] ? "nice one" : "oh, that's good",
    }));
    const data = {
      episode: input.episode, through: `${input.pool.season}, weeks 1-${week}, PPR points`, title: ["three studs.", "one bust.", "pick."],
      mine: mine + 1, switch_to: switchTo + 1, doors, offer: `switch to ${switchTo + 1}?`, no: "nah. trust me",
      closer: [`best was door ${switchTo + 1}.`, "which were you?"],
    };
    return {
      data,
      facts: { ids: four.map((s) => s.p.id), week, season: input.pool.season, position: WORDS[pos], players: four.map(seasonFacts) },
      ask: `This is "Four Doors", a TikTok: four ${WORDS[pos]}s behind four doors, three with big seasons and one bust.
caption: the TikTok caption, max 300 characters, names nobody, asks viewers to pick a door before they open, up to three hashtags at the end.`,
      forbid: four.map((s) => lastName(s.p.name)),
    };
  }
  return { fail: "No position has three studs and a bust today." };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { through: string; offer: string; closer: string[]; doors: Array<{ pts: number; why: string; react: string }> };
  return [d.through, d.offer, ...d.closer, ...d.doors.flatMap((x) => [`${x.pts}`, x.why, x.react])];
}
