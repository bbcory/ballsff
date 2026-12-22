/**
 * Rebuild — the league news feed and ticker. Pure.
 *
 * Headlines come from what actually happened in the save (games, trades,
 * signings, injuries, coaching moves, holdouts, awards, records). Each kind of
 * story has several wordings, picked by a seeded roll, so a feed doesn't read
 * like a form letter.
 */
import { makeRng, mixSeed } from "../games/rng";
import type { RebuildSave } from "./season";

export type NewsKind = "game" | "upset" | "big" | "streak" | "trade" | "sign" | "injury" | "coach" | "holdout" | "demand" | "award" | "record" | "retire" | "draft" | "owner" | "hof" | "champ" | "you" | "dev";

export interface NewsItem {
  s: number;
  w: number;
  k: NewsKind;
  txt: string;
  /** Teams and players the story is about. */
  t?: number[] | undefined;
  p?: string[] | undefined;
  /** A big story (shown first, in the ticker). */
  big?: 1 | undefined;
}

export const NEWS_MAX = 500;

/** Add a headline. */
export function addNews(save: RebuildSave, item: Omit<NewsItem, "s" | "w"> & { s?: number; w?: number }) {
  if (!save.news) save.news = [];
  save.news.push({ s: item.s ?? save.season, w: item.w ?? save.week, ...item } as NewsItem);
  if (save.news.length > NEWS_MAX) save.news.splice(0, save.news.length - NEWS_MAX);
}

/** Pick one wording. `{a}` style slots are filled from `v`. */
export function say(save: RebuildSave, key: string, forms: string[], v: Record<string, string | number>): string {
  const rng = makeRng(mixSeed(save.seed, `news:${save.season}:${save.week}:${key}:${save.news?.length ?? 0}`));
  const f = rng.pick(forms);
  return f.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
}

/** Latest headlines, newest first. */
export function latestNews(save: RebuildSave, n = 30, filter?: (x: NewsItem) => boolean): NewsItem[] {
  const out: NewsItem[] = [];
  const list = save.news ?? [];
  for (let i = list.length - 1; i >= 0 && out.length < n; i--) {
    const x = list[i] as NewsItem;
    if (!filter || filter(x)) out.push(x);
  }
  return out;
}

/** The ticker: the last few big stories, then the latest of the rest. */
export function ticker(save: RebuildSave, n = 10): NewsItem[] {
  const big = latestNews(save, n, (x) => !!x.big);
  if (big.length >= n) return big;
  const seen = new Set(big);
  return [...big, ...latestNews(save, n * 2).filter((x) => !seen.has(x))].slice(0, n);
}

export const NEWS_LABEL: Record<NewsKind, string> = {
  game: "Game",
  upset: "Upset",
  big: "Big game",
  streak: "Streak",
  trade: "Trade",
  sign: "Signing",
  injury: "Injury",
  coach: "Coaching",
  holdout: "Holdout",
  demand: "Trade request",
  award: "Award",
  record: "Record",
  retire: "Retirement",
  draft: "Draft",
  owner: "Owner",
  hof: "Hall of Fame",
  champ: "Champion",
  you: "Your team",
  dev: "Development",
};
