/**
 * Talk-over board (pure, tested): the background a creator stands in front of
 * on TikTok (green screen) and talks through. One board per post, any content
 * type: an overview page with every player/item, plus one page per player
 * with everything that card knows about him for this topic.
 *
 * Everything comes from what the post already shows (cardContext sections, the
 * editorial calls and whys, trade values, app-post rows) — nothing new is
 * fetched or invented, no person's name, no betting lines.
 */

export interface TalkFact { label: string; value: string }

export interface TalkRow {
  name: string;
  /** "RB · DEN · vs KC" */
  meta: string;
  /** START / SIT / ADD / BUY … */
  call?: string | undefined;
  /** The one big number and what it is. */
  value?: string | undefined;
  unit?: string | undefined;
  /** One sentence under the big number on the player's own page. */
  note?: string | undefined;
  /** Label + value pairs to reference while talking. */
  facts: TalkFact[];
  /** The why / the creator's take. */
  why?: string | undefined;
  /** Headshot sources to try in order (same ones the post uses). */
  photo?: string[] | undefined;
  /** Week-by-week bars for his own page (touches or points). */
  trend?: TalkTrend | undefined;
}

export interface TalkTrend { label: string; points: { x: string; v: number }[] }

export interface TalkBoard {
  kicker: string;
  title: string;
  /** A one-line verdict under the title (trade posts). */
  verdict?: string | undefined;
  rows: TalkRow[];
}

export interface TalkPage {
  key: string;
  /** Tab label in the builder. */
  label: string;
  kicker: string;
  title: string;
  verdict?: string | undefined;
  rows: TalkRow[];
  /** One player/item with the full fact sheet. */
  solo: boolean;
}

/** Structural copy of the card sections in graphic-model (kept loose so this file has no dependencies). */
export type TalkSection =
  | { kind: "compare"; title: string; rows: { label: string; value: number }[] }
  | { kind: "facts"; title: string; facts: { label: string; value: string }[] }
  | { kind: "games"; title: string; games: { w: number; line: string; ppr: number }[] }
  | { kind: "schedule"; title: string; games: { w: number; opp: string; grade?: string | undefined; detail?: string | undefined }[] }
  | { kind: "bullets"; title: string; items: string[] }
  | { kind: "chart"; title: string; points: { w: number; actual: number; proj: number | null }[] }
  | { kind: "usage"; title: string; points: { w: number; touches: number; snap: number | null }[] }
  | { kind: "split"; title: string; parts: { label: string; value: number }[] };

const r1 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Flatten a card's sections into label/value facts, most useful first:
 * stated facts and comparisons, then recent games, usage, schedule and the
 * reasons. Labels never repeat; nothing is derived beyond formatting.
 */
export function cardFacts(sections: TalkSection[], max = 8, opts: { series?: boolean } = {}): TalkFact[] {
  const series = opts.series !== false;
  const out: TalkFact[] = [];
  const seen = new Set<string>();
  const add = (label: string, value: string) => {
    const l = clean(label), v = clean(value);
    const key = l.toLowerCase() || v.toLowerCase();
    if (!v || v === "—" || seen.has(key)) return;
    seen.add(key);
    out.push({ label: l, value: v });
  };
  const order: TalkSection["kind"][] = ["facts", "compare", "games", "usage", "chart", "schedule", "split", "bullets"];
  for (const kind of order) {
    for (const s of sections) {
      if (s.kind !== kind) continue;
      if (s.kind === "facts") for (const f of s.facts) add(f.label, f.value);
      else if (s.kind === "compare") for (const r of s.rows) add(r.label, r1(r.value));
      else if (s.kind === "games") for (const g of s.games.slice(-3)) add(`Week ${g.w}`, `${g.line} · ${g.ppr.toFixed(1)} pts`);
      else if (s.kind === "usage" && series) {
        const pts = s.points.slice(-4);
        if (pts.length) add(`Touches, weeks ${pts[0]!.w}–${pts[pts.length - 1]!.w}`, pts.map((p) => r1(p.touches)).join(" · "));
        const snaps = pts.filter((p) => typeof p.snap === "number");
        if (snaps.length >= 2) add("Snap share", snaps.map((p) => `${Math.round(p.snap!)}%`).join(" · "));
      } else if (s.kind === "chart" && series) {
        const pts = s.points.slice(-4);
        if (pts.length) add(`Points, weeks ${pts[0]!.w}–${pts[pts.length - 1]!.w}`, pts.map((p) => p.actual.toFixed(1)).join(" · "));
      } else if (s.kind === "schedule") for (const g of s.games.slice(0, 4)) add(`Week ${g.w} · ${g.opp}`, g.grade ?? g.detail ?? "");
      else if (s.kind === "split") for (const p of s.parts) add(p.label, r1(p.value));
      else if (s.kind === "bullets") for (const item of s.items) add("", item);
    }
  }
  return out.slice(0, max);
}

