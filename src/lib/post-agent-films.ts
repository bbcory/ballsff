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
  /** The same film ending "available now", used once the game is open to everybody. */
  fileOpen?: string;
  /** Caption choices. {when} = "coming soon" or "available now"; {When} the same with a capital. */
  captions: readonly string[];
}

/** In the order they go out. Example:
 * { id: "career-30s", file: "https://example.com/career-30s.mp4", captions: ["One career, 30 seconds. {When} on BB Sports and Fantasy."] }, */
export const FILMS: readonly Film[] = [];

/** A film may go out again after this long. Fresh ones (never posted) always go first. */
export const FILM_REPEAT_DAYS = 42;

export interface FilmUse { film: string; day: string }

/** The films that may go out on a day: never posted first, in list order, then the longest rested. */
export function freshFilms(films: readonly Film[], used: readonly FilmUse[], day: string): Film[] {
  const last = (id: string) => used.reduce((a, u) => (u.film === id && u.day > a ? u.day : a), "");
  const rested = (d: string) => !d || (Date.parse(day) - Date.parse(d)) / 86_400_000 >= FILM_REPEAT_DAYS;
  return films.map((f) => ({ f, d: last(f.id) })).filter((x) => rested(x.d)).sort((a, b) => a.d.localeCompare(b.d)).map((x) => x.f);
}

export function fillCaption(caption: string, gameOpen: boolean) {
  const when = gameOpen ? "available now" : "coming soon";
  return caption.replaceAll("{when}", when).replaceAll("{When}", when[0]!.toUpperCase() + when.slice(1));
}
