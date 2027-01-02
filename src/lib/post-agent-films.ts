/**
 * Finished promo films (Jan 1, 2027). The templates are filled with fresh data each day; a film is made once and
 * simply goes out. Add one line to FILMS and it takes a promo slot at one of the day's best times; with no fresh
 * film that slot gets a normal video. Pure, tested in tests/post-agent-schedule.test.ts.
 */

export interface Film {
  /** Never change or reuse one: it's how the app knows the film already went out. */
  id: string;
  /** The video: an https link (the upload guard keeps .mp4 files out of the repository), or a path in the repository. */
  file: string;
  /** The same film ending "available now", used once the game is open to everybody. Without one, the film stops going out then. */
  fileOpen?: string;
  /** Caption choices. {when} = "coming soon" or "available now"; {When} the same with a capital. */
  captions: readonly string[];
}

/** In the order they go out. Example:
 * { id: "career-30s", file: "https://example.com/career-30s.mp4", captions: ["One career, 30 seconds. {When} on BB Sports and Fantasy."] }, */
// Cory said yes to these eight on Jan 2, 2027 ("yes post those"). Nothing else goes on this list without their yes.
const AT = "https://github.com/bbcory/ballsff/releases/download/films-1/";
// Four more, Jan 2, 2027 ("All three", and Puka). Fantasy, not the game: nothing "coming soon", so the cut for an open game is the same file.
// They sit apart in the list: all are about injuries.
const AT2 = "https://github.com/bbcory/ballsff/releases/download/films-2/";
export const FILMS: readonly Film[] = [
  { id: "little-brother", file: AT + "little-brother.mp4", captions: ["never giving him my phone again. {when} on BB Sports and Fantasy #basketball #gaming", "he does this every time. {when} on BB Sports and Fantasy #basketball #gaming"] },
  { id: "the-kicker", file: AT + "the-kicker.mp4", captions: ["kickers are football players too. {when} on BB Sports and Fantasy #football #gaming", "he did not see that coming. {when} on BB Sports and Fantasy #football #gaming"] },
  { id: "who-lamar-2026", file: AT2 + "who-lamar-2026.mp4", fileOpen: AT2 + "who-lamar-2026.mp4", captions: ["three weeks of waiting for one play. who ruined your season? #fantasyfootball #nfl #lamarjackson"] },
  { id: "coachs-son", file: AT + "coachs-son.mp4", captions: ["every team has one. {when} on BB Sports and Fantasy #basketball #gaming", "tell me your coach had a son on the team. {when} on BB Sports and Fantasy #basketball #gaming"] },
  { id: "big-guy", file: AT + "big-guy.mp4", captions: ["give him the ball again. {when} on BB Sports and Fantasy #football #gaming", "he's been waiting his whole life for this. {when} on BB Sports and Fantasy #football #gaming"] },
  { id: "who-love-2026", file: AT2 + "who-love-2026.mp4", fileOpen: AT2 + "who-love-2026.mp4", captions: ["he came back two days after christmas. we were already out. who ruined your season? #fantasyfootball #nfl #jeremiyahlove"] },
  { id: "miss-on-purpose", file: AT + "miss-on-purpose.mp4", captions: ["the one time i needed to miss. {when} on BB Sports and Fantasy #basketball #gaming"] },
  { id: "who-puka-2026", file: AT2 + "who-puka-2026.mp4", fileOpen: AT2 + "who-puka-2026.mp4", captions: ["70 catches in seven games. then one more handoff. who ruined your season? #fantasyfootball #nfl #pukanacua"] },
  { id: "my-line", file: AT + "my-line.mp4", captions: ["always be nice to your offensive line. {when} on BB Sports and Fantasy #football #gaming"] },
  { id: "is-he-ok", file: AT + "is-he-ok.mp4", captions: ["i feel bad for him. {when} on BB Sports and Fantasy #basketball #gaming"] },
  { id: "who-rodgers-2023", file: AT2 + "who-rodgers-2023.mp4", fileOpen: AT2 + "who-rodgers-2023.mp4", captions: ["four snaps. that was the whole season. who should we do next? #fantasyfootball #nfl #aaronrodgers"] },
  { id: "number-1", file: AT + "number-1.mp4", captions: ["i had one job. {when} on BB Sports and Fantasy #football #gaming"] },
];

/** A film may go out again after this long. Fresh ones (never posted) always go first. */
export const FILM_REPEAT_DAYS = 42;

export interface FilmUse { film: string; day: string }

/** The films that may go out on a day: never posted first, in list order, then the longest rested. Once the game is open, only those with an
 *  "available now" cut: the others end "coming soon". */
export function freshFilms(films: readonly Film[], used: readonly FilmUse[], day: string, gameOpen = false): Film[] {
  const last = (id: string) => used.reduce((a, u) => (u.film === id && u.day > a ? u.day : a), "");
  const rested = (d: string) => !d || (Date.parse(day) - Date.parse(d)) / 86_400_000 >= FILM_REPEAT_DAYS;
  return films.filter((f) => !gameOpen || f.fileOpen).map((f) => ({ f, d: last(f.id) })).filter((x) => rested(x.d)).sort((a, b) => a.d.localeCompare(b.d)).map((x) => x.f);
}

export function fillCaption(caption: string, gameOpen: boolean) {
  const when = gameOpen ? "available now" : "coming soon";
  return caption.replaceAll("{when}", when).replaceAll("{When}", when[0]!.toUpperCase() + when.slice(1));
}
