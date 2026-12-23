/**
 * Weekly quests and lifetime milestones (pure). Both are checked on the server against real
 * records (points_counts, migration 0300), never from the phone.
 */
import { EARN, easternWeekStart } from "./points";

/** What points_counts sends back. */
export interface PointsCounts {
  earned: number;
  gifted: number;
  checkins: number;
  challenges: number;
  wins: number;
  trades: number;
  titles: number;
  live: number;
  picks: number;
  stubs: number;
  packs: number;
  games: number;
  /** "ref_type:ref_id" of every milestone paid, and this week's quests. */
  paid: string[];
  week: { earned: number; checkins: number; challenges: number; live: number; picks: number; packs: number; games: number; dailies: number };
}

export type QuestKey = "earn" | "checkins" | "challenges" | "packs" | "dailies" | "games" | "live" | "picks";
export interface Quest {
  key: QuestKey;
  label: string;
  how: string;
  need: number;
  to: string;
}
export const QUESTS: Record<QuestKey, Quest> = {
  earn: { key: "earn", label: "Earn 500 BB Points", how: "From anything you do. Level rewards and quests don't count", need: 500, to: "/points?tab=earn" },
  checkins: { key: "checkins", label: "Check in on 5 days", how: "Open the app on five days this week", need: 5, to: "/points" },
  challenges: { key: "challenges", label: "Finish 10 daily challenges", how: "Three new ones every day", need: 10, to: "/points" },
  packs: { key: "packs", label: "Open 5 packs", how: "Your free daily packs count", need: 5, to: "/cards" },
  dailies: { key: "dailies", label: "Finish 5 daily games", how: "Any sport, any game", need: 5, to: "/games" },
  games: { key: "games", label: "Finish 8 games", how: "Daily or unlimited, all games count", need: 8, to: "/games" },
  live: { key: "live", label: "Follow 5 live games", how: "Keep each one open for 3 minutes", need: 5, to: "/live" },
  picks: { key: "picks", label: "Get 8 Live Picks right", how: "Free calls on live games", need: 8, to: "/live" },
};
export const QUESTS_PER_WEEK = 4;
/** Two that say the same thing never come up together. */
const CLASH: [QuestKey, QuestKey][] = [["dailies", "games"], ["live", "picks"]];

/** This week's four, the same for everyone so people can talk about them. */
export function weeklyQuests(week = easternWeekStart()): QuestKey[] {
  const n = Math.round(Date.parse(`${week}T12:00:00Z`) / (7 * 86_400_000));
  // Two about showing up, two about playing; the pairs turn at different speeds so weeks don't repeat soon.
  const show: QuestKey[] = ["earn", "checkins", "challenges", "packs"];
  const play = CLASH.map((pair, i) => pair[Math.floor(n / (i + 1)) % 2]!);
  const a = show[n % 4]!;
  const b = show[(n + 1 + (Math.floor(n / 4) % 3)) % 4]!;
  return [a, b, ...play];
}
export interface QuestStatus extends Quest {
  have: number;
  done: boolean;
  paid: boolean;
}
export function questStatus(c: PointsCounts, week = easternWeekStart()): { list: QuestStatus[]; sweepPaid: boolean } {
  const list = weeklyQuests(week).map((k) => {
    const have = Math.min(QUESTS[k].need, Number(c.week[k === "earn" ? "earned" : k] ?? 0));
    return { ...QUESTS[k], have, done: have >= QUESTS[k].need, paid: c.paid.includes(`points_quest:${week}:${k}`) };
  });
  return { list, sweepPaid: c.paid.includes(`points_quests:${week}`) };
}
export const QUEST_PAY = EARN.quest;

// ---------------------------------------------------------------- milestones

