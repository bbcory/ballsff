/**
 * Rebuild NHL — the league's news feed. Pure.
 * Every story has several wordings; say() picks one from the save's seed so the same story
 * doesn't read the same twice in a row.
 */
import { hashId } from "./ratings";
import type { HSave, NewsItem } from "./season";

const MAX_NEWS = 400;

export function pushNews(save: HSave, items: NewsItem | NewsItem[]) {
  const list = Array.isArray(items) ? items : [items];
  if (!list.length) return;
  save.news.push(...list);
  if (save.news.length > MAX_NEWS) save.news.splice(0, save.news.length - MAX_NEWS);
}

/** Pick one wording, fixed for a given key. */
export function say(save: Pick<HSave, "seed">, key: string, options: string[]): string {
  return options[hashId(`${save.seed}:${key}`) % options.length] as string;
}

export const note = (save: HSave, k: NewsItem["k"], t: string, tm?: number, p?: string): NewsItem => ({ s: save.season, d: save.day, k, t, ...(tm != null ? { tm } : {}), ...(p ? { p } : {}) });
