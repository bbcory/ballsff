/**
 * Career: the call, five years on (offers/26, item 5). What he is doing now, then the phone: in, he gives the speech and
 * picks who he thanks; not in, an old teammate is on the line. The vote itself is worked out as it always was. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

export const HALL_CALL = { on: true };
export const hallCallOn = () => HALL_CALL.on && arcadeOn();

export interface Now {
  line: string;
  ring: string;
}
/** Five years later. One of a few lives, the same one every time for this career. */
export function fiveYears(sport: "nfl" | "nba", town: string, seed: number): Now {
  const ball = sport === "nfl" ? "football" : "basketball";
  const lives = [
    `You coach ${ball} at your old school in ${town}. The kids think you're strict. You think you're easy.`,
    `You talk about ${ball} on TV two nights a week. You still argue with the screen at home.`,
    `You run a summer camp in ${town}. Every July somebody's kid beats you at something and tells everyone.`,
    `You're home. You do the school run, you burn breakfast, and nobody's timing you.`,
  ];
  return { line: lives[seed % lives.length]!, ring: "It's the week of the Hall of Fame vote. Your phone's buzzing." };
}

export interface Thanks {
  id: string;
  label: string;
  /** What he says at the microphone, and what comes back. */
  says: string;
  back: string;
}
/** The speech, if he is in: three people he can start with. */
export function speech(parent: "Mom" | "Dad", coach: string | null): Thanks[] {
  return [
    {
      id: "parent",
      label: `Start with ${parent}`,
      says: `${parent}, stand up. No, stand up. You drove me to every one of those practices and you never once said you were tired.`,
      back: `${parent}'s shaking ${parent === "Mom" ? "her" : "his"} head at you and crying at the same time.`,
    },
    {
      id: "coach",
      label: coach ? `Start with ${coach}` : "Start with your coaches",
      says: coach ? `${coach}, you told me the truth when I didn't want it. I hated that. Thank you.` : "Every coach who stayed late with me: I noticed. I should've said it back then.",
      back: coach ? `${coach} nods once. That's about as much as anybody's ever gotten.` : "Somewhere in the back a gray-haired man stops pretending to read the program.",
    },
    {
      id: "guys",
      label: "Start with the guys",
      says: "I didn't do one thing out there by myself. You know who you are, and you still owe me for dinner.",
      back: "The whole back row's yelling that it was your turn to pay.",
    },
  ];
}

/** Not in: the phone rings anyway, and it's still a good call. */
export function teammateCall(name: string | null): { who: string; lines: string[] } {
  return {
    who: name ?? "An old teammate",
    lines: [
      "I saw the list. Look, I'm not gonna tell you it doesn't matter.",
      "But I was there, okay? I know what you did on the days nobody filmed.",
      "You eating this weekend? Good. I'm coming over.",
    ],
  };
}
