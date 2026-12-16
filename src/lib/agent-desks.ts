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

/* ------------------------------------------------------------------ Projection Grader */

export interface GradeRow { source: string; label: string; mae: number; hit: number; bias: number; sample: number }
export interface GradeWeek { week: number; partial: boolean; rows: GradeRow[] }

/**
 * Projection Grader: how far off each source's projections were last week (average miss per startable
 * player), and how often BB Sports beat Sleeper this season. Flags two weeks in a row behind Sleeper.
 */
export function projectionGrade(weeks: GradeWeek[], at: string): AgentReport {
  const done = weeks.filter((w) => !w.partial && w.rows.some((r) => r.source === "app"));
  const last = done[done.length - 1];
  if (!last) return { at, line: "No finished week to grade yet", stats: [] };
  const of = (w: GradeWeek, s: string) => w.rows.find((r) => r.source === s) ?? null;
  const ours = of(last, "app")!;
  const sl = of(last, "sleeper");
  const others = last.rows.filter((r) => r.source !== "app").sort((a, b) => a.mae - b.mae);
  const rank = 1 + others.filter((r) => r.mae < ours.mae).length;
  const vsSleeper = done.filter((w) => of(w, "sleeper")).map((w) => of(w, "app")!.mae < of(w, "sleeper")!.mae);
  const won = vsSleeper.filter(Boolean).length;
  const behindTwice = vsSleeper.length >= 2 && !vsSleeper[vsSleeper.length - 1] && !vsSleeper[vsSleeper.length - 2];
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const text = [
    `Projection grade, week ${last.week} (average miss per startable player, lower is better):`,
    ...last.rows.slice().sort((a, b) => a.mae - b.mae).map((r) => `- ${r.label}: ${r1(r.mae)} points off, ${Math.round(r.hit * 100)}% within 3 points, ${r.bias > 0 ? "too high" : "too low"} by ${r1(Math.abs(r.bias))} on average (${r.sample} players)`),
    "",
    vsSleeper.length ? `This season BB Sports beat Sleeper in ${won} of ${vsSleeper.length} weeks.` : "",
  ].filter(Boolean).join("\n");
  return {
    at,
    line: `Week ${last.week}: ${r1(ours.mae)} points off a player, ${rank === 1 ? "best" : rank === 2 ? "2nd best" : `${rank}th`} of ${last.rows.length}`,
    stats: [{ label: "BB Sports miss", value: String(r1(ours.mae)) }, ...(sl ? [{ label: "Sleeper miss", value: String(r1(sl.mae)) }] : []), { label: "Weeks beat Sleeper", value: `${won} of ${vsSleeper.length}` }],
    flags: behindTwice ? [{ key: `behind:${last.week}`, title: "Projections behind Sleeper two weeks running", body: `Week ${last.week}: ${r1(ours.mae)} vs Sleeper's ${r1(sl?.mae ?? 0)} points off a player.` }] : [],
    packs: [{ key: `grade:${last.week}`, title: `Week ${last.week} projection grade`, text }],
  };
}

/* ------------------------------------------------------------------ Depth Chart Keeper */

export interface DepthChange { team: string; pos: string; name: string; label: string; moved: number; line: string; fillIn: boolean }

/** Depth Chart Keeper: the week's moves near the top of every NFL depth chart, new starters first. */
export function depthReport(changes: DepthChange[], teams: number, at: string): AgentReport {
  const starters = changes.filter((c) => c.moved > 0 && /^(QB|RB|WR|TE)1$/.test(c.label));
  const sorted = [...starters, ...changes.filter((c) => !starters.includes(c))];
  const text = [
    "Depth chart changes this week (from snaps and touches, last three games):",
    ...sorted.slice(0, 20).map((c) => `- ${c.team} ${c.label}: ${c.name} (${c.moved > 0 ? "up" : "down"} ${Math.abs(c.moved)}${c.fillIn ? ", filling in" : ""}). ${c.line}`),
  ].join("\n");
  return {
    at,
    line: starters.length ? `${plural(starters.length, "new starter")} on ${teams} charts` : changes.length ? `${plural(changes.length, "move")} near the top of the charts` : "No changes at the top of any depth chart",
    stats: [{ label: "Teams", value: String(teams) }, { label: "New starters", value: String(starters.length) }, { label: "Moves", value: String(changes.length) }],
    flags: starters.filter((c) => c.pos === "RB" || c.pos === "QB").slice(0, 4).map((c) => ({ key: `starter:${c.team}:${c.pos}:${c.name}`, title: `New ${c.label} in ${c.team}: ${c.name}`, body: c.line })),
    packs: changes.length ? [{ key: `depth:${at.slice(0, 10)}`, title: "Depth chart changes", text, link: { label: "Depth charts", to: "/lab/depth-charts" } }] : [],
  };
}

