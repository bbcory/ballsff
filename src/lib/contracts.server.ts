/**
 * Contracts and the hard salary cap (rules and prices: contracts.ts). Football dynasty leagues
 * with dynasty.contractsEnabled on.
 *
 * syncContracts() keeps player_contracts in step with the rosters, whatever path moved a player
 * (adds, claims, drafts, trades, commissioner moves, expansion): every rostered player has a
 * contract on his own team, a traded player's contract moves with him, and a player who left a
 * roster any other way is released with dead money charged to his old team. It runs before every
 * cap check and every cap screen, so it never matters which path forgot to call it.
 *
 * What player_contracts can't hold lives in one lab_cache row per league, "contracts-meta:<league>":
 * the kind of each contract, the dead-money ledger (by team and season) and franchise tags used.
 *
 * Checks: assertAddFits (transactions.server assertCanAdd: every add, bundle and claim as it runs),
 * placeClaim (waivers.server), assertTradeCap (every trade proposal and execution). Offseason:
 * resign / tag / letWalk; expireUndecided when the rookie draft starts; notifyExpiring at rollover.
 */
import type { CapRules, ContractKind } from "./contracts";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (t: string) => any };
async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}

export interface ContractsMeta {
  kinds: Record<string, ContractKind>;
  ledger: { teamId: string; playerId: string; name: string; amount: number; season: number }[];
  tags: Record<string, Record<string, string>>;
}
const metaKey = (leagueId: string) => `contracts-meta:${leagueId}`;

async function loadMeta(db: Db, leagueId: string): Promise<ContractsMeta> {
  const { data } = await db.from("lab_cache").select("payload").eq("key", metaKey(leagueId)).maybeSingle();
  const p = (data?.payload ?? {}) as Partial<ContractsMeta>;
  return { kinds: p.kinds ?? {}, ledger: Array.isArray(p.ledger) ? p.ledger : [], tags: p.tags ?? {} };
}
async function saveMeta(db: Db, leagueId: string, meta: ContractsMeta) {
  // Keep it small: dead money from the last three seasons only.
  const newest = meta.ledger.reduce((m, l) => Math.max(m, l.season), 0);
  const trimmed = { ...meta, ledger: meta.ledger.filter((l) => l.season >= newest - 2) };
  await db.from("lab_cache").upsert({ key: metaKey(leagueId), payload: trimmed, built_at: new Date().toISOString() }, { onConflict: "key" });
}

async function pages<T>(q: (from: number, to: number) => Promise<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data } = await q(from, from + 999);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

export interface ContractRow { id: string; team_id: string; player_id: string; salary: number; years_remaining: number; status: string; dead_cap: number; signed_season: number | null }
interface Ctx {
  leagueId: string;
  season: number;
  stage: string;
  rules: CapRules;
  superflex: boolean;
  teams: { id: string; name: string; logo_url: string | null; owner_user_id: string | null }[];
  roster: { team_id: string; player_id: string; acquisition: string; acquired_at: string }[];
  contracts: ContractRow[];
  players: Map<string, { name: string; position: string; nflTeam: string; age: number | null }>;
  /** Value price of every rostered player against this league's rosters right now. */
  prices: Map<string, number>;
  meta: ContractsMeta;
}

/** The league's contract rules, or null when contracts are off (or this isn't a football dynasty league). */
export async function contractRules(leagueId: string): Promise<CapRules | null> {
  const [{ assertDynasty }, { capRules }] = await Promise.all([import("./dynasty.server"), import("./contracts")]);
  const meta = await assertDynasty(leagueId).catch(() => null);
  if (!meta?.rules.contractsEnabled) return null;
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  if ((await import("./fantasy-sports")).isDailySport(lg?.sport)) return null;
  return capRules(meta.rules);
}

