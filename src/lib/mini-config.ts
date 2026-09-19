/** Client-safe Mini Games settings. */

export type MiniGame = "quick_snap" | "start_sit" | "drive" | "streak" | "hot_take";

export interface MiniGameDef {
  key: MiniGame;
  name: string;
  hook: string;
  fee: number;
  seconds: string;
  pays: string;
}

export const MINI_GAME_LIST: MiniGameDef[] = [
  {
    key: "quick_snap",
    name: "Quick Snap",
    hook: "Four calls off tonight's slate.",
    fee: 25,
    seconds: "45s",
    pays: "3/4 pays 60 · 4/4 pays 120",
  },
  {
    key: "start_sit",
    name: "Start/Sit",
    hook: "Two players. Who goes off tonight?",
    fee: 25,
    seconds: "30s",
    pays: "Right pays 45 · tie returns your entry",
  },
  {
    key: "drive",
    name: "Drive",
    hook: "Three reads on a game you're watching.",
    fee: 50,
    seconds: "60s",
    pays: "30 per correct · up to 90",
  },
  {
    key: "streak",
    name: "Streak",
    hook: "One pick a day. Miss and it's gone.",
    fee: 15,
    seconds: "15s",
    pays: "20 up to 150 as it grows",
  },
  {
    key: "hot_take",
    name: "Hot Take",
    hook: "Five questions, graded on the spot.",
    fee: 15,
    seconds: "60s",
    pays: "4/5 pays 40 · 5/5 pays 70",
  },
];

export const MINI_GAME_MAP: Record<MiniGame, MiniGameDef> = Object.fromEntries(
  MINI_GAME_LIST.map((g) => [g.key, g]),
) as Record<MiniGame, MiniGameDef>;

export const MINI_DAILY_LIMIT = 15;
