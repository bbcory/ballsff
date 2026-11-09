/**
 * Things shared into chats from anywhere in the app (tested in
 * tests/chat-share.test.ts). A share is a snapshot stored in the message's
 * `attachment` jsonb — { type: "share", kind, ... } — so a play stays the
 * play you sent. Games carry `live` so the chat card keeps updating until
 * the final. `path` opens the exact screen; `leagueId` marks league-private
 * items (non-members see the card but can't open it).
 *
 * Everything read back from the database goes through sanitizeShare, which
 * clamps sizes and drops anything unexpected, so a bad row can't break a chat.
 */

export const SHARE_KINDS = [
  "play",
  "game",
  "boxscore",
  "matchup",
  "team",
  "trade",
  "card",
  "moment",
  "player",
  "games",
  "bracket",
  "standings",
  "power",
  "stub",
  "badge",
  "level",
] as const;
export type ShareKind = (typeof SHARE_KINDS)[number];

export type ShareSide = {
  name: string;
  short?: string | null;
  logo?: string | null;
  color?: string | null;
  score?: string | null;
  sub?: string | null;
  win?: boolean;
};
export type ShareRow = { label: string; value: string; sub?: string | null; image?: string | null; highlight?: boolean };
export type ShareStat = { label: string; value: string };
export type ShareColumn = { title: string; rows: ShareRow[] };
export type ShareArtKind = "player" | "set" | "moment";
export type ShareArt = { kind: ShareArtKind; spec: Record<string, unknown> };

export type ShareAttachment = {
  type: "share";
  v: 1;
  kind: ShareKind;
  /** In-app link, always starts with "/". */
  path: string;
  title: string;
  kicker?: string | null;
  subtitle?: string | null;
  /** Headshot or logo (https or a site path). */
  image?: string | null;
  /** "#RRGGBB" team or theme color. */
  accent?: string | null;
  /** Exactly two sides (game, matchup) or none. */
  sides?: ShareSide[];
  rows?: ShareRow[];
  /** Trade: one column per team. */
  columns?: ShareColumn[];
  stats?: ShareStat[];
  /** Short tag: "Final", "Live", "Black 1/1", "Pending". */
  badge?: string | null;
  /** League-private items: only members can open the screen. */
  leagueId?: string | null;
  /** Live game: the chat card refreshes the score from sport_games until final. */
  live?: { sport: string; gameId: string; competition?: string | null } | null;
  /** Real card art (Cards): the renderer's own spec. */
  art?: ShareArt | null;
  /** When it happened / was captured. */
  at: string;
};

/** Everything a caller provides; sanitizeShare fills type/v/at. */
export type ShareInput = Omit<ShareAttachment, "type" | "v" | "at"> & { at?: string };

const LIMITS = { title: 120, short: 60, text: 160, rows: 10, stats: 6, columns: 4, spec: 6000 };
const HEX = /^#[0-9a-fA-F]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(v: unknown, max: number): string | null {
  if (typeof v === "number" && Number.isFinite(v)) v = String(v);
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  if (!t) return null;
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** In-app paths only: "/live/123?sport=nba". No protocol, no "//host". */
export function safePath(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const p = v.trim();
  if (!p.startsWith("/") || p.startsWith("//") || p.includes("\\") || p.length > 300) return null;
  if (/[\s<>"']/.test(p)) return null;
  return p;
}

/** https images or site paths only. */
export function safeImage(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (s.length > 500) return null;
  if (s.startsWith("https://")) return s;
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  return null;
}

function color(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().startsWith("#") ? v.trim() : `#${v.trim()}`;
  return HEX.test(c) ? c.toLowerCase() : null;
}

function row(v: unknown): ShareRow | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const label = str(r["label"], LIMITS.short);
  const value = str(r["value"], LIMITS.short) ?? "";
  if (!label) return null;
  const out: ShareRow = { label, value };
  const sub = str(r["sub"], LIMITS.short);
  if (sub) out.sub = sub;
  const image = safeImage(r["image"]);
  if (image) out.image = image;
  if (r["highlight"] === true) out.highlight = true;
  return out;
}

function rows(v: unknown, max = LIMITS.rows): ShareRow[] {
  if (!Array.isArray(v)) return [];
  return v.map(row).filter((x): x is ShareRow => x !== null).slice(0, max);
}

function side(v: unknown): ShareSide | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  const name = str(s["name"], LIMITS.short);
  if (!name) return null;
  const out: ShareSide = { name };
  const short = str(s["short"], 8);
  if (short) out.short = short;
  const logo = safeImage(s["logo"]);
  if (logo) out.logo = logo;
  const c = color(s["color"]);
  if (c) out.color = c;
  const score = str(s["score"], 12);
  if (score) out.score = score;
  const sub = str(s["sub"], LIMITS.short);
  if (sub) out.sub = sub;
  if (s["win"] === true) out.win = true;
  return out;
}