/** The week-by-week story worth drawing: workload when the card tracks it, otherwise points. Needs 3+ weeks. */
export function cardTrend(sections: TalkSection[]): TalkTrend | null {
  for (const s of sections) {
    if (s.kind === "usage" && s.points.length >= 3) return { label: "Touches by week", points: s.points.slice(-6).map((p) => ({ x: `W${p.w}`, v: p.touches })) };
  }
  for (const s of sections) {
    if (s.kind === "chart" && s.points.length >= 3) return { label: "Points by week", points: s.points.slice(-6).map((p) => ({ x: `W${p.w}`, v: p.actual })) };
    if (s.kind === "games" && s.games.length >= 3) return { label: "Points by week", points: s.games.slice(-6).map((g) => ({ x: `W${g.w}`, v: g.ppr })) };
  }
  return null;
}

/** Pages to paint: the overview, then one fact sheet per row that has enough to talk about. */
export function talkPages(board: TalkBoard): TalkPage[] {
  const head = { kicker: board.kicker, title: board.title, ...(board.verdict ? { verdict: board.verdict } : {}) };
  if (board.rows.length === 0) return [];
  const deep = (r: TalkRow) => r.facts.length >= 2 || Boolean(r.trend) || Boolean(r.note && r.why);
  if (board.rows.length === 1 && deep(board.rows[0]!)) return [{ key: "solo-0", label: board.rows[0]!.name, ...head, rows: board.rows, solo: true }];
  const pages: TalkPage[] = [{ key: "all", label: "Everyone", ...head, rows: board.rows.slice(0, 6), solo: false }];
  board.rows.forEach((r, i) => {
    if (deep(r)) pages.push({ key: `solo-${i}`, label: r.name.split(" ").slice(-1)[0] ?? r.name, kicker: board.title, title: r.name, rows: [r], solo: true });
  });
  return pages;
}

/** Trade post: each player with his projections, and the calculator's verdict under the title. */
export function tradeBoard(input: {
  headline: string; kicker: string; verdict: string; shareA: number;
  a: { name: string; pos: string; team: string; week: number; perWeek: number; ppg: number; photo?: string[] | undefined }[];
  b: { name: string; pos: string; team: string; week: number; perWeek: number; ppg: number; photo?: string[] | undefined }[];
  take?: string | undefined;
}): TalkBoard {
  const row = (side: "A" | "B") => (p: (typeof input.a)[number]): TalkRow => ({
    name: p.name,
    meta: `${p.pos} · ${p.team}`,
    call: `TEAM ${side} SENDS`,
    value: p.perWeek.toFixed(1),
    unit: "PTS / WEEK",
    facts: [
      { label: "This week", value: `${p.week.toFixed(1)} projected` },
      { label: "Rest of season", value: `${p.perWeek.toFixed(1)} a week` },
      { label: "Season average", value: `${p.ppg.toFixed(1)} a game` },
    ],
    ...(input.take ? { why: input.take } : {}),
    ...(p.photo?.length ? { photo: p.photo } : {}),
  });
  return {
    kicker: input.kicker,
    title: input.headline,
    verdict: `${input.verdict} · Team A gets ${input.shareA}% of the value, Team B ${100 - input.shareA}%`,
    rows: [...input.a.map(row("A")), ...input.b.map(row("B"))],
  };
}

/** App posts: ranked lists, scoreboards, big moments and feature spotlights. */
export function appBoard(post: {
  type: "list" | "scores" | "feature" | "moment"; headline: string; kicker: string; caption: string;
  rows: { title: string; sub: string; value: string; unit: string; tag: string }[];
  games: { sport: string; away: string; home: string; as: number | null; hs: number | null; status: string; note: string }[];
  bullets: string[];
  hero: { name: string; team: string; heat: string; stat: string; unit: string; chips: string[]; score: number | null; result: string } | null;
}): TalkBoard {
  const head = { kicker: post.kicker, title: post.headline };
  if (post.type === "list") {
    return { ...head, rows: post.rows.map((r) => ({ name: r.title, meta: r.sub, ...(r.tag ? { call: r.tag } : {}), value: r.value, unit: r.unit, facts: [] })) };
  }
  if (post.type === "scores") {
    return {
      ...head,
      rows: post.games.map((g) => {
        const final = g.as !== null && g.hs !== null;
        return {
          name: final ? `${g.away} ${g.as} · ${g.home} ${g.hs}` : `${g.away} at ${g.home}`,
          meta: [g.sport.toUpperCase(), g.note].filter(Boolean).join(" · "),
          call: g.status,
          facts: [],
        };
      }),
    };
  }
  if (post.type === "moment" && post.hero) {
    const h = post.hero;
    return {
      ...head,
      rows: [{
        name: h.name, meta: h.team, call: h.heat, value: h.stat, unit: h.unit, note: h.result,
        facts: [...h.chips.map((c) => ({ label: "", value: c })), ...(h.score !== null ? [{ label: "BB Score", value: String(h.score) }] : [])],
        ...(post.caption ? { why: post.caption } : {}),
      }],
    };
  }
  return { ...head, rows: post.bullets.filter(Boolean).map((b, i) => ({ name: b, meta: "", call: String(i + 1).padStart(2, "0"), facts: [] })) };
}