export type MilestoneKey = "streak" | "earned" | "wins" | "titles" | "trades" | "games" | "challenges" | "packs" | "live" | "picks" | "stubs";
export interface Milestone {
  key: MilestoneKey;
  name: string;
  /** "{n}" becomes the step's number. */
  goal: string;
  /** [how many, what it pays]. */
  steps: [number, number][];
  group: "Every day" | "Fantasy" | "Games and cards" | "Live and in person";
  to: string;
}
export const MILESTONES: Milestone[] = [
  { key: "streak", name: "Never miss", goal: "Reach a {n}-day streak", steps: [[7, 100], [30, 300], [100, 1000], [200, 2000], [365, 5000]], group: "Every day", to: "/points" },
  { key: "challenges", name: "Challenge taker", goal: "Finish {n} daily challenges", steps: [[10, 100], [50, 300], [150, 750], [400, 2000]], group: "Every day", to: "/points" },
  { key: "earned", name: "Bankroll", goal: "Earn {n} BB Points", steps: [[5000, 250], [25_000, 1000], [100_000, 3000], [200_000, 5000]], group: "Every day", to: "/points?tab=earn" },
  { key: "wins", name: "Winner", goal: "Win {n} fantasy matchups", steps: [[5, 200], [20, 500], [60, 1500], [150, 4000]], group: "Fantasy", to: "/matchups" },
  { key: "trades", name: "Dealmaker", goal: "Complete {n} trades", steps: [[1, 50], [10, 300], [30, 1000], [100, 3000]], group: "Fantasy", to: "/trades" },
  { key: "titles", name: "Champion", goal: "Win {n} league titles", steps: [[1, 500], [3, 1500], [5, 3000]], group: "Fantasy", to: "/" },
  { key: "games", name: "Gamer", goal: "Finish {n} games", steps: [[10, 100], [50, 300], [200, 1000], [1000, 3000]], group: "Games and cards", to: "/games" },
  { key: "packs", name: "Ripper", goal: "Open {n} packs", steps: [[10, 100], [50, 250], [200, 750], [1000, 2500]], group: "Games and cards", to: "/cards" },
  { key: "live", name: "In the building", goal: "Follow {n} live games", steps: [[5, 100], [25, 300], [100, 1000], [300, 2500]], group: "Live and in person", to: "/live" },
  { key: "picks", name: "Called it", goal: "Get {n} Live Picks right", steps: [[10, 100], [50, 300], [200, 1000], [1000, 3000]], group: "Live and in person", to: "/live" },
  { key: "stubs", name: "I was there", goal: "Log {n} games in Stubs", steps: [[1, 50], [10, 300], [30, 1000], [100, 3000]], group: "Live and in person", to: "/stubs" },
];
const num = (n: number) => n.toLocaleString("en-US");
/** "Win 1 league titles" reads wrong: one of something drops the s. */
export function milestoneGoal(m: Milestone, n: number): string {
  const s = m.goal.replace("{n}", num(n));
  return n === 1 ? s.replace(/s( in Stubs)?$/, "$1") : s;
}

export interface MilestoneStatus {
  key: MilestoneKey;
  have: number;
  /** Steps collected, and steps reached but not collected yet. */
  collected: number;
  waiting: number[];
  /** What collecting now pays. */
  owed: number;
}
export const milestoneRef = (key: MilestoneKey, step: number) => `${key}:${step}`;
export function milestoneStatus(c: PointsCounts, bestStreak: number): MilestoneStatus[] {
  const paid = new Set(c.paid);
  return MILESTONES.map((m) => {
    const have = m.key === "streak" ? bestStreak : Number(c[m.key] ?? 0);
    const isPaid = (i: number) => paid.has(`points_milestone:${milestoneRef(m.key, i)}`);
    const waiting = m.steps.map((_, i) => i).filter((i) => have >= m.steps[i]![0] && !isPaid(i));
    return { key: m.key, have, collected: m.steps.filter((_, i) => isPaid(i)).length, waiting, owed: waiting.reduce((n, i) => n + m.steps[i]![1], 0) };
  });
}