/* ------------------------------------------------------------------ Stream Producer */

export interface SheetPlayer { id: string; name: string; pos: string; team: string; proj: number; opp: string | null; note: string }

/**
 * Stream Producer: the run sheet for a TikTok live. The closest start/sit calls (two players at the same
 * position projected within 0.6 points, both on the borderline of a 12-team lineup), the best waiver adds
 * and the buy/sell trade questions, with the numbers to say out loud.
 */
export function runSheet(week: number, calls: Array<[SheetPlayer, SheetPlayer]>, adds: SheetPlayer[], buy: SheetPlayer[], sell: SheetPlayer[], at: string): AgentReport {
  const p = (x: SheetPlayer) => `${x.name} (${x.pos}, ${x.team}${x.opp ? ` vs ${x.opp}` : ""}): ${x.proj.toFixed(1)} projected${x.note ? `. ${x.note}` : ""}`;
  const text = [
    `Live run sheet, week ${week}`,
    "",
    "1. Open: what's on today (start/sit, waivers, trades). Ask chat for their toughest call.",
    "",
    "2. Toughest start/sit calls:",
    ...calls.slice(0, 5).map(([a, b], i) => `   ${String.fromCharCode(97 + i)}) ${a.name} or ${b.name}?\n      ${p(a)}\n      ${p(b)}`),
    "",
    "3. Waiver adds:",
    ...adds.slice(0, 5).map((x) => `   - ${p(x)}`),
    "",
    "4. Trade questions:",
    ...buy.slice(0, 3).map((x) => `   - Buy: ${p(x)}`),
    ...sell.slice(0, 3).map((x) => `   - Sell: ${p(x)}`),
    "",
    "5. Close: every number is in the BB Sports Lab (bbsports.app/lab).",
  ].join("\n");
  return {
    at,
    line: `Week ${week} run sheet: ${plural(Math.min(5, calls.length), "start/sit call")}, ${plural(Math.min(5, adds.length), "add")}, ${plural(Math.min(6, buy.length + sell.length), "trade question")}`,
    stats: [{ label: "Calls", value: String(Math.min(5, calls.length)) }, { label: "Adds", value: String(Math.min(5, adds.length)) }],
    packs: [{ key: `sheet:${week}`, title: `Week ${week} run sheet`, text, link: { label: "the Lab", to: "/lab" } }],
  };
}

/** Pairs of players at one position, both around the lineup line (position rank by id), projected within `gap` points of each other. */
export function closeCalls(players: SheetPlayer[], ranks: Map<string, number>, from = 18, to = 36, gap = 0.6): Array<[SheetPlayer, SheetPlayer]> {
  const out: Array<[SheetPlayer, SheetPlayer, number]> = [];
  for (const pos of ["QB", "RB", "WR", "TE"]) {
    const lo = pos === "QB" || pos === "TE" ? 8 : from;
    const hi = pos === "QB" || pos === "TE" ? 16 : to;
    const xs = players.filter((x) => x.pos === pos && (ranks.get(x.id) ?? 999) >= lo && (ranks.get(x.id) ?? 999) <= hi).sort((a, b) => b.proj - a.proj);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const d = Math.abs(xs[i]!.proj - xs[i + 1]!.proj);
      if (d <= gap) out.push([xs[i]!, xs[i + 1]!, d]);
    }
  }
  return out.sort((a, b) => a[2] - b[2]).map(([a, b]) => [a, b]);
}

/* ------------------------------------------------------------------ Recap Writer */

export interface RecapGame { home: string; away: string; homePts: number; awayPts: number }
export interface RecapStanding { name: string; wins: number; losses: number; ties: number }

const pick = <T,>(xs: T[], seed: number) => xs[Math.abs(seed) % xs.length]!;

