/**
 * Agent HQ desks that DO work (Dec 15, 2026, Cory: "agents that actively do stuff… a specific task in the
 * app"): each builds a ready-to-use result and leaves it as an agent report (site_settings
 * agent_report:<agent>) with copy buttons (packs) and a link to the screen it is for. Pure and tested in
 * tests/agent-desks.test.ts; the reads live in agent-desks.server.ts.
 *
 * Nothing here sends, posts or trades on its own: the person taps.
 */
import type { AgentReport, HqLink } from "./agent-hq";

type Pack = NonNullable<AgentReport["packs"]>[number];
type Flag = NonNullable<AgentReport["flags"]>[number];

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ------------------------------------------------------------------ Rankings Desk */

export interface RankRow { id: string; name: string; pos: string; team: string | null; rank: number }
export interface RankBoard { key: string; label: string; rows: RankRow[] }
/** What the desk keeps from last week to measure movers against: board → player id → rank. */
export type RankSnapshot = { season: number; week: number; boards: Record<string, Record<string, number>> };

export interface RankMove { name: string; pos: string; from: number; to: number; change: number }

/** Risers and fallers on one board: players ranked inside `depth` both weeks, moved at least `min` spots. */
export function rankMovers(rows: RankRow[], prev: Record<string, number> | undefined, depth = 100, min = 4, n = 5): { up: RankMove[]; down: RankMove[] } {
  if (!prev) return { up: [], down: [] };
  const moves: RankMove[] = [];
  for (const r of rows) {
    const was = prev[r.id];
    if (was === undefined || r.rank > depth || was > depth) continue;
    const change = was - r.rank;
    if (Math.abs(change) >= min) moves.push({ name: r.name, pos: r.pos, from: was, to: r.rank, change });
  }
  return {
    up: moves.filter((m) => m.change > 0).sort((a, b) => b.change - a.change || a.to - b.to).slice(0, n),
    down: moves.filter((m) => m.change < 0).sort((a, b) => a.change - b.change || a.to - b.to).slice(0, n),
  };
}

const arrow = (m: RankMove) => `${m.name} ${m.change > 0 ? "up" : "down"} ${Math.abs(m.change)} to ${m.to}`;

/**
 * Rankings Desk: every board rebuilt for the week (this week, rest of season, dynasty superflex and 1QB),
 * snapshotted, compared with last week, and turned into ready posts.
 */
export function rankingsDesk(boards: RankBoard[], prev: RankSnapshot | null, season: number, week: number, at: string): { report: AgentReport; snapshot: RankSnapshot } {
  const sameWeek = prev && prev.season === season && prev.week === week;
  const base = sameWeek ? null : prev;
  const snapshot: RankSnapshot = { season, week, boards: {} };
  const packs: Pack[] = [];
  let movers = 0;
  for (const b of boards) {
    const top = b.rows.filter((r) => r.rank <= 150);
    snapshot.boards[b.key] = Object.fromEntries(top.map((r) => [r.id, r.rank]));
    if (!top.length) continue;
    const mv = rankMovers(top, base?.boards[b.key]);
    movers += mv.up.length + mv.down.length;
    const lines = [
      `BB Sports ${b.label}, week ${week}`,
      "",
      ...top.slice(0, 12).map((r) => {
        const was = base?.boards[b.key]?.[r.id];
        const d = was === undefined ? "" : was === r.rank ? "" : was > r.rank ? ` (up ${was - r.rank})` : ` (down ${r.rank - was})`;
        return `${r.rank}. ${r.name}, ${r.pos}${r.team ? ` ${r.team}` : ""}${d}`;
      }),
      ...(mv.up.length ? ["", `Rising: ${mv.up.slice(0, 3).map(arrow).join("; ")}`] : []),
      ...(mv.down.length ? [`Falling: ${mv.down.slice(0, 3).map(arrow).join("; ")}`] : []),
      "",
      "Full board: bbsports.app/lab/rankings",
    ];
    packs.push({ key: `board:${b.key}`, title: `${b.label} post`, text: lines.join("\n"), link: { label: "Rankings", to: "/lab/rankings" } });
  }
  const live = boards.filter((b) => b.rows.length);
  return {
    snapshot,
    report: {
      at,
      line: live.length ? `Week ${week}: ${live.map((b) => b.label.toLowerCase()).join(", ")} ready${movers ? `, ${plural(movers, "big mover")}` : ""}` : "No board could be built this week",
      stats: [{ label: "Boards", value: String(live.length) }, { label: "Big movers", value: base ? String(movers) : "From next week" }],
      packs,
      flags: boards.filter((b) => !b.rows.length).map((b) => ({ key: `empty:${b.key}:${week}`, title: `${b.label} came back empty`, body: "That board could not be built this week, so no post was made for it." })),
    },
  };
}

