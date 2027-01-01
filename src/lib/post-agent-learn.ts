/**
 * What the account's own numbers say about what to post (Jan 1, 2027). Pure, tested in tests/post-agent-learn.test.ts.
 *
 * Until now the template that had waited longest went out, and no result was ever read. Now each sent TikTok's views
 * and average seconds watched are read from Buffer once a day and kept on its own row (post_queue.checks.result, no
 * new column), by how many days old the video was when read. A post is judged against what the account's other
 * videos had at the same age, watch time counting more than views, and a template with few posts is pulled toward
 * the average. With no numbers (Buffer down, or not enough yet) everything runs as before.
 */

/** [views, average seconds watched] by age in whole days (1 to MAX_AGE; MAX_AGE means that or older). */
export type Readings = Record<string, [number, number]>;
export const MAX_AGE = 7;
const DAY = 86_400_000;

export const ageOf = (postedAt: string, now: number) => Math.min(MAX_AGE, Math.floor((now - Date.parse(postedAt)) / DAY));

/**
 * The readings with today's added, or null when there is nothing new to keep: under a day old, already read at this
 * age, or TikTok hasn't reported yet (Buffer sends 0 for that, the same as a real zero).
 */
export function addReading(have: Readings | undefined, postedAt: string, now: number, views: number, watch: number): Readings | null {
  const age = ageOf(postedAt, now);
  if (!(age >= 1) || !(views > 0) || !(watch > 0) || have?.[String(age)]) return null;
  return { ...have, [String(age)]: [Math.round(views), Math.round(watch * 100) / 100] };
}

export interface Measured { template: string; /** The words it went out with: caption, and the video's own hook. */ text: string; readings: Readings; /** Eastern HH:MM it went out, left out on Sundays (their times are fixed). */ time?: string }
export interface Scored { template: string; text: string; score: number; /** Views against the usual at that age, alone. */ reach: number; time?: string }

const WATCH_WEIGHT = 0.65, SCORE_CAP = 1.5, MIN_PEERS = 5;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Each post against the middle of the account's videos at the same age (0 = typical, above 0 = better). */
export function scorePosts(posts: readonly Measured[]): Scored[] {
  const out: Scored[] = [];
  for (const p of posts) {
    const ages = Object.keys(p.readings).map(Number);
    if (!ages.length) continue;
    const age = Math.max(...ages);
    // Too few at exactly this age (a young account, or the first days of reading): take the neighbouring ages too.
    let peers: Array<[number, number]> = [];
    for (let wide = 0; wide < MAX_AGE && peers.length < MIN_PEERS; wide++) {
      peers = posts.flatMap((o) => {
        for (let d = 0; d <= wide; d++) {
          const r = o.readings[String(age - d)] ?? o.readings[String(age + d)];
          if (r) return [r];
        }
        return [];
      });
    }
    if (peers.length < MIN_PEERS) continue;
    const [views, watch] = p.readings[String(age)]!;
    const score = (1 - WATCH_WEIGHT) * Math.log(views / median(peers.map((r) => r[0]))) + WATCH_WEIGHT * Math.log(watch / median(peers.map((r) => r[1])));
    const capped = (x: number) => Math.max(-SCORE_CAP, Math.min(SCORE_CAP, x));
    out.push({ template: p.template, text: p.text, score: capped(score), reach: capped(Math.log(views / median(peers.map((r) => r[0])))), ...(p.time ? { time: p.time } : {}) });
  }
  return out;
}

/** Posts' worth of "average" every record starts with, so two lucky videos don't crown a template. */
const PRIOR = 3;
export interface Value { score: number; n: number }

export function valueOf(posts: readonly Scored[]): Value {
  return { score: posts.reduce((a, p) => a + p.score, 0) / (posts.length + PRIOR), n: posts.length };
}

export interface Taste {
  /** By template id. One that isn't here has no posts yet and counts as average. */
  value: Record<string, Value>;
  /** Templates whose video failed its check lately: tried after everything else. */
  broken: ReadonlySet<string>;
}

/** Under this many scored posts there is nothing to go on. */
export const MIN_SCORED = 8;

export function tasteFrom(scored: readonly Scored[], broken: ReadonlySet<string> = new Set()): Taste {
  const value: Record<string, Value> = {};
  if (scored.length >= MIN_SCORED) for (const t of new Set(scored.map((s) => s.template))) value[t] = valueOf(scored.filter((s) => s.template === t));
  return { value, broken };
}

/** Share of picks that go to something new or rarely tried. */
export const EXPLORE = 0.3;

/**
 * Which of several wordings to use. Undefined = no numbers for any of them, so the caller's own draw stands.
 * Otherwise the best so far (an untried one counts as average), and EXPLORE of the time one of the least used.
 */
export function chooseWording(options: readonly string[], posts: readonly Scored[], rand: () => number): string | undefined {
  if (posts.length < 2 || options.length < 2) return undefined;
  const list = options.map((o) => ({ o, ...valueOf(posts.filter((p) => p.text.includes(o))), tie: rand() }));
  if (list.every((x) => x.n === 0)) return undefined;
  const least = Math.min(...list.map((x) => x.n));
  const from = rand() < EXPLORE ? list.filter((x) => x.n === least) : list;
  return from.sort((a, b) => b.score - a.score || a.tie - b.tie)[0]!.o;
}

/* --------------------------------------------------------------- who it is about */

/** A player isn't the main one again until this many days have passed. */
export const MAIN_DAYS = 4;
/** Videos about one or two players, and how many of their listed ids those are. The rest are lists: the first one leads. */
const MAINS: Record<string, number> = { "fleece-or-fair": 2, "stat-by-stat": 2, "birthday-picks": 1 };

export function mainIds(template: string, ids: unknown): string[] {
  return Array.isArray(ids) ? ids.slice(0, MAINS[template] ?? 1).map(String) : [];
}

/** Season rank by position inside which most viewers know the name. */
export const KNOWN_RANK: Record<string, number> = { QB: 16, RB: 24, WR: 30, TE: 10 };

export function unknownIds(players: ReadonlyArray<{ id: string; pos: string; posRank?: number | null }>): string[] {
  return players.filter((p) => !(p.posRank != null && p.posRank <= (KNOWN_RANK[p.pos] ?? 0))).map((p) => p.id);
}
