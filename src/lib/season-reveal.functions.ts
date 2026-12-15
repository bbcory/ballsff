import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { MySpot, RevealData, RevealTeam } from "./season-reveal";

/** Seeding is started by the first member to check after the week rolls over, at most once a minute per league. */
const seedNudged = new Map<string, number>();

/**
 * Season reveal data (season-reveal.ts). Returns null until the regular season is final and the
 * bracket is seeded, so nobody sees a half-settled order. A site admin can ask for a preview at any
 * time: it shows today's projected order and field, marked as a preview, and is never saved as seen.
 * Football leagues only (daily sports run their own playoffs).
 */
export const getSeasonReveal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; preview?: boolean }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40), preview: d?.preview === true }))
  .handler(async ({ data, context }): Promise<RevealData | { pending: true } | null> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: member } = await db.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) return null;
    let preview = false;
    if (data.preview) {
      const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
      preview = Boolean(isAdmin);
    }
    const { data: league } = await db.from("leagues").select("name, sport, league_format").eq("id", data.leagueId).maybeSingle();
    if (!league || (league.sport ?? "nfl") !== "nfl" || league.league_format === "playoff") return null;

    const lineup = await import("./lineup.server");
    const playoffs = await import("./playoffs.server");
    // Cheap checks first: most of the year this answers null without loading anything heavy.
    const [{ week: nowWeek }, regular, cfg] = await Promise.all([lineup.currentWeek(), lineup.leagueWeeks(data.leagueId), playoffs.playoffConfig(data.leagueId)]);
    const lastPlayoffWeek = Math.max(regular + 1, ...cfg.weeks);
    if (!preview && (nowWeek <= regular || nowWeek > lastPlayoffWeek)) return null;
    let po = await playoffs.getPlayoffs(data.leagueId).catch(() => null);
    // Right after midnight the seeding job may not have run yet (it runs every 5 minutes). Run it now so the
    // reveal starts at 12, not up to 5 minutes later. Same function the job runs; it does nothing twice.
    if (!(po?.seeds ?? []).some((x) => x.bracket === "championship") && nowWeek > regular && Date.now() - (seedNudged.get(data.leagueId) ?? 0) > 60_000) {
      seedNudged.set(data.leagueId, Date.now());
      await playoffs.maintainPlayoffs(data.leagueId).catch(() => null);
      po = await playoffs.getPlayoffs(data.leagueId).catch(() => null);
    }
    const season = po?.season ?? (await lineup.currentWeek()).season;
    const champ = (po?.seeds ?? []).filter((s) => s.bracket === "championship").sort((a, b) => a.seed - b.seed);
    const seeded = champ.length > 0;
    // Season over but not ready yet (bracket still seeding, race numbers still adding up): ask again soon.
    if (!preview && !seeded) return { pending: true };

    // Dynasty: the Race to the 1.01 (pickRace answers enabled: false for every other kind of league).
    const race = await (await import("./dynasty.server")).pickRace(data.leagueId).catch(() => null);
    const raceOn = Boolean(race && race.enabled);
    const decided = raceOn && Boolean((race as { decided?: boolean }).decided);
    const building = raceOn && Boolean((race as { building?: boolean }).building);

    const { revealReady } = await import("./season-reveal");
    if (!preview && !revealReady({ nowWeek, regular, lastPlayoffWeek, seeded, dynasty: raceOn, raceDecided: decided, raceBuilding: building })) return { pending: true };
    const { standings } = await lineup.getStandings(data.leagueId);

    const pickLabel = (n: number) => `1.${String(n).padStart(2, "0")}`;
    type Row = { id: string; name: string; logo_url: string | null; wins: number; losses: number; ties: number; pointsFor: number };
    const rows = standings as unknown as Row[];
    const byId = new Map(rows.map((t) => [t.id, t]));
    const rec = (t: Row | undefined) => (t ? `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}` : "");
    const pf = (t: Row | undefined) => (t ? t.pointsFor.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "");
    const asTeam = (id: string): RevealTeam => {
      const t = byId.get(id);
      return { teamId: id, name: t?.name ?? "Team", logo: t?.logo_url ?? null, record: rec(t), value: `${pf(t)} pts` };
    };
    // The field: the seeds once set; in a preview before seeding, the standings' top spots.
    const fieldIds = seeded ? champ.map((s) => String(s.teamId)) : rows.slice(0, cfg.teams).map((t) => t.id);
    const field = fieldIds.map((id, i) => ({ ...asTeam(id), seed: i + 1 }));
    const outId = rows.map((t) => t.id).find((id) => !fieldIds.includes(id)) ?? null;

    let raceOut: RevealData["race"] = null;
    if (raceOn && race && race.enabled) {
      const r = race as unknown as { rule: string; basis: string; race: { teamId: string; name: string; logo: string | null; record: string; value: string; pick: number }[]; classSeason?: number };
      // Only rules where the regular season settles the 1.01. A lottery is drawn later and a consolation
      // bracket is played in the playoff weeks, so those leagues get the playoff field only.
      const settles = r.rule === "max_pf" || r.rule === "points" || r.rule === "reverse";
      const unit = r.rule === "max_pf" ? " max potential pts" : r.rule === "points" ? " pts" : "";
      const rowsR = settles ? r.race.map((x) => ({ teamId: x.teamId, name: x.name, logo: x.logo, record: x.record, value: x.value === x.record ? "" : `${x.value}${unit}`, pick: x.pick })) : [];
      const a = rowsR[0], b = rowsR[1];
      const raw = (id?: string) => Number(String(r.race.find((x) => x.teamId === id)?.value ?? "").replace(/,/g, ""));
      const margin = a && b && unit && Number.isFinite(raw(a.teamId)) && Number.isFinite(raw(b.teamId)) ? Math.abs(raw(b.teamId) - raw(a.teamId)).toFixed(1) : null;
      raceOut = rowsR.length ? { basis: r.basis, rows: rowsR, margin, draftSeason: r.classSeason ?? season + 1 } : null;
    }
    // The viewer's own spot.
    const managed = await (await import("./team-access.server")).managedTeamIds(context.userId, data.leagueId).catch(() => [] as string[]);
    const myTeamId = managed.find((id) => byId.has(id)) ?? null;
    let mine: MySpot | null = null;
    let recap = false;
    if (myTeamId) {
      const me = asTeam(myTeamId);
      const { buildBracketView, playoffSituation } = await import("./playoff-mode");
      const seedsIn = (po?.seeds ?? []).map((x) => ({ teamId: x.teamId, seed: x.seed, bracket: x.bracket }));
      const view = buildBracketView({
        seeds: seedsIn, weeks: po?.playoffWeeks ?? cfg.weeks, nowWeek,
        games: (po?.games ?? []).map((g) => ({ week: g.week, round: g.round, final: g.final, home: { id: g.home.id, seed: g.home.seed, points: g.home.points }, away: { id: g.away.id, seed: g.away.seed, points: g.away.points } })),
      });
      const sit = seeded ? playoffSituation(view, { myTeamId, nowWeek, regularWeeks: regular, seeds: seedsIn }) : null;
      const myField = field.find((t) => t.teamId === myTeamId);
      const myPick = raceOut?.rows.find((r) => r.teamId === myTeamId);
      if (sit && (sit.myStatus === "eliminated" || sit.myStatus === "missed")) recap = true;
      if (myField && sit && sit.myStatus !== "eliminated") {
        const oppId = sit.opponent?.teamId ?? null;
        const opp = oppId ? field.find((t) => t.teamId === oppId) ?? { ...asTeam(oppId), seed: sit.opponent?.seed ?? 0 } : null;
        const bye = sit.myStatus === "bye";
        const oppRow = oppId ? byId.get(oppId) : undefined;
        const meRow = byId.get(myTeamId);
        const edge = opp && meRow && oppRow
          ? (meRow.pointsFor >= oppRow.pointsFor ? `You outscored them by ${(meRow.pointsFor - oppRow.pointsFor).toFixed(1)} on the season.` : `They outscored you by ${(oppRow.pointsFor - meRow.pointsFor).toFixed(1)} on the season.`)
          : "";
        mine = {
          kind: "field", team: me, seed: myField.seed, week: sit.myGame?.week ?? (po?.playoffWeeks ?? cfg.weeks)[0] ?? null,
          opponent: opp, bye,
          note: bye ? (sit.stakes ?? "First-round bye.") : [sit.stakes, edge].filter(Boolean).join(" "),
        };
      } else if (myPick && raceOut) {
        const above = raceOut.rows.find((r) => r.pick === myPick.pick - 1);
        const below = raceOut.rows.find((r) => r.pick === myPick.pick + 1);
        const raw = (id?: string) => Number(String(race && race.enabled ? (race as unknown as { race: { teamId: string; value: string }[] }).race.find((x) => x.teamId === id)?.value ?? "" : "").replace(/,/g, ""));
        const gap = (o?: { teamId: string }) => (o && Number.isFinite(raw(o.teamId)) && Number.isFinite(raw(myTeamId)) ? Math.abs(raw(o.teamId) - raw(myTeamId)).toFixed(1) : null);
        const notes = [
          myPick.pick === 1 ? "First pick in the rookie draft. The whole class is yours to choose from." : `${myPick.pick - 1} team${myPick.pick === 2 ? "" : "s"} pick before you in round 1.`,
          above && gap(above) ? `${gap(above)} points from the ${pickLabel(above.pick)}.` : null,
          below && gap(below) ? `${gap(below)} points ahead of the ${pickLabel(below.pick)}.` : null,
        ].filter(Boolean);
        mine = { kind: "pick", team: me, pick: myPick.pick, draftSeason: raceOut.draftSeason, note: notes.join(" ") };
      } else if (!myField) {
        mine = { kind: "out", team: me, note: "You missed the playoff field. Your season recap is ready." };
      } else if (sit?.myStatus === "eliminated") {
        mine = { kind: "out", team: me, note: `Your run ended in the ${sit.eliminatedIn ?? "playoffs"}. Your season recap is ready.` };
      }
    }

    return {
      mine,
      recap,
      key: `${data.leagueId}:${season}`,
      leagueName: league.name ?? "Your league",
      season,
      race: raceOut,
      field,
      firstOut: outId ? asTeam(outId) : null,
      preview,
    };
  });