/* ------------------------------------------------------------------ Trade Broker */

export interface BrokerAsset { id: string; name: string; pos: string; age: number | null; value: number; kind: "player" | "pick"; label?: string; round?: number }
export interface BrokerTeam {
  teamId: string;
  name: string;
  window: "contend" | "compete" | "retool" | "rebuild" | string;
  open: boolean;
  players: BrokerAsset[];
  picks: BrokerAsset[];
}
export interface BrokerOffer { partner: BrokerTeam; send: BrokerAsset[]; get: BrokerAsset[]; give: number; take: number; why: string }

/** Past-prime ages by position: a rebuilding team sells players this old or older while they still hold value. */
const SELL_AGE: Record<string, number> = { RB: 25, WR: 27, TE: 28, QB: 30 };
const BUY_WINDOWS = new Set(["contend", "compete"]);

/** A team's starter-level value at a position, to see who is thin there. */
function roomValue(t: BrokerTeam, pos: string): number {
  return t.players.filter((p) => p.pos === pos).map((p) => p.value).sort((a, b) => b - a).slice(0, pos === "QB" || pos === "TE" ? 1 : 2).reduce((a, b) => a + b, 0);
}

/**
 * Trade Broker: offers that fit both sides. For a rebuilding or retooling team: sell its past-prime players
 * with value to contenders, for picks and young players the contender can spare. Never offers the team's
 * best young cornerstone, never asks for a contender's top three players, keeps value within 0.95–1.25 of
 * what is sent (asking a little more than even), one offer per partner, best fits first.
 */
export function tradeBroker(me: BrokerTeam, league: BrokerTeam[], n = 5): BrokerOffer[] {
  const selling = me.window === "rebuild" || me.window === "retool";
  const cornerstone = [...me.players].filter((p) => (p.age ?? 99) <= 26).sort((a, b) => b.value - a.value)[0]?.id;
  const minValue = Math.max(1500, [...me.players].map((p) => p.value).sort((a, b) => b - a)[Math.min(5, me.players.length - 1)] ?? 0) * 0.5;
  const sellable = me.players
    .filter((p) => p.id !== cornerstone && p.value >= minValue && (!selling || (p.age ?? 0) >= (SELL_AGE[p.pos] ?? 28)))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  const partners = league.filter((t) => t.teamId !== me.teamId && !t.open && (selling ? BUY_WINDOWS.has(t.window) : true));
  const avg = (pos: string) => {
    const xs = league.map((t) => roomValue(t, pos));
    return xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  };
  const offers: BrokerOffer[] = [];
  for (const p of sellable) {
    for (const t of partners) {
      const top3 = new Set([...t.players].sort((a, b) => b.value - a.value).slice(0, 3).map((x) => x.id));
      const pool = [
        ...t.picks.filter((x) => x.value > 0),
        ...t.players.filter((x) => !top3.has(x.id) && (x.age ?? 99) <= 24 && x.value > 0),
      ].sort((a, b) => b.value - a.value).slice(0, 12);
      let best: BrokerAsset[] | null = null;
      let bestGap = Infinity;
      const target = p.value * 1.08;
      const tryCombo = (c: BrokerAsset[]) => {
        const sum = c.reduce((a, b) => a + b.value, 0);
        if (sum < p.value * 0.95 || sum > p.value * 1.25) return;
        const gap = Math.abs(sum - target) - (c.some((x) => x.kind === "pick" && x.round === 1) ? p.value * 0.05 : 0) + c.length * p.value * 0.01;
        if (gap < bestGap) { bestGap = gap; best = c; }
      };
      for (let i = 0; i < pool.length; i += 1) {
        tryCombo([pool[i]!]);
        for (let j = i + 1; j < pool.length; j += 1) {
          tryCombo([pool[i]!, pool[j]!]);
          for (let k = j + 1; k < pool.length; k += 1) tryCombo([pool[i]!, pool[j]!, pool[k]!]);
        }
      }
      if (!best) continue;
      const get = best as BrokerAsset[];
      const thin = roomValue(t, p.pos) < avg(p.pos) * 0.9;
      const fit = (t.window === "contend" ? 2 : 1) + (thin ? 2 : 0);
      const why = [
        t.window === "contend" ? `${t.name} is contending now` : t.window === "compete" ? `${t.name} is pushing to compete` : `${t.name} is open to deals`,
        thin ? `and their ${p.pos} room is below the league average` : `and ${p.name} would start for them`,
      ].join(" ");
      offers.push({ partner: t, send: [p], get, give: p.value, take: get.reduce((a, b) => a + b.value, 0), why: `${why}.`, ...{ fit } } as BrokerOffer & { fit: number });
    }
  }
  const scored = (offers as Array<BrokerOffer & { fit: number }>).sort((a, b) => b.fit - a.fit || b.give - a.give);
  const used = new Set<string>();
  const sent = new Set<string>();
  const out: BrokerOffer[] = [];
  for (const o of scored) {
    if (used.has(o.partner.teamId) || sent.has(o.send[0]!.id)) continue;
    used.add(o.partner.teamId);
    sent.add(o.send[0]!.id);
    const { fit: _fit, ...clean } = o;
    out.push(clean);
    if (out.length >= n) break;
  }
  return out;
}

