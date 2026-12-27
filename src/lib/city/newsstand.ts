/**
 * City · the newsstand: the front page of The Ledger, written from a game that was really played.
 * Words only, as data. Whoever builds the kiosk hands in what happened (`NewsFact`, from a Park game or a career game) and gets a
 * headline and the line under it. Every number on a page comes from the fact handed in; nothing is made up, and a day with no game
 * gets a page about the town. Forty pages: twenty-two from the arcade games, fourteen from a career, four for a quiet day.
 * Nothing about betting or cash. Every name is the player's own or a made-up team's.
 */

export type NewsWhere = "cage" | "old-gym" | "shore" | "lot" | "roof" | "sand" | "career";
export interface NewsFact {
  /** How the paper calls him: his last name, or his Park name. */
  name: string;
  where: NewsWhere;
  sport: "hoops" | "football";
  won: boolean;
  /** The score, his side first. */
  mine: number;
  theirs: number;
  /** The other team, as it is called. */
  foe: string;
  /** Wins in a row, this one counted (0 after a loss). */
  row?: number;
  /** His first win over this team. */
  first?: boolean;
  /** A career game: where he is. */
  stage?: "hs" | "college" | "pro";
  started?: boolean;
  /** His own line. Basketball: pts, reb, ast. Football: yds, td. */
  pts?: number; reb?: number; ast?: number; yds?: number; td?: number;
}
export interface FrontPage { id: string; head: string; under: string }
interface Page {
  id: string;
  /** No fact = a quiet day's page. */
  fits: (f: NewsFact) => boolean;
  /** How much it is about this very game; the highest that fits is printed. */
  weight: number;
  head: (f: NewsFact) => string;
  under: (f: NewsFact) => string;
}

/** The longest a headline and the line under it may be, so the page reads on a phone. */
export const NEWS_MAX = { head: 46, under: 120 } as const;
export const PAPER = "The Ledger";

const PLACE: Record<NewsWhere, string> = { cage: "the Cage", "old-gym": "the Old Gym", shore: "the Shore", lot: "the Lot", roof: "the Roof", sand: "the Sand", career: "" };
const U = (s: string) => s.toUpperCase();
const by = (f: NewsFact) => Math.abs(f.mine - f.theirs);
const score = (f: NewsFact) => `${Math.max(f.mine, f.theirs)}-${Math.min(f.mine, f.theirs)}`;
const park = (f: NewsFact) => f.where !== "career";
const at = (...w: NewsWhere[]) => (f: NewsFact) => w.includes(f.where);
const P = (id: string, weight: number, fits: Page["fits"], head: Page["head"], under: Page["under"]): Page => ({ id, weight, fits, head, under });

