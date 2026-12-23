/** Career — character badges: earned in the story, the same in both sports, their effects applied by the core (core.ts), not by a game. */
import type { BadgeDef } from "./contract";

const mk = (id: string, name: string, note: string, earn: string, xp: [number, number, number, number, number], text: [string, string, string, string, string]): BadgeDef => ({
  id, name, group: "Character", note, earn, kind: "character", tiers: xp.map((x, i) => ({ need: {}, xp: x, text: text[i]! })), cost: [1, 1, 2, 2, 3],
});
export const CHARACTER_BADGES: BadgeDef[] = [
  mk("leader", "Leader", "Teammates look for you more.", "Put the team first when it counts", [12, 40, 90, 170, 300], ["Teammates trust you a little more", "Teammates trust you more", "The room is yours", "They'd run through a wall", "They'll tell stories about it"]),
  mk("film", "Film Junkie", "You grow faster from every game.", "Choose the film room and ask good questions", [12, 40, 90, 170, 300], ["2 percent faster growth", "4 percent faster growth", "6 percent faster growth", "8 percent faster growth", "10 percent faster growth"]),
  mk("ice", "Ice", "Coaches trust you when it's close.", "Stay steady when it goes wrong", [12, 40, 90, 170, 300], ["A little more of the game plan", "More of the game plan", "The ball late", "The ball late, every time", "There was never a question"]),
  mk("showman", "Showman", "Your following grows faster.", "Give them something to talk about", [12, 40, 90, 170, 300], ["Followers up 15 percent faster", "30 percent faster", "45 percent faster", "60 percent faster", "75 percent faster"]),
  mk("iron", "Iron Man", "Games take less out of you.", "Take care of your body, year after year", [12, 40, 90, 170, 300], ["7 percent less wear", "14 percent less wear", "21 percent less wear", "28 percent less wear", "35 percent less wear"]),
  mk("mentor", "Mentor", "Young teammates play better around you.", "Look after the next one", [12, 40, 90, 170, 300], ["A rookie listens", "The young players listen", "They sit with you", "They play like you", "They become you"]),
];