async function loadCtx(leagueId: string, rules: CapRules): Promise<Ctx> {
  const db = await admin();
  const [{ assertDynasty, getSeasonStage }, { getLeagueSettings }, { isSuperflexSlots }, { valuePrices }] = await Promise.all([
    import("./dynasty.server"), import("./engine.server"), import("./league-settings"), import("./contracts"),
  ]);
  const [dm, stage, settings, { data: teams }, roster, contracts, meta] = await Promise.all([
    assertDynasty(leagueId),
    getSeasonStage(leagueId).catch(() => "in_season"),
    getLeagueSettings(leagueId),
    db.from("teams_v2").select("id, name, logo_url, owner_user_id").eq("league_id", leagueId).order("draft_slot"),
    pages<Ctx["roster"][number]>((a, b) => db.from("roster_spots").select("team_id, player_id, acquisition, acquired_at").eq("league_id", leagueId).order("player_id").range(a, b)),
    pages<ContractRow>((a, b) => db.from("player_contracts").select("id, team_id, player_id, salary, years_remaining, status, dead_cap, signed_season").eq("league_id", leagueId).order("player_id").range(a, b)),
    loadMeta(db, leagueId),
  ]);
  const ids = [...new Set([...roster.map((r) => r.player_id), ...contracts.map((c) => c.player_id)])];
  const players = new Map<string, { name: string; position: string; nflTeam: string; age: number | null }>();
  const vals = new Map<string, { value: number; sf: number }>();
  for (let i = 0; i < ids.length; i += 300) {
    const chunk = ids.slice(i, i + 300);
    const [{ data: ps }, { data: vs }] = await Promise.all([
      db.from("nfl_players").select("id, full_name, position, nfl_team, age").in("id", chunk).limit(300),
      db.from("dynasty_values").select("player_id, value, sf_value").in("player_id", chunk).limit(300),
    ]);
    for (const p of ps ?? []) players.set(String(p.id), { name: p.full_name ?? "Player", position: String(p.position ?? "").split("/")[0] ?? "", nflTeam: p.nfl_team ?? "", age: p.age ?? null });
    for (const v of vs ?? []) vals.set(String(v.player_id), { value: Number(v.value) || 0, sf: Number(v.sf_value) || 0 });
  }
  const superflex = isSuperflexSlots(settings.slots);
  const rostered = [...new Set(roster.map((r) => r.player_id))];
  const prices = valuePrices(rostered.map((id) => ({ id, value: superflex ? vals.get(id)?.sf ?? vals.get(id)?.value ?? 0 : vals.get(id)?.value ?? 0 })), rules, (teams ?? []).length || 1);
  return { leagueId, season: dm.season, stage: String(stage), rules, superflex, teams: (teams ?? []) as Ctx["teams"], roster, contracts, players, prices, meta };
}

/** The price for a player not in the league's rosters (e.g. a re-sign after he was dropped): priced against today's rosters. */
function priceOf(ctx: Ctx, playerId: string) {
  return ctx.prices.get(playerId) ?? ctx.rules.minSalary;
}

/**
 * Bring contracts in line with the rosters (see the file comment). Returns the fresh context.
 * Writes only what changed; safe to run any number of times.
 */