const assetName = (a: BrokerAsset) => (a.kind === "pick" ? a.label ?? "Pick" : `${a.name} (${a.pos}${a.age ? `, ${a.age}` : ""})`);

/** Trade Broker's report: each offer as a copy-ready message plus a link that opens Trades with it filled in. */
export function brokerReport(me: BrokerTeam, leagueId: string, leagueName: string, offers: BrokerOffer[], at: string): AgentReport {
  const packs: Pack[] = offers.map((o, i) => {
    const players = o.get.filter((a) => a.kind === "player").map((a) => a.id);
    const picks = o.get.filter((a) => a.kind === "pick").map((a) => a.id);
    const link: HqLink = {
      label: "offer",
      to: "/trades",
      search: { league: leagueId, tab: "build", with: o.partner.teamId, send: o.send.map((a) => a.id).join(","), ...(players.length ? { receive: players.join(",") } : {}), ...(picks.length ? { gp: picks.join(",") } : {}) },
    };
    return {
      key: `offer:${i}:${o.partner.teamId}:${o.send[0]!.id}`,
      title: `${o.send[0]!.name} to ${o.partner.name}`,
      text: [
        `Offer to ${o.partner.name} (${leagueName})`,
        `You send: ${o.send.map(assetName).join(" + ")}`,
        `You get: ${o.get.map(assetName).join(" + ")}`,
        `Dynasty value: you give ${fmt(o.give)}, you get ${fmt(o.take)}.`,
        `Why it fits: ${o.why}`,
        "",
        `Message: Hey, I think ${o.send[0]!.name} helps you more than me right now. Would you do ${o.get.map(assetName).join(" + ")} for him?`,
      ].join("\n"),
      link,
    };
  });
  return {
    at,
    line: offers.length ? `${plural(offers.length, "offer")} ready for ${me.name}` : `No fair offers found for ${me.name} this week`,
    stats: [{ label: "Window", value: me.window.charAt(0).toUpperCase() + me.window.slice(1) }, { label: "Offers", value: String(offers.length) }],
    packs,
  };
}

/* ------------------------------------------------------------------ Pick Race Agent */

export interface RaceSeat { teamId: string; name: string; pick: number; first: number | null; top3: number | null; miss: number | null; move: number; inPlayoffSpot: boolean; gap: string; value: string }