/**
 * Recap Writer (free, no AI call): a league's week in a few short paragraphs from the scores alone: the
 * top score, the closest game, the biggest win, the low score and the top of the standings. Wording
 * rotates with the week so two weeks don't read the same.
 */
export function leagueRecap(league: string, week: number, games: RecapGame[], standings: RecapStanding[]): string | null {
  const done = games.filter((g) => g.homePts > 0 || g.awayPts > 0);
  if (!done.length) return null;
  const sides = done.flatMap((g) => [{ name: g.home, pts: g.homePts, opp: g.away, oppPts: g.awayPts }, { name: g.away, pts: g.awayPts, opp: g.home, oppPts: g.homePts }]);
  const hi = [...sides].sort((a, b) => b.pts - a.pts)[0]!;
  const lo = [...sides].sort((a, b) => a.pts - b.pts)[0]!;
  const margin = (g: RecapGame) => Math.abs(g.homePts - g.awayPts);
  const close = [...done].sort((a, b) => margin(a) - margin(b))[0]!;
  const blow = [...done].sort((a, b) => margin(b) - margin(a))[0]!;
  const winner = (g: RecapGame) => (g.homePts >= g.awayPts ? [g.home, g.away, g.homePts, g.awayPts] : [g.away, g.home, g.awayPts, g.homePts]) as [string, string, number, number];
  const f = (n: number) => n.toFixed(1);
  const [cw, cl, cws, cls] = winner(close);
  const [bw, bl, bws, bls] = winner(blow);
  const lines = [
    `${league}: week ${week} recap`,
    "",
    pick([`${hi.name} put up the week's top score, ${f(hi.pts)}, against ${hi.opp}.`, `Top score of the week: ${hi.name} with ${f(hi.pts)}.`, `${hi.name} led everyone with ${f(hi.pts)} points.`], week),
    margin(close) < 10 ? pick([`The closest game was ${cw} over ${cl}, ${f(cws)} to ${f(cls)}.`, `${cw} edged ${cl} by ${f(cws - cls)}, ${f(cws)} to ${f(cls)}.`, `${cl} lost to ${cw} by just ${f(cws - cls)}.`], week + 1) : "",
    blow !== close ? pick([`The biggest win: ${bw} beat ${bl} by ${f(bws - bls)}.`, `${bw} ran away from ${bl}, ${f(bws)} to ${f(bls)}.`, `${bl} never had a chance against ${bw}: ${f(bws)} to ${f(bls)}.`], week + 2) : "",
    pick([`Low score: ${lo.name} with ${f(lo.pts)}.`, `${lo.name} had the week's low score, ${f(lo.pts)}.`, `Rough week for ${lo.name}: ${f(lo.pts)} points.`], week + 3),
    standings.length ? `\nStandings: ${standings.slice(0, 4).map((s, i) => `${i + 1}. ${s.name} ${s.wins}-${s.losses}${s.ties ? `-${s.ties}` : ""}`).join(", ")}.` : "",
  ].filter(Boolean);
  return lines.join("\n");
}

/* ------------------------------------------------------------------ Playoff Planner */

export interface PlayoffSeat { leagueId: string; name: string; started: boolean; joined: number; members: number; draft: string | null; windowOpen: boolean; reminded: boolean }

/** Playoff Planner (weeks 15 to 18): is the feature on, and has every regular league started its Playoff League? */
export function playoffPlan(enabled: boolean, week: number, leagues: PlayoffSeat[], at: string): AgentReport {
  if (week < 15 || week > 18) return { at, line: `Playoff Leagues start after week 18 (now week ${week})`, stats: [] };
  const flags: Flag[] = [];
  if (!enabled) flags.push({ key: `off:${week}`, title: "Playoff Leagues are switched off", body: "Members can't start or join one until you switch them on (the Playoff League card on a league's home, admin only). Start window: after week 18, before the first Wild Card game." });
  const started = leagues.filter((l) => l.started);
  for (const l of leagues.filter((x) => !x.started && x.windowOpen)) flags.push({ key: `start:${l.leagueId}`, title: `${l.name} hasn't started its Playoff League`, body: l.reminded ? "Its commissioner has been reminded." : "The start window is open." });
  return {
    at,
    line: !enabled ? "Playoff Leagues are switched off" : `${started.length} of ${leagues.length} leagues started a Playoff League`,
    stats: [{ label: "Switched on", value: enabled ? "Yes" : "No" }, { label: "Started", value: `${started.length} of ${leagues.length}` }],
    flags,
    packs: started.length ? [{ key: `plan:${week}`, title: "Playoff Leagues so far", text: started.map((l) => `${l.name}: ${l.joined} of ${l.members} joined${l.draft ? `, draft ${l.draft}` : ""}`).join("\n") }] : [],
  };
}