export async function syncContracts(leagueId: string, rules?: CapRules | null): Promise<Ctx | null> {
  const r = rules ?? (await contractRules(leagueId));
  if (!r) return null;
  const ctx = await loadCtx(leagueId, r);
  const db = await admin();
  const { yearsForAge, rookieSalary, waiverSalary, deadMoney } = await import("./contracts");
  const byPlayer = new Map(ctx.contracts.map((c) => [c.player_id, c]));
  const onRoster = new Map(ctx.roster.map((s) => [s.player_id, s]));
  const live = (c: ContractRow | undefined) => Boolean(c && (c.status === "active" || c.status === "expiring"));
  let metaChanged = false;
  const now = new Date().toISOString();

  const release = async (c: ContractRow) => {
    const dead = c.status === "active" ? deadMoney(Number(c.salary), c.years_remaining, r) : 0;
    await db.from("player_contracts").update({ status: "released", dead_cap: dead, years_remaining: 0, updated_at: now }).eq("id", c.id);
    if (dead > 0) { ctx.meta.ledger.push({ teamId: c.team_id, playerId: c.player_id, name: ctx.players.get(c.player_id)?.name ?? "Player", amount: dead, season: ctx.season }); metaChanged = true; }
    c.status = "released"; c.years_remaining = 0; c.dead_cap = dead;
  };

  // 1. Contracts whose player left the roster, or changed teams without a trade: released.
  for (const c of ctx.contracts) {
    if (!live(c)) continue;
    const spot = onRoster.get(c.player_id);
    if (!spot) { await release(c); continue; }
    if (spot.team_id !== c.team_id) {
      if (["trade", "commissioner", "expansion"].includes(spot.acquisition)) {
        await db.from("player_contracts").update({ team_id: spot.team_id, updated_at: now }).eq("id", c.id);
        c.team_id = spot.team_id;
      } else await release(c);
    }
  }

  // 2. Rostered players without a live contract: a new one, priced by how he got here.
  const need = ctx.roster.filter((s) => !live(byPlayer.get(s.player_id)));
  if (need.length) {
    const ids = need.map((s) => s.player_id);
    const [{ data: drafts }, claims] = await Promise.all([
      db.from("drafts").select("id, kind").eq("league_id", leagueId).limit(50),
      pages<{ team_id: string; player_key: string; bid: number; created_at: string }>((a, b) => db.from("league_waiver_claims").select("team_id, player_key, bid, created_at").eq("league_id", leagueId).in("player_key", ids.slice(0, 500)).order("created_at", { ascending: false }).range(a, b)),
    ]);
    const kindOf = new Map(((drafts ?? []) as { id: string; kind: string }[]).map((d) => [d.id, d.kind]));
    const picks = ids.length ? (await db.from("draft_picks_v2").select("draft_id, team_id, player_id, overall_pick, price").eq("league_id", leagueId).in("player_id", ids.slice(0, 500)).limit(1000)).data ?? [] : [];
    const teams = ctx.teams.length || 1;
    const rows: Record<string, unknown>[] = [];
    for (const s of need) {
      const age = ctx.players.get(s.player_id)?.age ?? null;
      let kind: ContractKind = "value", salary = priceOf(ctx, s.player_id), years = yearsForAge(age, r);
      if (s.acquisition === "draft") {
        const mine = (picks as { draft_id: string; team_id: string; player_id: string; overall_pick: number; price: number | null }[]).filter((p) => p.player_id === s.player_id && p.team_id === s.team_id);
        const rookie = mine.find((p) => kindOf.get(p.draft_id) === "rookie");
        const auction = mine.find((p) => p.price != null && kindOf.get(p.draft_id) !== "rookie");
        if (rookie) { kind = "rookie"; salary = rookieSalary(rookie.overall_pick, teams, r); years = r.rookieYears; }
        else if (auction) { kind = "auction"; salary = Math.max(r.minSalary, Math.round(Number(auction.price) || 0)); }
      } else if (s.acquisition === "waiver") {
        const won = claims.find((c) => c.player_key === s.player_id && c.team_id === s.team_id);
        kind = "waiver"; salary = waiverSalary(won?.bid, r); years = 1;
      } else if (s.acquisition === "free_agent") {
        kind = "free_agent"; salary = r.minSalary; years = 1;
      }
      rows.push({ league_id: leagueId, team_id: s.team_id, player_id: s.player_id, salary, years_remaining: years, status: "active", dead_cap: 0, signed_season: ctx.season, updated_at: now });
      ctx.meta.kinds[s.player_id] = kind; metaChanged = true;
    }
    for (let i = 0; i < rows.length; i += 200) await db.from("player_contracts").upsert(rows.slice(i, i + 200), { onConflict: "league_id,player_id" });
    // Re-read so ids and values are exact.
    ctx.contracts = await pages<ContractRow>((a, b) => db.from("player_contracts").select("id, team_id, player_id, salary, years_remaining, status, dead_cap, signed_season").eq("league_id", leagueId).order("player_id").range(a, b));
  }
  if (metaChanged) await saveMeta(db, leagueId, ctx.meta);
  return ctx;
}

