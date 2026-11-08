/**
 * Automatic Discord posts (pure, tested): when each channel's post is due,
 * the key that makes each post happen exactly once, and the message bodies.
 * Posts go out on their own (no approval queue): Sunday Sweat live alerts and
 * recap, Start/Sit on Thursday, waivers on Tuesday, rankings on Wednesday,
 * big pack pulls (people with Hide my pulls on are never posted) and new
 * What's New items. Plain, direct copy. No betting language, no pings.
 */
import type { DiscordChannelKey } from "./discord-post";

export const APP_URL = "https://bbsports.app";

/** Discord embed (the subset we use). Colors are fixed brand values, never theme tokens. */
export interface DiscordEmbed {
  title?: string;
  description?: string;
  url?: string;
  color?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  footer?: { text: string };
}
export interface DiscordPayload { content?: string; embeds?: DiscordEmbed[] }

export interface PlannedPost { key: string; channel: DiscordChannelKey; payload: DiscordPayload }

export const BRAND_BLUE = 0x3b82f6;
export const BRAND_GOLD = 0xf5b301;
export const BRAND_RED = 0xef4444;

/* ------------------------------------------------------------- schedule */

export interface EasternClock { weekday: number; hour: number }

/** Which weekly posts are due at this Eastern weekday/hour (they stay due until posted). */
export function weeklyDue(clock: EasternClock): { waivers: boolean; rankings: boolean; startSit: boolean } {
  const { weekday, hour } = clock;
  return {
    // Tuesday from 9 AM through Wednesday (after Monday night and the overnight rollover).
    waivers: (weekday === 2 && hour >= 9) || weekday === 3,
    // Wednesday from noon through Thursday morning.
    rankings: (weekday === 3 && hour >= 12) || (weekday === 4 && hour < 12),
    // Thursday from noon until Sunday's early games.
    startSit: (weekday === 4 && hour >= 12) || weekday === 5 || weekday === 6 || (weekday === 0 && hour < 13),
  };
}

/* ----------------------------------------------------------- Lab boards */

export interface BoardPlayer {
  id: string;
  name: string;
  pos: string;
  team: string;
  injury: string;
  week: number;
  ppg: number;
  ros: number;
  opp: string | null;
}

const FANTASY_POS = ["QB", "RB", "WR", "TE"] as const;
const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const pct = (n: number | null | undefined) => (n == null ? "" : `${Math.round(n)}% rostered`);

/** Weekly rankings: top 12 at each position by this week's PPR projection. */
export function rankingsPost(players: BoardPlayer[], week: number, season: number): PlannedPost | null {
  const fields = FANTASY_POS.map((pos) => {
    const list = players.filter((p) => p.pos === pos && p.week > 0).sort((a, b) => b.week - a.week).slice(0, 12);
    return { name: pos, value: list.map((p, i) => `${i + 1}. ${p.name} (${p.team}) ${r1(p.week)}`).join("\n") || "—", inline: true };
  });
  if (fields.every((f) => f.value === "—")) return null;
  return {
    key: `rankings:${season}:${week}`,
    channel: "rankings_talk",
    payload: {
      embeds: [{
        title: `Week ${week} rankings (PPR)`,
        description: "Top 12 at each position by this week's projection. Your league's scoring is in the app.",
        url: `${APP_URL}/lab`,
        color: BRAND_BLUE,
        fields,
        footer: { text: "BB Sports · The Lab" },
      }],
    },
  };
}

export interface WaiverPick { player: BoardPlayer; rostered: number | null; note: string }

/** Tuesday waivers: the best adds rostered under 50% in outside leagues. */
export function waiversPost(picks: WaiverPick[], week: number, season: number): PlannedPost | null {
  if (!picks.length) return null;
  const fields = FANTASY_POS.map((pos) => {
    const list = picks.filter((p) => p.player.pos === pos).slice(0, 4);
    return list.length ? { name: pos, value: list.map((p) => `**${p.player.name}** (${p.player.team}) · ${[pct(p.rostered), p.note].filter(Boolean).join(" · ")}`).join("\n") } : null;
  }).filter(Boolean) as NonNullable<DiscordEmbed["fields"]>;
  if (!fields.length) return null;
  return {
    key: `waivers:${season}:${week}`,
    channel: "waivers",
    payload: {
      embeds: [{
        title: `Week ${week} waiver targets`,
        description: "Rostered in under half of outside leagues, ranked by rest-of-season value and recent usage.",
        url: `${APP_URL}/lab`,
        color: BRAND_BLUE,
        fields,
        footer: { text: "BB Sports · The Lab" },
      }],
    },
  };
}

export interface StartSitPick { player: BoardPlayer; reason: string; rostered: number | null }