/* ------------------------------------------------------------------ Jump In Tester */

/** The balance ranges Jump In is held to (same as src/lib/rebuild/play/play.test.ts, plus yards a carry). */
export const BALANCE_RANGES = { cmp: [0.5, 0.75], ypa: [5.5, 13], int: [0, 0.06], sack: [0.01, 0.12], ypc: [3, 7.5] } as const;

/** Jump In Tester: a batch of bot downs measured against the balance ranges. */
export function balanceReport(n: { cmp: number; ypa: number; int: number; sack: number; ypc: number; downs: number }, at: string): AgentReport {
  const label: Record<keyof typeof BALANCE_RANGES, string> = { cmp: "Completion rate", ypa: "Yards a throw", int: "Interception rate", sack: "Sack rate", ypc: "Yards a carry" };
  const pct = (k: string, v: number) => (k === "cmp" || k === "int" || k === "sack" ? `${Math.round(v * 1000) / 10}%` : (Math.round(v * 10) / 10).toFixed(1));
  const off = (Object.keys(BALANCE_RANGES) as Array<keyof typeof BALANCE_RANGES>).filter((k) => n[k] < BALANCE_RANGES[k][0] || n[k] > BALANCE_RANGES[k][1]);
  return {
    at,
    line: off.length ? `${off.map((k) => label[k]).join(", ")} out of range` : `${n.downs} bot downs: every number in range`,
    stats: [{ label: "Completions", value: pct("cmp", n.cmp) }, { label: "Yards a throw", value: pct("ypa", n.ypa) }, { label: "Yards a carry", value: pct("ypc", n.ypc) }],
    flags: off.map((k) => ({ key: `range:${k}:${at.slice(0, 10)}`, title: `Jump In: ${label[k].toLowerCase()} drifted`, body: `${pct(k, n[k])} against a range of ${pct(k, BALANCE_RANGES[k][0])} to ${pct(k, BALANCE_RANGES[k][1])}.` })),
  };
}

/* ------------------------------------------------------------------ Manager Watch */

export interface ManagerSeen { league: string; leagueId: string; team: string; manager: string; userId: string; lastLineup: string | null; lastMove: string | null; lastSeen: string | null }

const daysAgo = (iso: string | null, now: number) => (iso ? Math.floor((now - Date.parse(iso)) / 86_400_000) : null);

/**
 * Manager Watch: managers in your leagues who haven't set a lineup or made a move in `days` days. Each gets a
 * friendly check-in to send (no takeover talk). Keys stay the same while the manager stays quiet, so "Mark
 * handled" holds until he is active again.
 */
export function managerWatch(rows: ManagerSeen[], now: number, days = 14): AgentReport {
  const quiet = rows.filter((r) => {
    const l = daysAgo(r.lastLineup, now), m = daysAgo(r.lastMove, now);
    return (l === null || l >= days) && (m === null || m >= days);
  }).sort((a, b) => (daysAgo(a.lastSeen, now) ?? 999) - (daysAgo(b.lastSeen, now) ?? 999));
  const seen = (r: ManagerSeen) => { const d = daysAgo(r.lastSeen, now); return d === null ? "hasn't opened the app" : d === 0 ? "opened the app today" : `last opened the app ${d} day${d === 1 ? "" : "s"} ago`; };
  const at = new Date(now).toISOString();
  return {
    at,
    line: quiet.length ? `${plural(quiet.length, "manager")} quiet for ${days}+ days` : `Every manager in your leagues is active`,
    stats: [{ label: "Managers", value: String(rows.length) }, { label: "Quiet", value: String(quiet.length) }],
    flags: quiet.slice(0, 6).map((r) => ({ key: `quiet:${r.leagueId}:${r.userId}:${r.lastLineup ?? "never"}:${r.lastMove ?? "never"}`, title: `${r.manager} (${r.team}) has gone quiet`, body: `${r.league}: no lineup set or move in ${days}+ days; ${seen(r)}.` })),
    packs: quiet.slice(0, 6).map((r) => ({
      key: `checkin:${r.leagueId}:${r.userId}`,
      title: `Check in with ${r.manager}`,
      text: `Hey ${r.manager.split(" ")[0]}, just checking in on ${r.team} in ${r.league}. Lineups lock Sunday, so make sure yours is set. Anything I can help with?`,
    })),
  };
}