/** A team's cap this season. */
export function teamCap(ctx: Ctx, teamId: string) {
  const mine = ctx.contracts.filter((c) => c.team_id === teamId && (c.status === "active" || c.status === "expiring"));
  const dead = ctx.meta.ledger.filter((l) => l.teamId === teamId && l.season === ctx.season).reduce((s, l) => s + l.amount, 0);
  const salaries = mine.filter((c) => c.status === "active").reduce((s, c) => s + Number(c.salary), 0);
  const used = salaries + dead;
  return { contracts: mine, salaries, dead, used, room: ctx.rules.cap - used };
}

/**
 * Hard cap for an add. `salary` is what the new player will cost (his bid on a claim, the minimum
 * otherwise); `leaving` are players dropped in the same move (their salary comes off, their dead money goes on).
 */
export async function assertAddFits(leagueId: string, teamId: string, salary: number | null, leaving: (string | null | undefined)[] = []) {
  const r = await contractRules(leagueId);
  if (!r) return;
  const ctx = (await syncContracts(leagueId, r))!;
  const { capProblem, deadMoney } = await import("./contracts");
  const cap = teamCap(ctx, teamId);
  const gone = new Set(leaving.filter(Boolean) as string[]);
  let after = cap.used + Math.max(r.minSalary, Math.round(Number(salary ?? r.minSalary)));
  for (const c of cap.contracts) if (gone.has(c.player_id) && c.status === "active") after += deadMoney(Number(c.salary), c.years_remaining, r) - Number(c.salary);
  const why = capProblem("You", cap.used, after, r);
  if (why) throw new Error(why);
}

/** Hard cap for a trade: no team may end over the cap with more salary than it started with. */
export async function assertTradeCap(leagueId: string, moves: { kind: string; id: string; from: string; to: string }[]) {
  const players = moves.filter((m) => m.kind === "player");
  if (!players.length) return;
  const r = await contractRules(leagueId);
  if (!r) return;
  const ctx = (await syncContracts(leagueId, r))!;
  const { capProblem } = await import("./contracts");
  const salaryOf = new Map(ctx.contracts.filter((c) => c.status === "active").map((c) => [c.player_id, Number(c.salary)]));
  const teams = [...new Set(players.flatMap((m) => [m.from, m.to]))];
  for (const t of teams) {
    const before = teamCap(ctx, t).used;
    const after = before - players.filter((m) => m.from === t).reduce((s, m) => s + (salaryOf.get(m.id) ?? 0), 0) + players.filter((m) => m.to === t).reduce((s, m) => s + (salaryOf.get(m.id) ?? 0), 0);
    const why = capProblem(ctx.teams.find((x) => x.id === t)?.name ?? "A team", before, after, r, false);
    if (why) throw new Error(`${why} Contracts move with players in trades.`);
  }
}

