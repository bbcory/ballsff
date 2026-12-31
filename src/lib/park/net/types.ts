/**
 * Park online: what the link between the phones needs from a game, and from the wire. The link (phone.ts) knows
 * nothing about basketball or football: pictures, saves and events are plain data only the game reads. The plan and
 * the numbers behind it are in docs/park-online.md.
 *
 * Seats: a game has up to six, 0 to 5. Each is one man on the floor for the whole game, played by a person or by
 * the computer. Seats 0 to 2 are one team, 3 to 5 the other.
 */

/** One button: [code, a, b]. The codes are the game's own. */
export type Press = [number, number, number];

/** The real game. Only the phone that is host holds one. */
export interface LinkGame {
  /** Steps played, sixty a second. */
  readonly n: number;
  step(): void;
  over(): boolean;
  score(): [number, number];
  /** A seat's thumb on the stick, each way from -1 to 1. */
  stick(seat: number, dx: number, dy: number): void;
  /** A seat's button. `late`: how many steps ago he saw what he pressed on (0 on the host's own phone). */
  press(seat: number, press: Press, late: number): void;
  /** Hand a seat to the computer (false) or back to its person (true), at any moment. */
  seat(seat: number, person: boolean): void;
  /** The whole floor as plain data, complete every time, so a lost one costs nothing. */
  picture(): unknown;
  /**
   * The same, for the host's own screen, with nothing remembered about it. A game that has this is drawn through the
   * copy on the host's phone too, so every phone runs the same drawing code and the screen never changes hands when
   * the host does.
   */
  look?(): unknown;
  /** Something just changed that the other phones should see without waiting for the next regular picture. */
  urgent?(): boolean;
  /** Nothing much is moving (a dead ball, everybody standing): pictures can come a quarter as often. */
  calm?(): boolean;
  /** Things that happen once (a sound, a word on screen), as plain data. Only ever grows. */
  readonly events: readonly unknown[];
  /** The whole game as plain data. `LinkKit.game(save)` must carry on from it. */
  save(): unknown;
}

/** What a phone that isn't host draws: a game that never steps, written over by pictures. */
export interface LinkCopy {
  apply(picture: unknown): void;
  /** Between pictures: glide toward the last one. */
  ease(dt: number): void;
  happened(event: unknown): void;
  /** This phone's own stick, so its own man can move at once on its own screen instead of waiting for the host's next picture. */
  steer?(dx: number, dy: number): void;
  /** This phone's own stick on every phone, the one that runs the game too: only for what is shown (who a pass would go to). */
  point?(dx: number, dy: number): void;
  /** This phone's own button, the moment it is pressed, so what it starts can begin on its own screen without waiting for the host. */
  pressed?(press: Press): void;
  /** How long this phone's presses take to come back confirmed, in milliseconds (measured as it plays). */
  lag?(ms: number): void;
  /** Another phone is host now: pictures start counting again. */
  reset?(): void;
}

/** How a phone makes its game and its copy. */
export interface LinkKit {
  /** A new game, or the one a save was taken from. */
  game(save: unknown | null): LinkGame;
  copy(): LinkCopy;
}

/**
 * Messages between phones, by channel. A phone hears a channel only after joining it, and never its own messages.
 * The app's wire is a realtime broadcast channel; tests pass a pretend line (testing.ts).
 */
export interface Wire {
  join(channel: string, hear: (message: unknown) => void): void;
  leave(channel: string): void;
  send(channel: string, message: unknown): void;
  /**
   * Whether this channel is really joined at the service right now. Left out (the pretend line): always. The room
   * waits for it before it starts counting how long nobody has answered.
   */
  up?(channel: string): boolean;
}
