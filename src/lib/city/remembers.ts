/**
 * City · they remember you: Park's eight teams have played him before, and the second time one of them says so. One line, from one of
 * their three (game/teams.ts), about how the last game went: he won, they won, it was close either way, or he dunked on one of them.
 * Words only, as data. Whoever builds it hands in the team and what happened last time and gets who speaks and what he says; a first
 * meeting gets nothing. Nothing about betting or cash; nobody here is real.
 */

export type MetTeam = "sunday" | "deep" | "hands" | "rattlers" | "light" | "screen" | "watch" | "regulars";
/** How the last game with them went, as they would tell it. */
export type MetHow = "won" | "lost" | "close" | "poster";
export interface MetLast {
  /** He won it. */
  won: boolean;
  /** By how many, either way. */
  margin: number;
  /** He dunked on one of them. */
  poster?: boolean;
}
export interface Remembered {
  /** The one of their three who says it, as teams.ts names him. */
  who: string;
  t: string;
  how: MetHow;
}

/** A game decided by this little is "close", whoever won it. */
export const MET_CLOSE = 2;
/** A line stands over a man's head before the game: short. */
export const MET_MAX = 66;

const says = (who: string, won: string, lost: string, close: string, poster: string) => ({ who, lines: { won, lost, close, poster } });

/** `won`: HE won last time. `lost`: THEY did. */
export const REMEMBERS: Record<MetTeam, { who: string; lines: Record<MetHow, string> }> = {
  // Three friends, twenty years of Sundays.
  sunday: says("Pops", "You again. Earl hasn't slept right since.", "Back for more? We'll go easy. We always say that.", "That one took a year off me. Let's do it again.", "Deacon still tells people it was a slip."),
  // Small, quick to shoot, happy.
  deep: says("Lefty", "You guarded us out to the fence. Rude. Run it back.", "We made a few last time. We'll make a few more.", "One shot decided it. I've got another one right here.", "You dunked on Net. Net shoots from farther out now."),
  // In your shirt.
  hands: says("Ghost", "You kept the ball last time. Didn't like that.", "I've still got your dribble from last time. Want it back?", "It came down to one loose ball. I think about it.", "You went over Magpie. Magpie's hands have been up since."),
  // Young legs, everything to the rim.
  rattlers: says("Jet", "You walled it up on us. We jump higher today.", "We were up there all day last time. Look up.", "Two points. Hammer hasn't said a word since.", "You dunked on Spring. On SPRING. Spring wants you first."),
  // Two guards and the biggest man in the park.
  light: says("Skip", "You shot over him all day. He's coming out today.", "You went at Beacon last time. How did that go.", "That was close, and he only blocked half of them.", "Somebody dunked on Beacon. He wants to meet you."),
  // Two men, one play, since they were kids.
  screen: says("Slip", "You guarded it right. Nobody guards it right. Again.", "Same play as last time. You know it's coming.", "One stop decided it. We ran it once too few.", "You dunked on Hinge. We've got a play for that now."),
  // They don't say much.
  watch: says("Owl", "You won.", "You know how this goes.", "Close.", "Lantern remembers."),
  // Their court.
  regulars: says("Boss", "You beat us here. Once. Sit down, we've got next.", "Visiting again? The bench is where you left it.", "That one was closer than we like. It won't be.", "Doc hadn't been dunked on in years. Doc is counting."),
};

/**
 * What they say when he meets them again. A poster comes first (nobody forgets one), then a close game, then who won.
 * `last` is the last game with THIS team; none, and nobody says anything.
 */
export function remembers(team: MetTeam, last: MetLast | undefined): Remembered | null {
  if (!last) return null;
  const how: MetHow = last.poster ? "poster" : Math.abs(last.margin) <= MET_CLOSE ? "close" : last.won ? "won" : "lost";
  const x = REMEMBERS[team];
  return { who: x.who, t: x.lines[how], how };
}