/** Pick Race Agent: where my team's first-round pick projects, how the week moved it and who it is chasing. */
export function pickRaceReport(myTeamIds: string[], leagueName: string, rows: RaceSeat[], basis: string, building: boolean, at: string): AgentReport {
  const mine = rows.filter((r) => myTeamIds.includes(r.teamId));
  if (!mine.length) return { at, line: `Not racing in ${leagueName}`, stats: [] };
  const me = mine[0]!;
  const ahead = rows.filter((r) => r.pick === me.pick - 1)[0];
  const behind = rows.filter((r) => r.pick === me.pick + 1)[0];
  const odds = me.first !== null ? `${me.first}% for the 1.01, ${me.top3 ?? 0}% top three` : null;
  const moved = me.move > 0 ? `up ${me.move}` : me.move < 0 ? `down ${-me.move}` : "no change";
  const flags: Flag[] = [];
  if (me.move <= -2) flags.push({ key: `slid:${at.slice(0, 10)}`, title: `Your projected pick slid to 1.${String(me.pick).padStart(2, "0")}`, body: `Down ${-me.move} spots since the week started in ${leagueName}.` });
  const lines = [
    `${me.name}: projected 1.${String(me.pick).padStart(2, "0")} (${moved} this week)${odds ? `, ${odds}` : ""}.`,
    me.inPlayoffSpot ? "You hold a playoff spot, so you pick after every team that misses." : `Judged on ${basis}: ${me.value}${me.gap ? `, ${me.gap} behind the leader` : ", leading the race"}.`,
    ahead ? `Next pick up: ${ahead.name} at 1.${String(ahead.pick).padStart(2, "0")}${ahead.gap ? ` (${ahead.gap})` : ""}.` : "",
    behind ? `Right behind you: ${behind.name} at 1.${String(behind.pick).padStart(2, "0")}.` : "",
    building ? "(Quick view: the full odds are still being built.)" : "",
  ].filter(Boolean);
  return {
    at,
    line: `Projected 1.${String(me.pick).padStart(2, "0")} in ${leagueName}, ${moved} this week`,
    stats: [{ label: "Projected pick", value: `1.${String(me.pick).padStart(2, "0")}` }, ...(me.first !== null ? [{ label: "1.01 odds", value: `${me.first}%` }] : []), { label: "This week", value: moved }],
    flags,
    packs: [{ key: "race", title: "Where my pick stands", text: lines.join("\n"), link: { label: "the race", to: "/pick-race" } }],
  };
}

/* ------------------------------------------------------------------ Rookie Scout */

export interface ScoutMove { name: string; pos: string; school: string; from: number; to: number; change: number }
export interface ScoutLine { name: string; pos: string; school: string; rank: number | null; date: string; opponent: string; result: string; stats: Array<{ label: string; value: string }> }

/** Rookie Scout: the week's board risers and fallers plus the latest games of ranked prospects. */
export function rookieScout(year: number, up: ScoutMove[], down: ScoutMove[], lines: ScoutLine[], at: string): AgentReport {
  const top = [...lines].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).slice(0, 12);
  const move = (m: ScoutMove) => `${m.name} (${m.pos}, ${m.school}) ${m.change > 0 ? "up" : "down"} ${Math.abs(m.change)} to #${m.to}`;
  const text = [
    `${year} NFL class: this week`,
    ...(up.length ? ["", "Rising:", ...up.slice(0, 5).map((m) => `- ${move(m)}`)] : []),
    ...(down.length ? ["", "Falling:", ...down.slice(0, 5).map((m) => `- ${move(m)}`)] : []),
    ...(top.length ? ["", "Last games:", ...top.map((l) => `- #${l.rank ?? "?"} ${l.name} (${l.pos}, ${l.school}) ${l.result} vs ${l.opponent}: ${l.stats.map((s) => `${s.value} ${s.label}`).join(", ") || "no stats yet"}`)] : []),
  ].join("\n");
  return {
    at,
    line: up.length || down.length ? `${plural(up.length, "riser")}, ${plural(down.length, "faller")} on the ${year} board` : top.length ? `${plural(top.length, "prospect")} played this week` : `${year} board is quiet this week`,
    stats: [{ label: "Risers", value: String(up.length) }, { label: "Fallers", value: String(down.length) }, { label: "Played", value: String(lines.length) }],
    packs: up.length || down.length || top.length ? [{ key: `week:${at.slice(0, 10)}`, title: `${year} class this week`, text, link: { label: "Prospects", to: "/prospects" } }] : [],
  };
}
