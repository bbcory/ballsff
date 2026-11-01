/**
 * Pure rules for 2–4 team trades and the Trade Finder.
 * No I/O: the server validates with these, the client previews with them.
 */

export const MAX_TRADE_TEAMS = 4;

export interface MultiItem {
  kind: "player" | "pick";
  id: string;
  from: string;
  to: string;
}

/** Problems with a proposed deal, in plain words. Empty means it is valid. */
export function validateMultiTrade(teamIds: string[], items: MultiItem[]): string[] {
  const errors: string[] = [];
  const teams = new Set(teamIds);
  if (teams.size !== teamIds.length) errors.push("Each team can only be in the deal once.");
  if (teams.size < 2) errors.push("Pick at least two teams.");
  if (teams.size > MAX_TRADE_TEAMS) errors.push(`A trade can include at most ${MAX_TRADE_TEAMS} teams.`);
  if (items.length === 0) errors.push("Add at least one player or pick.");

  const seen = new Set<string>();
  for (const i of items) {
    const key = `${i.kind}:${i.id}`;
    if (seen.has(key)) errors.push("The same asset is in the deal twice.");
    seen.add(key);
    if (!teams.has(i.from) || !teams.has(i.to)) errors.push("Every piece must move between teams in the deal.");
    if (i.from === i.to) errors.push("A team cannot send a piece to itself.");
  }

  if (teams.size >= 3) {
    for (const t of teams) {
      const sends = items.some((i) => i.from === t);
      const gets = items.some((i) => i.to === t);
      if (!sends || !gets) {
        errors.push("In a multi-team deal every team must send and receive something.");
        break;
      }
    }
  }
  return [...new Set(errors)];
}

export interface PartyState {
  teamId: string;
  isProposer: boolean;
  acceptedAt: string | null;
}

/** Teams that still need to say yes. */
export function waitingOn(parties: PartyState[]): string[] {
  return parties.filter((p) => !p.acceptedAt).map((p) => p.teamId);
}

/** Everyone in the deal has accepted. */
export function allAccepted(parties: PartyState[]): boolean {
  return parties.length >= 2 && waitingOn(parties).length === 0;
}

export interface TeamLedger {
  teamId: string;
  sendValue: number;
  getValue: number;
  net: number;
  /** Share of what they gave that came back (1 = even). */
  ratio: number;
  verdict: "win" | "fair" | "loss";
}

/** Per-team value in and out. Fair means within 12% of even. */
export function ledgerByTeam(
  teamIds: string[],
  items: MultiItem[],
  valueOf: (item: MultiItem) => number,
): TeamLedger[] {
  return teamIds.map((teamId) => {
    const sendValue = items.filter((i) => i.from === teamId).reduce((s, i) => s + Math.max(0, valueOf(i)), 0);
    const getValue = items.filter((i) => i.to === teamId).reduce((s, i) => s + Math.max(0, valueOf(i)), 0);
    const net = getValue - sendValue;
    const ratio = sendValue > 0 ? getValue / sendValue : getValue > 0 ? 2 : 1;
    const verdict: TeamLedger["verdict"] = ratio >= 1.12 ? "win" : ratio <= 0.88 ? "loss" : "fair";
    return { teamId, sendValue, getValue, net, ratio, verdict };
  });
}

/* ---------------- Trade Finder ---------------- */

export interface FinderPlayer {
  playerId: string;
  teamId: string;
  name: string;
  position: string;
  value: number;
  untouchable?: boolean;
}

export type StarterNeeds = Record<string, number>;

export const NFL_STARTER_NEEDS: StarterNeeds = { QB: 1, RB: 2, WR: 3, TE: 1 };

export interface PositionPicture {
  position: string;
  /** Sum of a team's starter-worth values at this spot. */
  starterValue: number;
  /** League median starter value at this spot. */
  leagueMedian: number;
  /** Value of usable depth beyond the starters. */
  surplusValue: number;
  need: boolean;
  surplus: boolean;
}

function median(values: number[]) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** For each team and position: are they thin, deep, or fine? */
export function rosterPicture(
  players: FinderPlayer[],
  teamIds: string[],
  needs: StarterNeeds,
): Map<string, Map<string, PositionPicture>> {
  const byTeamPos = new Map<string, FinderPlayer[]>();
  for (const p of players) {
    const key = `${p.teamId}|${p.position}`;
    const list = byTeamPos.get(key) ?? [];
    list.push(p);
    byTeamPos.set(key, list);
  }
  const starterTotals = new Map<string, { starter: number; depth: FinderPlayer[] }>();
  for (const t of teamIds) {
    for (const [pos, count] of Object.entries(needs)) {
      const list = [...(byTeamPos.get(`${t}|${pos}`) ?? [])].sort((a, b) => b.value - a.value);
      const starter = list.slice(0, count).reduce((s, p) => s + p.value, 0);
      starterTotals.set(`${t}|${pos}`, { starter, depth: list.slice(count) });
    }
  }
  const out = new Map<string, Map<string, PositionPicture>>();
  for (const pos of Object.keys(needs)) {
    const med = median(teamIds.map((t) => starterTotals.get(`${t}|${pos}`)?.starter ?? 0));
    // Depth is useful only if it would start for a median team at one slot.
    const slotBar = needs[pos]! > 0 ? med / needs[pos]! : 0;
    for (const t of teamIds) {
      const row = starterTotals.get(`${t}|${pos}`)!;
      const usable = row.depth.filter((p) => p.value >= slotBar * 0.6);
      const surplusValue = usable.reduce((s, p) => s + p.value, 0);
      const pic: PositionPicture = {
        position: pos,
        starterValue: row.starter,
        leagueMedian: med,
        surplusValue,
        need: med > 0 && row.starter < med * 0.85,
        surplus: usable.length > 0,
      };
      if (!out.has(t)) out.set(t, new Map());
      out.get(t)!.set(pos, pic);
    }
  }
  return out;
}