/* ------------------------------------------------------------------ Post Desk */

export interface PostDeskInput { skipped: number; waiting: Array<{ platform: string; at: string; title: string }>; approved: number; failed: number }

/** Post Desk: what it cleared, and what's waiting for your approval today. */
export function postDesk(input: PostDeskInput, at: string): AgentReport {
  const by = new Map<string, number>();
  for (const w of input.waiting) by.set(w.platform, (by.get(w.platform) ?? 0) + 1);
  const name = (p: string) => (p === "x" ? "X" : p === "tiktok" ? "TikTok" : p);
  const text = [
    `Today's posts waiting for your approval (${input.waiting.length}):`,
    ...input.waiting.slice(0, 15).map((w) => `- ${new Date(w.at).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" })} ${name(w.platform)}: ${w.title}`),
    "",
    `Already approved: ${input.approved}.`,
  ].join("\n");
  return {
    at,
    line: input.waiting.length ? `${plural(input.waiting.length, "post")} waiting for approval today` : input.approved ? `${plural(input.approved, "post")} approved for today` : "Nothing planned today",
    stats: [{ label: "Waiting", value: String(input.waiting.length) }, { label: "Approved", value: String(input.approved) }, { label: "Cleared", value: String(input.skipped) }],
    flags: input.waiting.length ? [{ key: `waiting:${at.slice(0, 10)}`, title: `${plural(input.waiting.length, "post")} waiting for you today`, body: [...by].map(([p, n]) => `${n} on ${name(p)}`).join(", ") + ". Approve them on the content calendar.", link: { label: "Content calendar", to: "/admin/creator" } }] : [],
    packs: input.waiting.length ? [{ key: `today:${at.slice(0, 10)}`, title: "Today's posts", text, link: { label: "Content calendar", to: "/admin/creator" } }] : [],
  };
}

/* ------------------------------------------------------------------ Welcome Agent */

export interface NewMember { userId: string; name: string; joinedAt: string; leagues: number; packs: number; nudged: boolean }

/** Who signs up a member as "stuck": a day in, still in no league. */
export const needsNudge = (m: NewMember, now: number) => m.leagues === 0 && !m.nudged && now - Date.parse(m.joinedAt) > 86_400_000;

/** Welcome Agent: the last week's new members, whether they joined a league and opened a pack. */
export function welcomeReport(members: NewMember[], nudgedNow: number, now: number): AgentReport {
  const stuck = members.filter((m) => m.leagues === 0 && now - Date.parse(m.joinedAt) > 86_400_000);
  const active = members.filter((m) => m.leagues > 0 || m.packs > 0);
  const text = members.length ? [`New members in the last 7 days (${members.length}):`, ...members.map((m) => `- ${m.name}: joined ${daysAgo(m.joinedAt, now) === 0 ? "today" : `${daysAgo(m.joinedAt, now)}d ago`}, ${plural(m.leagues, "league")}, ${plural(m.packs, "pack")} opened${m.nudged ? ", nudged" : ""}`)].join("\n") : "";
  return {
    at: new Date(now).toISOString(),
    line: members.length ? `${plural(members.length, "new member")} this week, ${active.length} active${nudgedNow ? `, ${nudgedNow} nudged today` : ""}` : "No new members this week",
    stats: [{ label: "New this week", value: String(members.length) }, { label: "Active", value: String(active.length) }, { label: "In no league", value: String(stuck.length) }],
    packs: text ? [{ key: `new:${new Date(now).toISOString().slice(0, 10)}`, title: "New members", text }] : [],
  };
}

/* ------------------------------------------------------------------ Ratings Asker */