const PAGES: readonly Page[] = [
  // ── the arcade games: the Cage, the Old Gym, the Shore ─────────────────────────────────────────────────────
  P("cage.first", 5, (f) => f.where === "cage" && f.won && !!f.first, (f) => `${U(f.foe)} FALL AT THE CAGE`, (f) => `${f.name} and two friends did it, ${score(f)}. The mural is being repainted as you read this.`),
  P("cage.close", 4, (f) => f.where === "cage" && f.won && by(f) <= 2, (f) => `BY ${by(f)}, UNDER THE LIGHTS`, (f) => `${f.name}'s three took ${f.foe} ${score(f)}. The fence is still shaking.`),
  P("cage.win", 2, (f) => f.where === "cage" && f.won, (f) => `${U(f.name)} HOLDS THE CAGE`, (f) => `${score(f)} over ${f.foe}. The court keeper swept up and said nothing, which is praise.`),
  P("cage.loss.close", 4, (f) => f.where === "cage" && !f.won && by(f) <= 2, (f) => `${U(f.foe)} SURVIVE, ${score(f)}`, (f) => `${f.name} had them until the last basket. They know it. They left quickly.`),
  P("cage.loss", 2, (f) => f.where === "cage" && !f.won, (f) => `THE CAGE STAYS WITH ${U(f.foe)}`, (f) => `${score(f)}. ${f.name} was seen at the fence afterwards, watching them warm down.`),
  P("gym.row", 5, (f) => f.where === "old-gym" && f.won && (f.row ?? 0) >= 3, (f) => `${f.row} STRAIGHT AT THE OLD GYM`, (f) => `Winner stays, and ${f.name}'s five have stayed ${f.row} times. The chalk board is running out of room.`),
  P("gym.win", 2, (f) => f.where === "old-gym" && f.won, () => "WINNER STAYS. THEY STAYED", (f) => `${f.name}'s five, ${score(f)} over ${f.foe}. The next five are already lacing up.`),
  P("gym.loss", 2, (f) => f.where === "old-gym" && !f.won, () => "NEXT FIVE, PLEASE", (f) => `${f.foe} put ${f.name}'s side off the floor, ${score(f)}. The line to get back on is long.`),
  P("shore.win", 2, (f) => f.where === "shore" && f.won, () => "SAND IN THE NET, AND A WIN", (f) => `${f.name}'s three beat ${f.foe} ${score(f)} at the Shore. The rail clapped. So did a gull.`),
  P("shore.blowout", 4, (f) => f.where === "shore" && f.won && by(f) >= 8, (f) => `BY ${by(f)} AT THE SHORE`, (f) => `${f.name} and friends, ${score(f)}. ${f.foe} blamed the wind. There was no wind.`),
  P("shore.loss", 2, (f) => f.where === "shore" && !f.won, (f) => `${U(f.foe)} TAKE THE SHORE`, (f) => `${score(f)}. ${f.name} stayed to shoot until the string lights came on.`),
  P("hoops.shutdown", 4, (f) => park(f) && f.sport === "hoops" && f.won && f.theirs <= 9, (f) => `${U(f.foe)} HELD TO ${f.theirs}`, (f) => `${f.name}'s side won ${score(f)} at ${PLACE[f.where]} and gave up nothing easy.`),
  // ── the arcade games: the Lot, the Roof, the Sand ───────────────────────────────────────────────────────────
  P("lot.first", 5, (f) => f.where === "lot" && f.won && !!f.first, (f) => `${U(f.foe)} BEATEN ON THE TARMAC`, (f) => `First time for ${f.name}'s five, ${score(f)}. The chain man held his marker up for a full minute.`),
  P("lot.win", 2, (f) => f.where === "lot" && f.won, (f) => `${U(f.name)}'S FIVE WIN AT THE LOT`, (f) => `${score(f)} over ${f.foe}, under the poles. The grill ran out before the talking did.`),
  P("lot.close", 4, (f) => f.where === "lot" && by(f) <= 1, () => "ONE SCORE IN IT AT THE LOT", (f) => `${f.won ? f.name + "'s five" : f.foe} by ${by(f)}, ${score(f)}. Nobody at the cars sat down for the last drive.`),
  P("lot.loss", 2, (f) => f.where === "lot" && !f.won, (f) => `${U(f.foe)} KEEP THE LOT`, (f) => `${score(f)}. ${f.name} walked the painted yard lines back to the gate, counting.`),
  P("roof.win", 2, (f) => f.where === "roof" && f.won, () => "A WIN ON TOP OF THE GARAGE", (f) => `${f.name}'s side, ${score(f)} over ${f.foe}. Two balls went over the rail. One came back.`),
  P("roof.loss", 2, (f) => f.where === "roof" && !f.won, () => "A LONG WALK DOWN THE RAMP", (f) => `${f.foe} won it on the Roof, ${score(f)}. ${f.name} took the stairs.`),
  P("sand.win", 2, (f) => f.where === "sand" && f.won, () => "BAREFOOT AND AHEAD", (f) => `${f.name}'s five beat ${f.foe} ${score(f)} on the Sand. A dog was involved in two plays.`),
  P("sand.loss", 2, (f) => f.where === "sand" && !f.won, (f) => `${U(f.foe)} WIN ON THE SAND`, (f) => `${score(f)}. ${f.name} blamed nobody and emptied both shoes.`),
  P("park.row", 4, (f) => park(f) && f.won && (f.row ?? 0) >= 5, (f) => `THAT'S ${f.row} IN A ROW`, (f) => `${f.name} hasn't lost at ${PLACE[f.where]} lately. ${f.foe} were the latest, ${score(f)}.`),
  P("football.shutout", 5, (f) => at("lot", "roof", "sand")(f) && f.won && f.theirs === 0, (f) => `${U(f.foe)} DON'T SCORE`, (f) => `Not once. ${f.name}'s side, ${score(f)}, at ${PLACE[f.where]}.`),

  // ── a career ────────────────────────────────────────────────────────────────────────────────────────────────
  P("career.hoops.big", 5, (f) => f.where === "career" && f.sport === "hoops" && (f.pts ?? 0) >= 30, (f) => `${U(f.name)}: ${f.pts}`, (f) => `${f.won ? "A win" : "A loss"} over ${f.foe}, ${score(f)}, and nobody is talking about the score.`),
  P("career.hoops.double", 4, (f) => f.where === "career" && f.sport === "hoops" && (f.pts ?? 0) >= 10 && ((f.reb ?? 0) >= 10 || (f.ast ?? 0) >= 10), (f) => `${f.pts} AND ${(f.reb ?? 0) >= 10 ? f.reb : f.ast} FOR ${U(f.name)}`, (f) => `${(f.reb ?? 0) >= 10 ? "Points and rebounds" : "Points and assists"}, both in double figures, ${f.won ? "in a win over" : "in a loss to"} ${f.foe}.`),
  P("career.hoops.quiet", 4, (f) => f.where === "career" && f.sport === "hoops" && f.pts !== undefined && f.pts < 8 && !!f.started, (f) => `A QUIET NIGHT FOR ${U(f.name)}`, (f) => `${f.pts} points ${f.won ? "in a win over" : "in a loss to"} ${f.foe}. Our writer was told he'd rather not.`),
  P("career.football.big", 5, (f) => f.where === "career" && f.sport === "football" && (f.td ?? 0) >= 3, (f) => `${f.td} TOUCHDOWNS, ONE ${U(f.name)}`, (f) => `${f.yds !== undefined ? `${f.yds} yards with them. ` : ""}${f.foe} ${f.won ? "lost" : "won"} ${score(f)}.`),
  P("career.football.yards", 4, (f) => f.where === "career" && f.sport === "football" && (f.yds ?? 0) >= 150, (f) => `${f.yds} YARDS FOR ${U(f.name)}`, (f) => `${f.won ? "A win over" : "A loss to"} ${f.foe}, ${score(f)}. The chains were busy.`),
  P("career.football.quiet", 4, (f) => f.where === "career" && f.sport === "football" && f.yds !== undefined && f.yds < 30 && !!f.started, (f) => `${U(f.foe)} FIND ${U(f.name)} EARLY`, (f) => `${f.yds} yards, ${score(f)}. He was first into the tunnel and last out of the film room.`),
  P("career.blowout.win", 3, (f) => f.where === "career" && f.won && by(f) >= (f.sport === "hoops" ? 20 : 21), (f) => `BY ${by(f)}. IT WASN'T THAT CLOSE`, (f) => `${f.name}'s side over ${f.foe}, ${score(f)}. The benches played the last of it.`),
  P("career.blowout.loss", 3, (f) => f.where === "career" && !f.won && by(f) >= (f.sport === "hoops" ? 20 : 21), (f) => `${U(f.foe)} BY ${by(f)}`, (f) => `${score(f)}. ${f.name} answered every question afterwards. There were four.`),
  P("career.close.win", 3, (f) => f.where === "career" && f.won && by(f) <= 3, (f) => `${score(f)}, AND BREATHE`, (f) => `${f.name}'s side got past ${f.foe} by ${by(f)}. Nobody left early. Nobody could.`),
  P("career.close.loss", 3, (f) => f.where === "career" && !f.won && by(f) <= 3, (f) => `${by(f)} SHORT AGAINST ${U(f.foe)}`, (f) => `${score(f)}. ${f.name} stood on the floor a while after the others had gone.`),
  P("career.bench", 4, (f) => f.where === "career" && f.started === false, (f) => `${U(f.name)} STARTS ON THE BENCH`, (f) => `And ${f.won ? "watched most of a win over" : "came on in a loss to"} ${f.foe}, ${score(f)}. He didn't have a comment. He had a towel.`),
  P("career.hs", 2, (f) => f.where === "career" && f.stage === "hs", (f) => `${U(f.name)} AND FRIDAY NIGHT`, (f) => `${f.won ? "Won" : "Lost"} ${score(f)} against ${f.foe}. Third row, the polo shirts: they were writing.`),
  P("career.college", 2, (f) => f.where === "career" && f.stage === "college", (f) => `ONE OF OURS, ${f.won ? "WINNING" : "LEARNING"}`, (f) => `${f.name}, who grew up on these courts, ${f.won ? "beat" : "lost to"} ${f.foe} ${score(f)}.`),
  P("career.pro", 2, (f) => f.where === "career" && f.stage === "pro", (f) => `${U(f.name)} ${f.won ? "WINS" : "LOSES"} ACROSS THE BAY`, (f) => `${score(f)} against ${f.foe}. You could read by the arena's lights from the boardwalk.`),
];