export function startSitPost(starts: StartSitPick[], sits: StartSitPick[], week: number, season: number): PlannedPost | null {
  if (!starts.length && !sits.length) return null;
  const line = (p: StartSitPick) => `**${p.player.name}** (${p.player.pos}, ${p.player.team}${p.player.opp ? ` vs ${p.player.opp}` : ""}) · ${r1(p.player.week)} proj\n${p.reason}`;
  const fields: NonNullable<DiscordEmbed["fields"]> = [];
  if (starts.length) fields.push({ name: "Start", value: starts.map(line).join("\n\n").slice(0, 1024) });
  if (sits.length) fields.push({ name: "Sit", value: sits.map(line).join("\n\n").slice(0, 1024) });
  return {
    key: `startsit:${season}:${week}`,
    channel: "start_sit",
    payload: {
      embeds: [{
        title: `Week ${week} start / sit`,
        description: "Starts: players outside the obvious tier with a strong matchup. Sits: widely started players facing a tough one.",
        url: `${APP_URL}/lab`,
        color: BRAND_GOLD,
        fields,
        footer: { text: "BB Sports · Start/Sit in the Lab uses your league's scoring" },
      }],
    },
  };
}

/** Pick starts and sits from the board. Players are matched by id only. */
export function pickStartSit(
  players: BoardPlayer[],
  rostered: Record<string, number>,
  matchupRank: (p: BoardPlayer) => number | null,
  reasonFor: (p: BoardPlayer, rank: number | null) => string,
): { starts: StartSitPick[]; sits: StartSitPick[] } {
  const healthy = players.filter((p) => p.week > 0 && FANTASY_POS.includes(p.pos as (typeof FANTASY_POS)[number]) && !/out|doubtful|ir/i.test(p.injury));
  const starts: StartSitPick[] = [];
  const sits: StartSitPick[] = [];
  for (const pos of FANTASY_POS) {
    const atPos = healthy.filter((p) => p.pos === pos).sort((a, b) => b.week - a.week);
    const tier = pos === "QB" || pos === "TE" ? 12 : 24;
    // Start: ranked just outside the starting tier this week, soft matchup, beating his own average.
    const fringe = atPos.slice(Math.floor(tier * 0.6), tier + 8)
      .filter((p) => (matchupRank(p) ?? 99) <= 8 && p.week >= p.ppg)
      .slice(0, pos === "QB" || pos === "TE" ? 1 : 2);
    for (const p of fringe) starts.push({ player: p, reason: reasonFor(p, matchupRank(p)), rostered: rostered[p.id] ?? null });
    // Sit: widely rostered, tough matchup, projected under his average.
    const fade = atPos
      .filter((p) => (rostered[p.id] ?? 0) >= 80 && (matchupRank(p) ?? 0) >= 25 && p.week < p.ppg * 0.9)
      .slice(0, 1);
    for (const p of fade) sits.push({ player: p, reason: reasonFor(p, matchupRank(p)), rostered: rostered[p.id] ?? null });
  }
  return { starts: starts.slice(0, 6), sits: sits.slice(0, 4) };
}

/* -------------------------------------------------------- Sunday Sweat */

export interface SweatGame {
  externalId: string;
  gameDate: string;
  status: "pre" | "in" | "post";
  period: number;
  clock: string;
  statusDetail: string;
  home: { code: string; name: string; score: number };
  away: { code: string; name: string; score: number };
  leaders?: Array<{ team: string; label: string; player: string; stat: string }>;
}

