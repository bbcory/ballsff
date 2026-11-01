/**
 * Pure trade-block matching: which listed players fit my roster, and which
 * sellers want what I have spare. No I/O — safe in components and tests.
 */
import { NFL_STARTER_NEEDS, rosterPicture, type StarterNeeds } from "./trade-multi";
import type { HubPlayer, HubWant } from "./trade-block-types";

export const DAILY_STARTER_NEEDS: Record<string, StarterNeeds> = {
  nba: { PG: 1, SG: 1, SF: 1, PF: 1, C: 1 },
  nhl: { C: 2, LW: 2, RW: 2, D: 4, G: 1 },
  mlb: { C: 1, "1B": 1, "2B": 1, "3B": 1, SS: 1, OF: 3, SP: 5, RP: 2 },
};

export function starterNeedsFor(sport: string): StarterNeeds {
  return DAILY_STARTER_NEEDS[sport] ?? NFL_STARTER_NEEDS;
}

/** A listing is "new" for two days after it goes up. */
export const FRESH_MS = 48 * 60 * 60 * 1000;

export function isFreshListing(listedAt: string | null | undefined, now = Date.now()): boolean {
  if (!listedAt) return false;
  const t = Date.parse(listedAt);
  return Number.isFinite(t) && now - t >= 0 && now - t < FRESH_MS;
}

export function listedAgo(listedAt: string | null | undefined, now = Date.now()): string {
  if (!listedAt) return "";
  const mins = Math.max(0, Math.round((now - Date.parse(listedAt)) / 60000));
  if (!Number.isFinite(mins)) return "";
  if (mins < 60) return mins <= 1 ? "just now" : `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export interface BlockFit {
  player: HubPlayer;
  score: number;
  reasons: string[];
}

/**
 * Rank the listed players on other teams by how well they suit me:
 * fills a thin spot of mine (+3), the seller asks for a position I'm deep at
 * (+2 per match, from the listing's own ask first, then the team's wants),
 * plus a small bump for higher value. Players that fit nothing are dropped.
 */
export function blockFits(opts: {
  players: HubPlayer[];
  wants: HubWant[];
  teamIds: string[];
  myTeamId: string;
  sport: string;
  limit?: number;
}): BlockFit[] {
  const needs = starterNeedsFor(opts.sport);
  const finder = opts.players.map((p) => ({
    playerId: p.playerId,
    teamId: p.teamId,
    name: p.name,
    position: p.position.split("/")[0] ?? p.position,
    value: p.value,
  }));
  const picture = rosterPicture(finder, opts.teamIds, needs).get(opts.myTeamId);
  if (!picture) return [];
  const thin = new Set([...picture.values()].filter((p) => p.need).map((p) => p.position));
  const deep = new Set([...picture.values()].filter((p) => p.surplus).map((p) => p.position));
  const maxValue = Math.max(1, ...opts.players.map((p) => p.value));

  const out: BlockFit[] = [];
  for (const p of opts.players) {
    if (p.teamId === opts.myTeamId) continue;
    if (p.status !== "shopping" && p.status !== "listening") continue;
    const reasons: string[] = [];
    let score = 0;
    const positions = p.position.split("/");
    const fills = positions.find((pos) => thin.has(pos));
    if (fills) {
      score += 3;
      reasons.push(`Fills your thin ${fills} spot`);
    }
    const asks = p.asking?.length ? p.asking : opts.wants.find((w) => w.teamId === p.teamId)?.positions ?? [];
    const matches = asks.filter((pos) => deep.has(pos));
    if (matches.length) {
      score += 2 * matches.length;
      reasons.push(`They want ${matches.join("/")} — you're deep there`);
    }
    if (score === 0) continue;
    if (p.status === "shopping") score += 0.5;
    score += p.value / maxValue;
    out.push({ player: p, score, reasons });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, opts.limit ?? 6);
}