function plainSpec(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  try {
    const json = JSON.stringify(v);
    if (json.length > LIMITS.spec) return null;
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Minimal checks so the card renderers get the fields they draw with. */
export function artLooksValid(art: ShareArt): boolean {
  const s = art.spec;
  const named = typeof s["name"] === "string" && typeof s["sport"] === "string";
  if (!named) return false;
  if (art.kind === "player") return typeof s["tier"] === "string" && typeof s["mint"] === "number";
  if (art.kind === "set") return typeof s["finish"] === "string" && typeof s["design"] === "string" && typeof s["statLine"] === "object";
  return typeof s["rarity"] === "string" && typeof s["statLine"] === "object";
}

/** Clean any share (from a caller or from the database). Null when unusable. */
export function sanitizeShare(input: unknown, now = new Date()): ShareAttachment | null {
  if (!input || typeof input !== "object") return null;
  const x = input as Record<string, unknown>;
  const kind = x["kind"] as ShareKind;
  if (!SHARE_KINDS.includes(kind)) return null;
  const path = safePath(x["path"]);
  const title = str(x["title"], LIMITS.title);
  if (!path || !title) return null;

  const out: ShareAttachment = { type: "share", v: 1, kind, path, title, at: "" };
  const at = typeof x["at"] === "string" && Number.isFinite(Date.parse(x["at"])) ? x["at"] : now.toISOString();
  out.at = at;
  const kicker = str(x["kicker"], LIMITS.short);
  if (kicker) out.kicker = kicker;
  const subtitle = str(x["subtitle"], LIMITS.text);
  if (subtitle) out.subtitle = subtitle;
  const image = safeImage(x["image"]);
  if (image) out.image = image;
  const accent = color(x["accent"]);
  if (accent) out.accent = accent;
  const badge = str(x["badge"], 24);
  if (badge) out.badge = badge;

  if (Array.isArray(x["sides"])) {
    const sides = x["sides"].map(side).filter((s): s is ShareSide => s !== null);
    if (sides.length === 2) out.sides = sides;
  }
  const r = rows(x["rows"]);
  if (r["length"]) out.rows = r;
  if (Array.isArray(x["columns"])) {
    const cols = x["columns"]
      .map((c) => {
        if (!c || typeof c !== "object") return null;
        const t = str((c as Record<string, unknown>)["title"], LIMITS.short);
        if (!t) return null;
        return { title: t, rows: rows((c as Record<string, unknown>)["rows"], 8) };
      })
      .filter((c): c is ShareColumn => c !== null)
      .slice(0, LIMITS.columns);
    if (cols.length >= 2) out.columns = cols;
  }
  if (Array.isArray(x["stats"])) {
    const stats = x["stats"]
      .map((s) => {
        if (!s || typeof s !== "object") return null;
        const label = str((s as Record<string, unknown>)["label"], 24);
        const value = str((s as Record<string, unknown>)["value"], 24);
        return label && value ? { label, value } : null;
      })
      .filter((s): s is ShareStat => s !== null)
      .slice(0, LIMITS.stats);
    if (stats.length) out.stats = stats;
  }
  if (typeof x["leagueId"] === "string" && UUID.test(x["leagueId"])) out.leagueId = x["leagueId"].toLowerCase();
  if (x["live"] && typeof x["live"] === "object") {
    const l = x["live"] as Record<string, unknown>;
    const sport = str(l["sport"], 24);
    const gameId = str(l["gameId"], 64);
    if (sport && gameId && /^[\w-]+$/.test(sport) && /^[\w:.-]+$/.test(gameId)) {
      out.live = { sport, gameId };
      const competition = str(l["competition"], 40);
      if (competition && /^[\w.-]+$/.test(competition)) out.live.competition = competition;
    }
  }
  if (x["art"] && typeof x["art"] === "object") {
    const a = x["art"] as Record<string, unknown>;
    const artKind = a["kind"] as ShareArtKind;
    const spec = plainSpec(a["spec"]);
    if ((artKind === "player" || artKind === "set" || artKind === "moment") && spec) {
      const art = { kind: artKind, spec };
      if (artLooksValid(art)) out.art = art;
    }
  }
  return out;
}

const LABEL: Record<ShareKind, string> = {
  play: "a play",
  game: "a game",
  boxscore: "a box score",
  matchup: "a matchup",
  team: "a team",
  trade: "a trade",
  card: "a card",
  moment: "a Moment",
  player: "a player",
  games: "a Games result",
  bracket: "a bracket",
  standings: "standings",
  power: "power rankings",
  stub: "a Stub",
  badge: "a badge",
  level: "a level-up",
};

export const KIND_TAG: Record<ShareKind, string> = {
  play: "Play",
  game: "Game",
  boxscore: "Box score",
  matchup: "Matchup",
  team: "Team",
  trade: "Trade",
  card: "Card",
  moment: "Moment",
  player: "Player",
  games: "Games",
  bracket: "Bracket",
  standings: "Standings",
  power: "Power rankings",
  stub: "Stub",
  badge: "Badge",
  level: "BB Level",
};

export function shareLabel(kind: ShareKind): string {
  return LABEL[kind];
}

/** One line for chat lists and push alerts: "Shared a play: Curry 36-ft three". */
export function sharePreview(att: Pick<ShareAttachment, "kind" | "title">): string {
  return `Shared ${LABEL[att.kind]}: ${att.title}`;
}

/** Text for sharing outside the app (Messages, X): title, subtitle and the link. */
export function shareOutsideText(att: Pick<ShareAttachment, "title" | "subtitle" | "path">, origin: string): string {
  return [att.title, att.subtitle, `${origin.replace(/\/$/, "")}${att.path}`].filter(Boolean).join("\n");
}

/** Whether you can open a shared item: league-private items need membership. */
export function canOpenShare(att: Pick<ShareAttachment, "leagueId">, myLeagueIds: Iterable<string>): boolean {
  if (!att.leagueId) return true;
  for (const id of myLeagueIds) if (id.toLowerCase() === att.leagueId) return true;
  return false;
}

/** Live game cards stop refreshing at the final. */
export function isLiveStatus(status: string | null | undefined): boolean {
  return status === "in" || status === "live";
}