/** Everything the cap screen shows. Any member can see any team's books. */
export async function capSheet(leagueId: string, teamId: string | null) {
  const r = await contractRules(leagueId);
  if (!r) return { enabled: false as const };
  const ctx = (await syncContracts(leagueId, r))!;
  const { resignPrice, tagPrice, KIND_LABEL } = await import("./contracts");
  const offseason = ctx.stage !== "in_season";
  const posPrices = new Map<string, number[]>();
  for (const [id, price] of ctx.prices) { const pos = ctx.players.get(id)?.position ?? ""; posPrices.set(pos, [...(posPrices.get(pos) ?? []), price]); }
  const tagsThisYear = ctx.meta.tags[String(ctx.season)] ?? {};
  const table = ctx.teams.map((t) => { const c = teamCap(ctx, t.id); return { teamId: t.id, name: t.name, logo: t.logo_url, used: c.used, dead: c.dead, room: c.room, players: c.contracts.length, expiring: c.contracts.filter((x) => x.status === "expiring").length }; })
    .sort((a, b) => b.room - a.room);
  const team = teamId ? ctx.teams.find((t) => t.id === teamId) ?? null : null;
  const cap = team ? teamCap(ctx, team.id) : null;
  const rows = (cap?.contracts ?? []).map((c) => {
    const p = ctx.players.get(c.player_id);
    const resign = resignPrice(priceOf(ctx, c.player_id), r);
    const kind = ctx.meta.kinds[c.player_id] ?? "value";
    return {
      playerId: c.player_id, name: p?.name ?? "Player", position: p?.position ?? "", nflTeam: p?.nflTeam ?? "", age: p?.age ?? null,
      salary: Number(c.salary), years: c.years_remaining, status: c.status, kind, kindLabel: KIND_LABEL[kind] ?? "Contract",
      resign: c.status === "expiring" ? { price: resign, lastSalary: Number(c.salary), maxYears: r.maxYears } : null,
      tag: c.status === "expiring" && r.franchiseTag ? { price: tagPrice(posPrices.get(p?.position ?? "") ?? [], resign, r) } : null,
    };
  }).sort((a, b) => (a.status === "expiring" ? -1 : 0) - (b.status === "expiring" ? -1 : 0) || b.salary - a.salary);
  return {
    enabled: true as const,
    season: ctx.season, offseason, rules: r,
    table,
    team: team && cap ? {
      teamId: team.id, name: team.name, used: cap.used, salaries: cap.salaries, dead: cap.dead, room: cap.room,
      deadLines: ctx.meta.ledger.filter((l) => l.teamId === team.id && l.season === ctx.season).map((l) => ({ name: l.name, amount: l.amount })),
      tagUsed: Boolean(tagsThisYear[team.id]),
      rows,
    } : null,
  };
}

async function expiringOf(ctx: Ctx, teamId: string, playerId: string) {
  const c = ctx.contracts.find((x) => x.player_id === playerId && x.team_id === teamId);
  if (!c || c.status !== "expiring") throw new Error("Only expiring contracts can be re-signed or tagged.");
  if (ctx.stage === "in_season") throw new Error("Contracts are re-signed in the offseason.");
  return c;
}

/** Re-sign an expiring player for 1 to maxYears at his price now (contracts.ts resignPrice). */
export async function resignPlayer(leagueId: string, teamId: string, playerId: string, years: number) {
  const r = await contractRules(leagueId);
  if (!r) throw new Error("Contracts are off in this league.");
  const ctx = (await syncContracts(leagueId, r))!;
  const c = await expiringOf(ctx, teamId, playerId);
  const { resignPrice, capProblem } = await import("./contracts");
  const price = resignPrice(priceOf(ctx, playerId), r);
  const cap = teamCap(ctx, teamId);
  const why = capProblem("You", cap.used, cap.used + price, r);
  if (why) throw new Error(why);
  const y = Math.max(1, Math.min(r.maxYears, Math.floor(years) || 1));
  const db = await admin();
  await db.from("player_contracts").update({ salary: price, years_remaining: y, status: "active", signed_season: ctx.season, updated_at: new Date().toISOString() }).eq("id", c.id);
  ctx.meta.kinds[playerId] = "resign";
  await saveMeta(db, leagueId, ctx.meta);
  return { salary: price, years: y };
}

/** Franchise tag: one per team per offseason, 1 season, the top-5 price at his position. */
export async function tagPlayer(leagueId: string, teamId: string, playerId: string) {
  const r = await contractRules(leagueId);
  if (!r) throw new Error("Contracts are off in this league.");
  if (!r.franchiseTag) throw new Error("This league doesn't use the franchise tag.");
  const ctx = (await syncContracts(leagueId, r))!;
  const c = await expiringOf(ctx, teamId, playerId);
  const tags = ctx.meta.tags[String(ctx.season)] ?? {};
  if (tags[teamId]) throw new Error("You've already used your franchise tag this offseason.");
  const { resignPrice, tagPrice, capProblem } = await import("./contracts");
  const pos = ctx.players.get(playerId)?.position ?? "";
  const posPrices = [...ctx.prices].filter(([id]) => ctx.players.get(id)?.position === pos).map(([, p]) => p);
  const price = tagPrice(posPrices, resignPrice(priceOf(ctx, playerId), r), r);
  const cap = teamCap(ctx, teamId);
  const why = capProblem("You", cap.used, cap.used + price, r);
  if (why) throw new Error(why);
  const db = await admin();
  await db.from("player_contracts").update({ salary: price, years_remaining: 1, status: "active", signed_season: ctx.season, updated_at: new Date().toISOString() }).eq("id", c.id);
  ctx.meta.kinds[playerId] = "tag";
  ctx.meta.tags[String(ctx.season)] = { ...tags, [teamId]: playerId };
  await saveMeta(db, leagueId, ctx.meta);
  return { salary: price, years: 1 };
}

