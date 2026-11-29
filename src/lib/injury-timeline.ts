/**
 * Return timelines read from news (Nov 29, 2026, Cory: all three of his IR players said "no
 * date"). Team beat reporters and ESPN usually state a timeline in a headline or summary
 * ("expected to miss 4-6 weeks", "targeting a Week 15 return", "placed on IR"), even when
 * the injury report has no return date. Pure, tested in tests/injury-timeline.test.ts.
 */

export interface NewsLike { headline: string; summary?: string | undefined; published: string }

export interface NewsTimeline {
  /** Earliest expected return (YYYY-MM-DD), when a week count or date was given. */
  earliest: string | null;
  latest: string | null;
  /** An NFL week named outright ("targeting a Week 15 return"). */
  week: number | null;
  seasonOver: boolean;
  /** Back very soon: practice window opened / designated to return / activated. */
  soon: boolean;
  /** The sentence it came from and when it was published. */
  quote: string;
  published: string;
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : WORDS[s.toLowerCase()] ?? NaN);
const N = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)";

function addDays(iso: string, days: number) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d.toISOString().slice(0, 10);
}

/** Split into sentences so a quote stays short and a negation stays with its own clause. */
function sentences(text: string) {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

/** One sentence → timeline, or null when it states none. */
export function readTimeline(sentence: string, published: string): Omit<NewsTimeline, "quote" | "published"> | null {
  const t = sentence.toLowerCase();
  if (/\b(won't|will not|not expected to|isn't expected to|doesn't expect to|avoid(?:ed|s)?|no) (?:miss|be out|need)/.test(t)) return null;
  if (/(season[- ]ending|out for (?:the )?(?:rest of the )?season|done for (?:the )?season|miss the rest of the (?:regular )?season|remainder of the season)/.test(t)) {
    return { earliest: null, latest: null, week: null, seasonOver: true, soon: false };
  }
  const wk = /\b(?:return|back|debut|activated?)\b[^.]{0,40}?\bweek (\d{1,2})\b/.exec(t) ?? /\bweek (\d{1,2}) return\b/.exec(t);
  if (wk) return { earliest: null, latest: null, week: Number(wk[1]), seasonOver: false, soon: false };
  const range = new RegExp(`\\b(?:miss|out|sidelined|sideline|shelved|recovery of|timeline of)\\b[^.]{0,30}?${N}\\s*(?:-|–|to)\\s*${N}\\s*(weeks?|months?)`).exec(t);
  if (range) {
    const unit = range[3]!.startsWith("month") ? 30 : 7;
    const a = num(range[1]!), b = num(range[2]!);
    if (Number.isFinite(a) && Number.isFinite(b)) return { earliest: addDays(published, a * unit), latest: addDays(published, b * unit), week: null, seasonOver: false, soon: false };
  }
  const single = new RegExp(`\\b(?:miss|out|sidelined|shelved|out for)\\b[^.]{0,30}?(?:at least |about |roughly |around )?${N}\\s*(weeks?|months?|games?)`).exec(t);
  if (single) {
    const unit = single[2]!.startsWith("month") ? 30 : 7;
    const a = num(single[1]!);
    if (Number.isFinite(a)) return { earliest: addDays(published, a * unit), latest: null, week: null, seasonOver: false, soon: false };
  }
  if (/(practice window (?:was |has been )?opened|designated (?:to|for) return|opened (?:his|the) (?:21-day )?(?:practice )?window|activated (?:him )?(?:off|from) (?:injured reserve|ir))/.test(t)) {
    return { earliest: null, latest: null, week: null, seasonOver: false, soon: true };
  }
  return null;
}

/** Newest news item that states a timeline (headline first, then its summary). */
export function timelineFromNews(items: NewsLike[], maxAgeDays = 45, now = Date.now()): NewsTimeline | null {
  const sorted = [...items].filter((i) => now - Date.parse(i.published) < maxAgeDays * 86_400_000).sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
  for (const item of sorted) {
    for (const s of [...sentences(item.headline), ...sentences(item.summary ?? "")]) {
      const hit = readTimeline(s, item.published);
      if (hit) return { ...hit, quote: s.length > 160 ? `${s.slice(0, 157)}…` : s, published: item.published };
    }
  }
  return null;
}

/** When he went on injured reserve, from the newest "placed on IR" item (YYYY-MM-DD). */
export function irPlacedOn(items: NewsLike[]): string | null {
  const hit = [...items]
    .sort((a, b) => Date.parse(b.published) - Date.parse(a.published))
    .find((i) => /\b(placed|placing|place|moved|moves|landed|lands|goes|going|headed)\b[^.]{0,30}\b(on|to)\b[^.]{0,12}\b(injured reserve|ir)\b/i.test(`${i.headline} ${i.summary ?? ""}`));
  return hit ? hit.published.slice(0, 10) : null;
}