export interface TradeIdea {
  partnerTeamId: string;
  give: string[];
  get: string[];
  label: "Even swap" | "2-for-1 upgrade" | "Consolidate";
  fitScore: number;
  /** My side value / their side value. */
  balance: number;
  reasons: string[];
}

/**
 * Mutually useful deals: I send from where I'm deep to a team that's thin
 * there, and get back from where they're deep and I'm thin. Values stay
 * within ~15% so both managers would actually consider it.
 */
export function findTradeIdeas(opts: {
  players: FinderPlayer[];
  teamIds: string[];
  myTeamId: string;
  needs?: StarterNeeds;
  teamName?: (id: string) => string;
  limit?: number;
}): TradeIdea[] {
  const needs = opts.needs ?? NFL_STARTER_NEEDS;
  const name = opts.teamName ?? ((id: string) => id);
  const picture = rosterPicture(opts.players, opts.teamIds, needs);
  const mine = picture.get(opts.myTeamId);
  if (!mine) return [];

  const tradeable = (teamId: string, pos: string) => {
    const list = opts.players
      .filter((p) => p.teamId === teamId && p.position === pos && !p.untouchable && p.value > 0)
      .sort((a, b) => b.value - a.value);
    // Offer depth first; never the team's only starter at a thin spot.
    return list.slice(needs[pos] ?? 0).concat(list.slice(0, needs[pos] ?? 0).slice(1));
  };

  const ideas: TradeIdea[] = [];
  for (const partner of opts.teamIds) {
    if (partner === opts.myTeamId) continue;
    const theirs = picture.get(partner)!;
    for (const [givePos, myPic] of mine) {
      const theirAtGive = theirs.get(givePos)!;
      if (!myPic.surplus || !theirAtGive.need) continue;
      for (const [getPos, myAtGet] of mine) {
        if (getPos === givePos) continue;
        const theirPic = theirs.get(getPos)!;
        if (!myAtGet.need || !theirPic.surplus) continue;

        const myOffers = tradeable(opts.myTeamId, givePos);
        const theirOffers = tradeable(partner, getPos);
        const reasons = [
          `You're deep at ${givePos}; ${name(partner)} is thin there.`,
          `${name(partner)} has extra ${getPos}; you're below the league's typical ${getPos} group.`,
        ];

        // 1-for-1 closest in value.
        let best: TradeIdea | null = null;
        for (const g of myOffers.slice(0, 3)) {
          for (const r of theirOffers.slice(0, 4)) {
            const balance = g.value / r.value;
            if (balance < 0.85 || balance > 1.15) continue;
            const fit = 100 - Math.abs(1 - balance) * 100;
            if (!best || fit > best.fitScore) {
              best = { partnerTeamId: partner, give: [g.playerId], get: [r.playerId], label: "Even swap", fitScore: fit, balance, reasons };
            }
          }
        }
        if (best) ideas.push(best);

        // 2-for-1: two of my depth pieces for one better player.
        const pairs: [FinderPlayer, FinderPlayer][] = [];
        const pool = opts.players
          .filter((p) => p.teamId === opts.myTeamId && !p.untouchable && p.value > 0 && (p.position === givePos || mine.get(p.position)?.surplus))
          .sort((a, b) => b.value - a.value)
          .slice(0, 6);
        for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push([pool[i]!, pool[j]!]);
        const target = opts.players
          .filter((p) => p.teamId === partner && p.position === getPos && !p.untouchable && p.value > 0)
          .sort((a, b) => b.value - a.value)[0];
        if (target) {
          let bestPair: TradeIdea | null = null;
          for (const [a, b] of pairs) {
            // A package needs extra value; stars cost more than the sum of parts.
            const balance = (a.value + b.value) / (target.value * 1.15);
            if (balance < 0.9 || balance > 1.2) continue;
            const fit = 90 - Math.abs(1 - balance) * 100;
            if (!bestPair || fit > bestPair.fitScore) {
              bestPair = { partnerTeamId: partner, give: [a.playerId, b.playerId], get: [target.playerId], label: "2-for-1 upgrade", fitScore: fit, balance, reasons };
            }
          }
          if (bestPair) ideas.push(bestPair);
        }
      }
    }
  }

  const seen = new Set<string>();
  return ideas
    .sort((a, b) => b.fitScore - a.fitScore)
    .filter((i) => {
      const k = `${i.partnerTeamId}|${[...i.give].sort().join(",")}|${[...i.get].sort().join(",")}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, opts.limit ?? 12);
}