/** Let an expiring player go: he's dropped to the player pool with no dead money. */
export async function letWalk(leagueId: string, teamId: string, playerId: string, userId: string) {
  const r = await contractRules(leagueId);
  if (!r) throw new Error("Contracts are off in this league.");
  const ctx = (await syncContracts(leagueId, r))!;
  await expiringOf(ctx, teamId, playerId);
  const { addDropPlayer } = await import("./transactions.server");
  await addDropPlayer({ leagueId, teamId, userId, dropPlayerId: playerId, byCommish: true });
  await syncContracts(leagueId, r);
  return { ok: true };
}

/** Commissioner fix: set any contract's salary and years. */
export async function commishSetContract(leagueId: string, playerId: string, salary: number, years: number) {
  const r = await contractRules(leagueId);
  if (!r) throw new Error("Contracts are off in this league.");
  const ctx = (await syncContracts(leagueId, r))!;
  const c = ctx.contracts.find((x) => x.player_id === playerId && (x.status === "active" || x.status === "expiring"));
  if (!c) throw new Error("He doesn't have a contract right now.");
  const db = await admin();
  const y = Math.max(0, Math.min(r.maxYears, Math.floor(years)));
  await db.from("player_contracts").update({ salary: Math.max(0, Math.round(salary)), years_remaining: y, status: y === 0 ? "expiring" : "active", updated_at: new Date().toISOString() }).eq("id", c.id);
  ctx.meta.kinds[playerId] = "commish";
  await saveMeta(db, leagueId, ctx.meta);
  return { ok: true };
}

/** When the rookie draft starts, every expiring player nobody decided on walks. */
export async function expireUndecided(leagueId: string) {
  const r = await contractRules(leagueId);
  if (!r) return { walked: 0 };
  const ctx = (await syncContracts(leagueId, r))!;
  const left = ctx.contracts.filter((c) => c.status === "expiring");
  if (!left.length) return { walked: 0 };
  const { addDropPlayer } = await import("./transactions.server");
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("created_by").eq("id", leagueId).maybeSingle();
  let walked = 0;
  for (const c of left) {
    const owner = ctx.teams.find((t) => t.id === c.team_id)?.owner_user_id ?? lg?.created_by ?? null;
    if (!owner) continue;
    await addDropPlayer({ leagueId, teamId: c.team_id, userId: owner, dropPlayerId: c.player_id, byCommish: true }).then(() => { walked++; }, () => null);
  }
  await syncContracts(leagueId, r);
  return { walked };
}

/** At rollover: dead money from last season is gone (it lived on last season's ledger); tell managers what's expiring. */
export async function notifyExpiring(leagueId: string) {
  const r = await contractRules(leagueId);
  if (!r) return;
  const ctx = (await syncContracts(leagueId, r))!;
  const { notify } = await import("./notify.server");
  for (const t of ctx.teams) {
    const n = ctx.contracts.filter((c) => c.team_id === t.id && c.status === "expiring").length;
    if (!n || !t.owner_user_id) continue;
    await notify([t.owner_user_id], "roster_moves", {
      title: `${n} contract${n === 1 ? "" : "s"} expiring`,
      body: `Re-sign, tag or let ${n === 1 ? "him" : "them"} go before the rookie draft starts. Anyone you don't decide on walks.`,
      path: "/dynasty?tab=cap",
    }).catch(() => null);
  }
}
