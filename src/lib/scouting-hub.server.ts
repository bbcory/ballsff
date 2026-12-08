/**
 * Scouting hub Phase 3: one read for the My Picks and Teams screens. It joins things that
 * already exist and are cached by their owners: the league's rookie mock (who goes where),
 * the Rookie Board (rookie-fit: who suits this manager), pick values, and each roster's rooms.
 */
import type { Incumbent } from "./pro-draft";
import type { FitPos, RoomRead, FitTag } from "./rookie-fit";

export interface HubTarget { id: string; name: string; pos: string; school: string; rank: number; tag: FitTag; letter: string | null; headshot: string | null; mockPick: number | null; mockTeam: string | null; why: string | null }
export interface HubMyPick {
  pickId: string; label: string; final: boolean; round: number;
  /** Team the pick came from, when it was traded for. */
  from: string | null;
  /** Place among every pick of this class by value (1 = most valuable). */
  value: { place: number; of: number } | null;
  /** The public 1 to 99 Value Grade and its tier name, on the same scale as players in a dynasty trade. */
  grade: { n: number; tier: string } | null;
  /** Who the league mock has going here. `prospectId` opens his page when he is in Prospects. */
  mock: { name: string; pos: string; prospectId: string | null; fillsNeed: boolean; headshot: string | null; school: string; nflTeam: string | null; nflPick: number | null; landing: string; letter: string | null } | null;
  targets: HubTarget[];
}
export interface HubTeam {
  teamId: string; name: string; mine: boolean;
  picks: { label: string; mock: string | null }[];
  needs: string[];
  rooms: Record<FitPos, RoomRead>;
  /** Average age of the starting-level players the rooms count. */
  age: number | null;
}
export interface HubOrderPick { pickId: string; label: string; round: number; teamId: string; teamName: string; mine: boolean }
export interface HubLeague {
  year: number | null; mine: HubMyPick[]; away: { label: string; to: string }[]; teams: HubTeam[];
  /** The whole rookie draft in pick order, for the mock runs on the phone (rookie-mock-sim). */
  order: HubOrderPick[];
  /** Team id → position → how much that team leans toward it (rookie-fit teamMults). */
  lean: Record<string, Record<string, number>>;
}

