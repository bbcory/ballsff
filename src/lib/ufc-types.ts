export type UfcRankTag = { champion: boolean; rank: number | null; p4p: number | null; division: string };

export type UfcRank = {
  id: string;
  name: string;
  nickname: string;
  record: string;
  /** 0 = champion. */
  rank: number | null;
  previous: number | null;
  trend: string;
  defenses: number;
  headshot: string;
  flag: string;
};

export type UfcDivision = {
  key: string;
  title: string;
  short: string;
  limit: string;
  gender: "men" | "women";
  p4p: boolean;
  champion: UfcRank | null;
  ranks: UfcRank[];
};

export type UfcHistoryFight = {
  id: string;
  date: string;
  event: string;
  opponentId: string;
  opponent: string;
  opponentHeadshot: string;
  weightClass: string;
  result: "W" | "L" | "D" | "-";
  method: string;
  methodDetail: string;
  round: number | null;
  time: string;
  /** Scheduled rounds (5 = title fight or main event). */
  rounds?: number | null;
  /** True when the fight card labels this bout a title fight. */
  titleFight?: boolean;
  /** Feed link for this bout, used to pull fight stats. */
  compRef?: string;
};

export type UfcFighter = {
  id: string;
  name: string;
  nickname: string;
  headshot: string;
  flag: string;
  country: string;
  record: string;
  koRecord: string;
  subRecord: string;
  age: number | null;
  height: string;
  weight: string;
  reach: string;
  stance: string;
  style: string;
  team: string;
  weightClass: string;
  rank: UfcRankTag | null;
  streak: string;
  history: UfcHistoryFight[];
  next: UfcHistoryFight | null;
};

export type UfcCardFighter = {
  id: string;
  name: string;
  short: string;
  record: string;
  flag: string;
  country: string;
  headshot: string;
  winner: boolean;
  rank: UfcRankTag | null;
};

export type UfcCardFight = {
  id: string;
  segment: string;
  weightClass: string;
  rounds: number;
  title: boolean;
  state: "pre" | "in" | "post";
  period: number;
  clock: string;
  detail: string;
  start: string;
  broadcast: string;
  fighters: UfcCardFighter[];
};

export type UfcCardEvent = {
  id: string;
  name: string;
  short: string;
  date: string;
  venue: string;
  /** Main card / Prelims / Early prelims start times and where each airs (from the fightcenter feed). */
  segments?: Array<{ label: "Main card" | "Prelims" | "Early prelims"; start: string; broadcast: string }>;
  fights: UfcCardFight[];
};

export type UfcFight = UfcCardFight & {
  event: string;
  venue: string;
  result: { method: string; detail: string; round: number | null; time: string } | null;
  stats: Array<{ label: string; group: "main" | "target" | "position"; values: string[]; raw: number[] }>;
  timeline: Array<{ id: string; type: string; round: number; clock: string }>;
};

export function rankLabel(tag: UfcRankTag | null | undefined): string {
  if (!tag) return "";
  if (tag.champion) return "C";
  if (tag.rank != null) return `#${tag.rank}`;
  return "";
}
