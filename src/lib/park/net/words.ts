/**
 * Park online: the one line of text a player sees when a line is bad, somebody's phone drops or the host changes.
 * Nothing ever stands still without a word. Pure: give it the phone's state and the time, it gives the line ("" when
 * there is nothing to say).
 */
import type { PhoneState } from "./phone";

export const WORDS = {
  /** While a game is beginning, a silent host is waited for this long before anything is said about taking over. */
  early: 6000,
  /** A picture later than this is worth a word. */
  slow: 900,
  /** How long news stays up. */
  news: 4000,
  /** A phone not heard at all this long into a game is not coming: the computer has its man, and that is said. */
  late: 10_000,
  /**
   * A friend whose page is still putting the court up when the game starts is quiet for a few seconds, and the
   * computer has his man meanwhile. That is not a dropped phone and not news: nothing is said about seats coming and
   * going this early (a goodbye he said himself still is).
   */
  settle: 10_000,
};

export class ParkWords {
  private was: PhoneState | null = null;
  private stuckAt = -1;
  private lastK = -2;
  private news = "";
  private newsAt = -1e9;
  private everPlayed = false;
  /** The host that was just replaced: his seat going quiet a moment later is the same news, not a second one. */
  private left = -1;
  private leftAt = -1e9;
  /** The seats this phone has been told are gone: only they can be "back". */
  private readonly out = new Set<number>();
  private began = -1;

  constructor(
    /** This phone's seat. */
    readonly seat: number,
    /** Names by seat. */
    readonly names: string[],
  ) {}

  private name(seat: number) {
    return this.names[seat] ?? "A player";
  }

  say(s: PhoneState, now: number): string {
    const was = this.was;
    this.was = s;
    if (this.began < 0) this.began = now;
    if (s.k !== this.lastK) {
      this.lastK = s.k;
      this.stuckAt = now;
      if (s.k >= 0) this.everPlayed = true;
    }
    // This phone ran the game and was put away: it has handed it over and doesn't yet know who took it. No name to give.
    if (s.host < 0) return s.over ? "" : "Getting back into the game…";
    if (was && !s.over) {
      // (A later round on the same phone is that phone keeping the game: nobody dropped and nothing moved.)
      if (s.round !== was.round && s.round > 1 && s.host !== was.host && was.host < 0) {
        // (Back from being away: somebody else has it.)
        if (s.host !== this.seat) this.tell(`You were away. ${this.name(s.host)}'s phone runs the game now.`, now);
      } else if (s.round !== was.round && s.round > 1 && s.host !== was.host) {
        // (Somebody who put the app away, paused or left said so himself: he "stepped away", his phone didn't drop.)
        const old = s.away[was.host]
          ? `${this.name(was.host)} stepped away.`
          : `${this.name(was.host)}'s phone dropped.`;
        this.left = was.host;
        this.leftAt = now;
        this.out.add(was.host);
        this.tell(
          s.host === this.seat
            ? was.host === this.seat
              ? ""
              : `${old} Your phone runs the game now.`
            : was.host === this.seat
              ? `Your line dropped. ${this.name(s.host)}'s phone runs the game now.`
              : `${old} ${this.name(s.host)}'s phone runs the game now.`,
          now,
        );
      } else
        for (let k = 0; k < this.names.length; k++) {
          if (k === this.seat || k === s.host || s.here[k] === was.here[k]) continue;
          if (!s.here[k] && k === this.left && now - this.leftAt < 8000) continue;
          if (now - this.began < WORDS.settle && !s.away[k] && !this.out.has(k)) continue;
          // A phone not heard yet in this game, or heard just now for the first time: its page was loading. No news.
          if (!s.away[k] && !this.out.has(k) && (!s.met[k] || !was.met[k])) continue;
          // "Back" is news only about somebody who was said to be gone: at the start of a game everybody's phone is
          // heard for the first time, and that is nobody coming back.
          if (s.here[k] && !this.out.delete(k)) continue;
          if (!s.here[k]) this.out.add(k);
          this.tell(
            s.here[k]
              ? `${this.name(k)} is back.`
              : s.away[k]
                ? `${this.name(k)} stepped away. The computer plays for ${this.name(k)}.`
                : `${this.name(k)}'s phone dropped. The computer plays for ${this.name(k)}.`,
            now,
          );
        }
    }
    if (s.over)
      return s.disputed ? "The phones didn't agree on the score. This game doesn't count." : "";
    if (s.role !== "host") {
      if (!this.everPlayed) return "Joining the game…";
      if (s.waiting || now - this.stuckAt > WORDS.slow)
        // As a game begins the other phone may still be putting its court up: the link waits longer for it then
        // (phone.ts, earlyQuiet), and so do the words. Nobody is told his friend is gone in the first seconds.
        return s.early && s.host !== this.seat && now - this.stuckAt < WORDS.early
          ? now - this.stuckAt > 2500
            ? `Waiting for ${this.name(s.host)}'s phone…`
            : ""
          : now - this.stuckAt > 2500
            ? s.host === this.seat
              ? "Taking over the game…"
              : `No word from ${this.name(s.host)}'s phone. Taking over in a moment…`
            : "Bad line. Catching up…";
    }
    if (now - this.newsAt < WORDS.news) return this.news;
    // Still gone: keep saying so, quietly, so nobody wonders why a teammate plays differently. (Only somebody who was
    // there and went: a phone not heard yet in a game's first moment is not gone.)
    const gone = this.names
      .map((_, k) => k)
      .filter(
        (k) =>
          k !== this.seat &&
          // (A seat nobody has is the computer's from the start: not somebody gone.)
          !!this.names[k] &&
          this.names[k] !== "Computer" &&
          s.here[k] === false &&
          (this.out.has(k) || now - this.began > WORDS.late),
      );
    if (gone.length)
      return gone.length === 1
        ? `The computer plays for ${this.name(gone[0]!)}.`
        : "The computer plays for your teammates.";
    return "";
  }

  private tell(text: string, now: number) {
    if (!text) return;
    this.news = text;
    this.newsAt = now;
  }
}