export async function hubLeague(leagueId: string, userId: string): Promise<HubLeague> {
  const [{ draftLeagueContext, teamRosters }, { leagueRookieMock }, { rookieFit }, { listPickAssets }, { rosterRooms, teamMults }, { pickTargets, valuePlace }] = await Promise.all([
    import("./pro-draft.server"), import("./scouting.server"), import("./rookie-fit.server"), import("./dynasty.server"), import("./rookie-fit"), import("./scouting-hub"),
  ]);
  const [ctx, mock, fit, assets, rosters] = await Promise.all([
    draftLeagueContext(leagueId, userId),
    leagueRookieMock(leagueId, userId),
    rookieFit(leagueId, userId),
    listPickAssets(leagueId).catch(() => []),
    teamRosters("nfl").catch(() => new Map<string, Incumbent[]>()),
  ]);
  // Picks are priced from the same dynasty market as players (dynasty.server pickCurves), so a
  // pick's Value Grade is its value against the most valuable player in that market, in this
  // league's format.
  const [{ dynastyValueMap }, { tradeValueGrade, valueGradeTier }] = await Promise.all([import("./dynasty.server"), import("./trade-scale")]);
  const market = await dynastyValueMap().catch(() => new Map<string, { value: number; sf: number }>());
  let top = 0;
  for (const v of market.values()) top = Math.max(top, Number(fit.rules.superflex ? v.sf : v.value) || 0);
  const pickValue = new Map((assets as { id: string; value: number }[]).map((a) => [a.id, Number(a.value) || 0] as const));
  const gradeOf = (pickId: string) => { const v = pickValue.get(pickId) ?? 0; if (!(v > 0) || !(top > 0)) return null; const n = tradeValueGrade(v, top); return { n, tier: valueGradeTier(n) }; };
  const name = (id: string) => ctx.teams.find((t) => t.id === id)?.name ?? "Another team";
  const classValues = (assets as { id: string; season: number; used: boolean; value: number }[]).filter((a) => !a.used && a.season === ctx.nextClass).map((a) => ({ id: a.id, value: Number(a.value) || 0 }));
  const order = mock.picks.map((p) => ({ pickId: p.pickId, rookieId: p.rookie?.id ?? null }));
  const byEspn = new Map(fit.rows.flatMap((r) => (r.espnId ? [[r.espnId, r] as const] : [])));

  const mine: HubMyPick[] = mock.picks.filter((p) => p.mine).map((p) => ({
    pickId: p.pickId, label: p.label, final: p.final, round: p.round,
    from: p.traded ? p.originalTeamName : null,
    value: valuePlace(classValues, p.pickId),
    grade: gradeOf(p.pickId),
    mock: p.rookie ? { name: p.rookie.name, pos: p.rookie.pos, prospectId: (p.rookie.id ? byEspn.get(p.rookie.id)?.id : null) ?? null, fillsNeed: p.fillsNeed, headshot: p.rookie.headshot, school: p.rookie.school, nflTeam: p.rookie.nflTeam, nflPick: p.rookie.nflPick, landing: p.rookie.landing, letter: (p.rookie.id ? byEspn.get(p.rookie.id)?.letter : null) ?? null } : null,
    // Targets need a slot (the mock only reaches picks whose slot is known or projected).
    targets: p.slot != null ? pickTargets(order, p.pickId, fit.rows).map((r) => ({ id: r.id, name: r.name, pos: r.pos, school: r.school, rank: r.rank.mine, tag: r.tag, letter: r.letter, headshot: r.headshot, mockPick: r.mockPick, mockTeam: r.mockTeam, why: r.why.mine[0]?.text ?? r.why.league[0]?.text ?? null })) : [],
  }));
  const away = ctx.myTeamId
    ? ctx.picks.filter((p) => p.originalTeamId === ctx.myTeamId && p.teamId !== ctx.myTeamId).map((p) => ({ label: p.slot != null ? `${p.round}.${String(p.slot).padStart(2, "0")}` : `Round ${p.round}`, to: name(p.teamId) }))
    : [];

  const all = [...rosters.values()].flat();
  const firstPick = new Map<string, number>();
  mock.picks.forEach((p, i) => { if (!firstPick.has(p.teamId)) firstPick.set(p.teamId, i); });
  const teams: HubTeam[] = ctx.teams.map((t) => {
    const rooms = rosterRooms(all.filter((pl) => ctx.owners[pl.id] === t.id), fit.rules);
    const ages = Object.values(rooms).map((r) => r.age).filter((a): a is number => a != null);
    return {
      teamId: t.id, name: t.name, mine: t.id === ctx.myTeamId,
      picks: mock.picks.filter((p) => p.teamId === t.id).map((p) => ({ label: p.label, mock: p.rookie ? `${p.rookie.name}, ${p.rookie.pos}` : null })),
      needs: Object.values(rooms).filter((r) => r.state === "thin").map((r) => r.pos),
      rooms,
      age: ages.length ? Math.round((ages.reduce((s, a) => s + a, 0) / ages.length) * 10) / 10 : null,
    };
  }).sort((a, b) => (firstPick.get(a.teamId) ?? 999) - (firstPick.get(b.teamId) ?? 999) || a.name.localeCompare(b.name));
  const lean: Record<string, Record<string, number>> = {};
  for (const t of teams) { const m = teamMults(t.rooms); lean[t.teamId] = { QB: m.QB.mult, RB: m.RB.mult, WR: m.WR.mult, TE: m.TE.mult }; }
  const draft = mock.picks.map((p) => ({ pickId: p.pickId, label: p.label, round: p.round, teamId: p.teamId, teamName: p.teamName, mine: p.mine }));
  return { year: ctx.nextClass, mine, away, teams, order: draft, lean };
}
