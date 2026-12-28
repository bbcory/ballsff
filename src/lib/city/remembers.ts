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
  sunday: says("Pops", "Oh, you again. Earl still ain't slept right, man.", "You're back? Okay, we'll go easy. We always say that.", "Man, that one took a year off me. Come on, run it back.", "Deacon's still telling people he slipped. Let him."),
  // Small, quick to shoot, happy.
  deep: says("Lefty", "Man, you guarded us clear out to the fence. That's rude.", "We hit a few last time, didn't we? Got a few more.", "One shot, man. I've been wanting it back all week.", "You dunked on Net! He won't shoot inside the arc now."),
  // In your shirt.
  hands: says("Ghost", "You wouldn't let go of the ball. I didn't care for that.", "I had your dribble all day last time. Want some more?", "That loose ball at the end? Yeah, I still think about it.", "You went over Magpie, and his hands ain't come down since."),
  // Young legs, everything to the rim.
  rattlers: says("Jet", "You walled us up last time. We're jumping higher today.", "We were up there all day, remember? Look up.", "Two points! Hammer hasn't said a word since, not one.", "You dunked on Spring. On SPRING! He wants you first."),
  // Two guards and the biggest man in the park.
  light: says("Skip", "You shot over him all day, so today he's coming out.", "You went right at Beacon last time. How'd that go?", "That was close, and he only blocked like half of 'em.", "Somebody dunked on Beacon, and he wants to meet you."),
  // Two men, one play, since they were kids.
  screen: says("Slip", "You guarded it right. Nobody does that. Do it again.", "Same play as last time, and you know it's coming.", "One stop, man. We should've run it one more time.", "You dunked on Hinge, so now we got a play for that."),
  // They don't say much.
  watch: says("Owl", "You won.", "You know how it goes.", "That was close.", "Lantern remembers."),
  // Their court.
  regulars: says("Boss", "You beat us here one time. Sit down, we got next.", "Back to visit? Your bench is right where you left it.", "That one was closer than we like. Won't happen again.", "Doc hadn't been dunked on in years. He's still counting."),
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