/** A day with no game: the town itself. Picked by the day. */
const QUIET: readonly FrontPage[] = [
  { id: "quiet.tram", head: "TRAM ON TIME. AGAIN", under: "The Ring Line has now been on time for a whole week. Riders are suspicious." },
  { id: "quiet.lou", head: "LOU RUNS OUT OF CORN", under: "By four o'clock. He would like it known that it was not his fault and will not be discussed." },
  { id: "quiet.mural", head: "WHO PAINTED OVER THE MURAL?", under: "The wall across from the Cage was blank at dawn. By noon it wasn't. Nobody saw a ladder." },
  { id: "quiet.biscuit", head: "DOG KNOWS EVERY KITCHEN", under: "Biscuit, of Coral Street, was returned to Mrs. Pell three times on Tuesday, fed each time." },
];

export const NEWS_PAGES = PAGES.length + QUIET.length;
export const newsIds = (): string[] => [...PAGES.map((p) => p.id), ...QUIET.map((p) => p.id)];

/**
 * The day's front page. With a game: the page that is most about it; `day` picks among equals, so the same day shows the same page.
 * With none: one of the town's own.
 */
export function frontPage(fact: NewsFact | null | undefined, day: number): FrontPage {
  const pick = <T,>(xs: readonly T[]) => xs[((day % xs.length) + xs.length) % xs.length]!;
  if (!fact) return pick(QUIET);
  const fits = PAGES.filter((p) => p.fits(fact));
  if (!fits.length) return pick(QUIET);
  const top = Math.max(...fits.map((p) => p.weight));
  const p = pick(fits.filter((x) => x.weight === top));
  return { id: p.id, head: p.head(fact), under: p.under(fact) };
}
