/** BB Points without a backend, for looking at the screens: ?pts=<points earned>, or 0 for someone brand new. */
import { CHALLENGES, dailyChallenges, levelFor, nextStreakBonus, type PointsEvent } from "@/lib/points";
import { milestoneStatus, questStatus, type PointsCounts } from "@/lib/points-goals";

const P = () => Number(new URLSearchParams(location.search).get("pts") ?? 57000);
const old = () => P() > 1000;
const counts = (): PointsCounts => old() ? { earned: P(), gifted: 0, checkins: 60, challenges: 34, wins: 23, trades: 4, titles: 1, live: 7, picks: 0, stubs: 3, packs: 71, games: 66, paid: ["points_milestone:streak:0", "points_milestone:games:0", "points_milestone:packs:0"], week: { earned: 353, checkins: 3, challenges: 6, live: 1, picks: 9, packs: 6, games: 5, dailies: 5 } } : { earned: P(), gifted: 0, checkins: 1, challenges: 0, wins: 0, trades: 0, titles: 0, live: 0, picks: 0, stubs: 0, packs: 0, games: 0, paid: [], week: { earned: 10, checkins: 1, challenges: 0, live: 0, picks: 0, packs: 0, games: 0, dailies: 0 } };
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
export const getPointsHub = async () => {
  const q = questStatus(counts());
  const keys = dailyChallenges("me", "2026-12-22", true);
  const streak = old() ? 45 : 1;
  return {
    balance: old() ? 10_021_657 : 10, todayEarned: old() ? 75 : 10, weekEarned: old() ? 353 : 10, level: levelFor(P()),
    vaultPacks: old() ? { holo: 3, ice: 1, goldfoil: 0, molten: 0, super: 0, black: 0 } : { holo: 0, ice: 0, goldfoil: 0, molten: 0, super: 0, black: 0 },
    streak: { current: streak, best: streak, checkedIn: true, next: nextStreakBonus(streak) }, bonusPacks: old() ? 50 : 0,
    challenges: keys.map((k, i) => ({ ...CHALLENGES[k], done: old() && i === 0, paid: old() && i === 0 })), sweepPaid: false, weekly: { days: old() ? 2 : 0, need: 5, paid: false },
    savers: old() ? 2 : 0, checkinBonus: 0, quests: { list: q.list, sweepPaid: q.sweepPaid }, milestones: milestoneStatus(counts(), streak),
    events: [] as PointsEvent[], ready: true,
    history: old() ? [["daily_streak", 40, 1], ["challenge", 25, 2], ["pack_open", -250, 5], ["fantasy_win", 75, 20], ["card_pay", 44, 26], ["level_reward", 7500, 40], ["Superlative: Boom of the Week", 25, 60], ["live_watch", 10, 70]].map(([reason, amount, h], i) => ({ id: String(i), reason: String(reason), amount: Number(amount), at: ago(Number(h)) })) : [],
  };
};
export const myPoints = async () => { const h = await getPointsHub(); return { balance: h.balance, todayEarned: h.todayEarned, level: h.level, levelPending: false, streak: h.streak.current, checkedIn: true, history: h.history }; };
export const claimDaily = async () => ({ events: [] as PointsEvent[] });
export const claimMilestones = async () => ({ amount: 1250, events: [] as PointsEvent[] });
export const getPointsBoard = async () => {
  const n = ["Marcus T", "Jess", "Cory", "Sam Whitfield", "Dre", "Big Tone", "Kay", "Ola", "Rico"];
  const e = [237000, 121000, P(), 48000, 31000, 14000, 9000, 4000, 1200];
  const rows = n.map((name, i) => ({ name, username: name, avatar: null, level: levelFor(e[i]!).level, tier: levelFor(e[i]!).tier, week: 1900 - i * 190, you: i === 2, earned: e[i]! }));
  const cut = (l: typeof rows) => ({ rows: l.map((r, i) => ({ ...r, place: i + 1 })), you: null });
  return { week: cut(rows), level: cut([...rows].sort((a, b) => b.earned - a.earned)) };
};
const nothing = async () => ({ amount: 0 });
export { nothing as claimScoresCheckin, nothing as startLiveWatch, nothing as claimLiveWatch };
const me = { user: { id: "me" }, profile: { display_name: "Cory", username: "cory", avatar_path: null }, ready: true, isSiteAdmin: true, isBeta: false };
export const useAuth = () => me;