/** Ratings Asker: the App Store rating count it is working on, and how many members it asked. */
export function ratingsReport(store: { count: number; avg: number } | null, prev: number | null, asked: number, at: string): AgentReport {
  const gained = store && prev !== null ? store.count - prev : 0;
  return {
    at,
    line: store ? `${plural(store.count, "App Store rating")}${store.count ? ` (${store.avg.toFixed(1)} average)` : ""}${gained > 0 ? `, ${gained} new` : ""}; goal 25` : "Couldn't read the App Store count",
    stats: [{ label: "Ratings", value: store ? String(store.count) : "?" }, { label: "Goal", value: "25" }, { label: "Asked, 7 days", value: String(asked) }],
    flags: gained > 0 ? [{ key: `new:${store!.count}`, title: `${plural(gained, "new App Store rating")}`, body: `Now ${store!.count}, averaging ${store!.avg.toFixed(1)}.` }] : [],
  };
}

/* ------------------------------------------------------------------ What's New Writer (Patch Notes) */

/** The highlights waiting for a note that no published note already carries (same text before any "| link"). */
export function noteBullets(highlights: string[], published: string[][], n = 8): string[] {
  const key = (s: string) => s.split("|")[0]!.trim().toLowerCase();
  const done = new Set(published.flat().map(key));
  return highlights.filter((h) => !done.has(key(h))).slice(0, n);
}

/* ------------------------------------------------------------------ Support Desk (Feedback Desk) */

export interface SupportItem { id: string; kind: string; message: string; contact: string | null; username: string | null; at: string }

/** Feedback Desk: open support requests with a reply drafted for each, oldest first. Nothing is sent. */
export function supportDesk(items: SupportItem[], feedbackNew: number, now: number): AgentReport {
  const reply = (s: SupportItem) => {
    const hi = `Hi${s.username ? ` ${s.username}` : ""}, thanks for reaching out about BB Sports.`;
    if (/lock|sign|log ?in|password/i.test(s.kind + " " + s.message)) return `${hi} To get back in, open the app, tap Sign in, then "Forgot password" and use the email on your account; the link signs you in. If that email is gone, reply with the username you use and I'll sort it out.`;
    if (/bug|crash|broken|error|load/i.test(s.kind + " " + s.message)) return `${hi} Sorry about that. Which screen was it on, and are you on the iPhone app or the website? A screenshot helps a lot. I'm on it.`;
    return `${hi} Got your message and I'm looking into it. I'll get back to you soon.`;
  };
  const sorted = [...items].sort((a, b) => a.at.localeCompare(b.at));
  return {
    at: new Date(now).toISOString(),
    line: sorted.length ? `${plural(sorted.length, "open request")}, oldest ${daysAgo(sorted[0]!.at, now)} days` : "No open support requests",
    stats: [{ label: "Open requests", value: String(sorted.length) }, { label: "New feedback", value: String(feedbackNew) }],
    packs: sorted.slice(0, 5).map((s) => ({ key: `reply:${s.id}`, title: `Reply: ${s.kind || "request"}${s.username ? ` (${s.username})` : ""}`, text: `To: ${s.contact ?? "no contact given"}\nTheir message: ${s.message.slice(0, 300)}\n\nReply:\n${reply(s)}`, link: { label: "Support", to: "/admin/feedback" } })),
  };
}

/* ------------------------------------------------------------------ Injury Desk: game-day posts */

export interface InjuryNews { name: string; pos: string; team: string; status: string; headline: string; rostered: number; next: string | null }

/** Injury Desk: a ready X post for each fantasy-relevant player ruled out (50%+ rostered), with who to grab next. */
export function injuryPosts(news: InjuryNews[], at: string): AgentReport {
  const big = news.filter((n) => n.rostered >= 50).sort((a, b) => b.rostered - a.rostered).slice(0, 6);
  return {
    at,
    line: big.length ? `${plural(big.length, "post")} ready on players ruled out` : "No fantasy starter ruled out in the last few hours",
    stats: [{ label: "Ready posts", value: String(big.length) }],
    packs: big.map((n) => ({
      key: `out:${n.name}:${n.status}:${at.slice(0, 10)}`,
      title: `${n.name} ${n.status}`,
      text: `${n.name} (${n.pos}, ${n.team}) is ${n.status.toLowerCase() === "ir" ? "headed to IR" : "OUT"}.${n.next ? `\n\nNext man up: ${n.next}. Grab him if he's on your wire.` : ""}\n\nInjury reads and who to start: bbsports.app/status`,
    })),
  };
}