function clockSeconds(clock: string) {
  const m = /^(\d+):(\d{2})/.exec(clock.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number.NaN;
}

const scoreLine = (g: SweatGame) => `${g.away.code} ${g.away.score}, ${g.home.code} ${g.home.score}`;
const gameUrl = (g: SweatGame) => `${APP_URL}/live/${g.externalId}?sport=nfl`;

/**
 * NFL live alerts for #sunday-sweat: one-score games under two minutes in the
 * 4th, overtime, and every final (close finals get called out).
 */
export function sweatAlerts(games: SweatGame[]): PlannedPost[] {
  const out: PlannedPost[] = [];
  for (const g of games) {
    const margin = Math.abs(g.home.score - g.away.score);
    if (g.status === "in" && g.period === 4 && margin <= 8 && clockSeconds(g.clock) <= 120) {
      out.push({
        key: `sweat:late:${g.externalId}`,
        channel: "sunday_sweat",
        payload: { embeds: [{ title: `Under two minutes: ${scoreLine(g)}`, description: `${g.clock} left in the 4th. One-score game.`, url: gameUrl(g), color: BRAND_RED }] },
      });
    }
    if (g.status === "in" && g.period >= 5) {
      out.push({
        key: `sweat:ot:${g.externalId}`,
        channel: "sunday_sweat",
        payload: { embeds: [{ title: `Overtime: ${scoreLine(g)}`, url: gameUrl(g), color: BRAND_RED }] },
      });
    }
    if (g.status === "post") {
      const winner = g.home.score > g.away.score ? g.home : g.away.score > g.home.score ? g.away : null;
      const loser = winner === g.home ? g.away : g.home;
      const leaders = (g.leaders ?? []).slice(0, 4).map((l) => `${l.player} (${l.team}): ${l.stat}`).join("\n");
      out.push({
        key: `sweat:final:${g.externalId}`,
        channel: "sunday_sweat",
        payload: {
          embeds: [{
            title: winner ? `Final: ${winner.name} ${Math.max(g.home.score, g.away.score)}, ${loser.name} ${Math.min(g.home.score, g.away.score)}` : `Final: ${scoreLine(g)} (tie)`,
            ...(margin <= 3 ? { description: `Decided by ${margin === 0 ? "nothing" : margin}.${/OT/i.test(g.statusDetail) ? " In overtime." : ""}` } : /OT/i.test(g.statusDetail) ? { description: "In overtime." } : {}),
            url: gameUrl(g),
            color: margin <= 3 ? BRAND_GOLD : BRAND_BLUE,
            ...(leaders ? { fields: [{ name: "Leaders", value: leaders }] } : {}),
          }],
        },
      });
    }
  }
  return out;
}

/** Sunday's wrap once every Sunday game is final: every score, closest game and biggest win. */
export function sundayRecap(date: string, games: SweatGame[]): PlannedPost | null {
  const sunday = games.filter((g) => g.gameDate === date);
  if (!sunday.length || sunday.some((g) => g.status !== "post")) return null;
  const byMargin = [...sunday].sort((a, b) => Math.abs(a.home.score - a.away.score) - Math.abs(b.home.score - b.away.score));
  const closest = byMargin[0]!;
  const biggest = byMargin[byMargin.length - 1]!;
  const lines = sunday.map((g) => {
    const homeWon = g.home.score >= g.away.score;
    return homeWon ? `**${g.home.code} ${g.home.score}**, ${g.away.code} ${g.away.score}` : `**${g.away.code} ${g.away.score}**, ${g.home.code} ${g.home.score}`;
  });
  return {
    key: `sweat:recap:${date}`,
    channel: "sunday_sweat",
    payload: {
      embeds: [{
        title: "Sunday's finals",
        description: lines.join("\n").slice(0, 4000),
        url: `${APP_URL}/live?sport=nfl`,
        color: BRAND_BLUE,
        fields: [
          { name: "Closest", value: scoreLine(closest), inline: true },
          { name: "Biggest win", value: `${scoreLine(biggest)} (by ${Math.abs(biggest.home.score - biggest.away.score)})`, inline: true },
        ],
      }],
    },
  };
}

/* -------------------------------------------------------- Show your squad */

export interface BigPull {
  id: string;
  username: string;
  finishLabel: string;
  name: string;
  team: string;
  finalScore: string;
  serial: number | null;
  printRun: number | null;
  setName: string;
}

export function pullPost(p: BigPull): PlannedPost {
  const serial = p.serial && p.printRun ? ` · ${p.serial}/${p.printRun}` : p.printRun === 1 ? " · 1/1" : "";
  return {
    key: `pull:${p.id}`,
    channel: "show_your_squad",
    payload: {
      embeds: [{
        title: `${p.finishLabel} pull: ${p.name}${serial}`,
        description: [`Pulled by ${p.username ? `**${p.username}**` : "a BB Sports collector"}`, [p.team, p.finalScore, p.setName].filter(Boolean).join(" · ")].join("\n"),
        url: `${APP_URL}/cards?view=rankings`,
        color: BRAND_GOLD,
      }],
    },
  };
}

/* ---------------------------------------------------------- Announcements */

/** Stable short key for a What's New line (text before " | "). */
export function highlightKey(line: string): string {
  const text = line.split(" | ")[0]!.trim();
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `announce:${h.toString(36)}`;
}

export function announcementPost(line: string): PlannedPost {
  const [text, path] = line.split(" | ");
  const body = (text ?? "").trim();
  const first = body.split(/(?<=[.:])\s/)[0] ?? body;
  const title = first.length <= 120 ? first.replace(/[.:]$/, "") : "New in BB Sports";
  return {
    key: highlightKey(line),
    channel: "announcements",
    payload: {
      embeds: [{
        title: `New: ${title}`,
        description: body.slice(0, 4000),
        url: `${APP_URL}${path?.trim() || "/"}`,
        color: BRAND_BLUE,
        footer: { text: "BB Sports · What's new" },
      }],
    },
  };
}
