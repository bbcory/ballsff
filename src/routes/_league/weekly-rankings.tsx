import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { collegeSlateQuery, mlbClosersQuery, weeklyRankingsFor } from "@/lib/weekly-rankings.functions";
import { useActiveLeague } from "@/lib/active-league";
import { useOpenPlayer } from "@/lib/player-sheet";
import { PageHeader } from "@/components/league/page-header";
import { InjuryTag } from "@/components/league/injury-tag";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { Button } from "@/components/ui/button";
import { leagueBundleQuery, playerPoolQuery } from "@/lib/engine-queries";
import { rosterAddDrop } from "@/lib/engine.functions";
import { setPendingAdd } from "@/lib/pending-add";
import { logAction } from "@/lib/activity";
import { ApprovedRankings } from "@/components/creator/approved-rankings";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/weekly-rankings")({
  head: () => ({
    meta: [
      { title: "Weekly Player Rankings — BB Sports" },
      { name: "description", content: "This week's full position rankings with projections, matchup grades and a quick outlook for every player, kickers and defenses included." },
      { property: "og:title", content: "Weekly Player Rankings — BB Sports" },
      { property: "og:description", content: "Full weekly rankings by position with projections and matchup grades." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WeeklyRankingsPage,
});

const NFL_POS = ["QB", "RB", "WR", "TE", "K", "DEF"];
const NBA_POS = ["G", "F", "C"];
const NHL_POS = ["F", "D", "G"];
const MLB_POS = ["IF", "OF", "SP", "RP"];
const CFB_POS = ["QB", "RB", "WR", "TE", "TEAM"];
const LABEL: Record<string, string> = { DEF: "D/ST" };

type P = {
  player_id: string; position: string; pos_rank: number; score: number; opponent: string;
  matchup_grade: number | null; espn_pos_rank: number | null; our_proj: number | null; market_proj: number | null;
  full_name: string; nfl_team: string; headshot_url: string | null; injury_status: string;
  starts?: number;
};

function gradeInfo(g: number | null) {
  if (g == null) return { label: "—", word: "unknown", cls: "text-muted-foreground border-border" };
  if (g <= 3) return { label: g.toFixed(0), word: "easy", cls: "text-success border-success/40 bg-success/10" };
  if (g >= 8) return { label: g.toFixed(0), word: "tough", cls: "text-destructive border-destructive/40 bg-destructive/10" };
  return { label: g.toFixed(0), word: "neutral", cls: "text-foreground border-border bg-surface-2" };
}

function summary(p: P) {
  const pos = LABEL[p.position] ?? p.position;
  const g = gradeInfo(p.matchup_grade);
  const parts: string[] = [];
  const tier = p.pos_rank <= 3 ? "a top-3 play" : p.pos_rank <= 12 ? "a solid starter" : p.pos_rank <= 24 ? "a flex/streaming option" : "a deep option";
  parts.push(`${pos}${p.pos_rank} this week — ${tier}.`);
  if (p.matchup_grade != null) {
    parts.push(p.position === "DEF"
      ? `Faces ${p.opponent}, a ${g.word} matchup for a defense.`
      : `${g.word === "easy" ? "Favorable" : g.word === "tough" ? "Difficult" : "Middle-of-the-road"} matchup ${p.opponent} (${g.label}/10).`);
  } else parts.push(`Schedule: ${p.opponent}.`);
  if (p.our_proj != null && p.market_proj != null) {
    const d = p.our_proj - p.market_proj;
    if (Math.abs(d) >= 1.5) parts.push(`Our model is ${d > 0 ? "higher" : "lower"} than the market by ${Math.abs(d).toFixed(1)} pts.`);
    else parts.push("Our model and the market agree.");
  }
  if (p.espn_pos_rank != null) {
    const d = p.espn_pos_rank - p.pos_rank;
    if (d >= 4) parts.push(`Experts have him lower (${pos}${p.espn_pos_rank}) — we like him more.`.replace("him", p.position === "DEF" ? "them" : "him").replace("him", p.position === "DEF" ? "them" : "him"));
    else if (d <= -4) parts.push(`Experts rank ${p.position === "DEF" ? "them" : "him"} higher (${pos}${p.espn_pos_rank}).`);
  }
  if (/^doubt/i.test(p.injury_status)) parts.push("Listed doubtful — projected for 0 points.");
  else if (/^quest/i.test(p.injury_status)) parts.push("Listed questionable — check status before kickoff.");
  else if (p.injury_status) parts.push(`Injury: ${p.injury_status}.`);
  return parts.join(" ");
}

function WeeklyRankingsPage() {
  const { activeLeague, activeLeagueId } = useActiveLeague();
  const leagueSport = activeLeague?.sport;
  const dailySport = leagueSport === "nba" || leagueSport === "nhl" || leagueSport === "mlb" || leagueSport === "ncaaf" ? leagueSport : null;
  const isNba = !!dailySport;
  const POS = dailySport === "ncaaf" ? CFB_POS : dailySport === "nhl" ? NHL_POS : dailySport === "mlb" ? MLB_POS : isNba ? NBA_POS : NFL_POS;
  const { data, isLoading } = useQuery(weeklyRankingsFor(dailySport ?? "nfl", activeLeague?.id ?? null));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const pool = useQuery(playerPoolQuery(activeLeagueId, "ALL", ""));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const addFn = useServerFn(rosterAddDrop);
  const [picked, setPos] = useState<string>("");
  const pos = POS.includes(picked) ? picked : (POS[0] ?? "QB");
  const [open, setOpen] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const openPlayer = useOpenPlayer();
  const [twoStart, setTwoStart] = useState(false);
  const [closersOnly, setClosersOnly] = useState(false);
  const closers = useQuery({ ...mlbClosersQuery(), enabled: dailySport === "mlb" });
  const role = new Map((closers.data?.closers ?? []).map((c) => [c.id, c.role]));
  const rows = ((data?.players ?? []) as P[]).filter((p) => p.position === pos && (!twoStart || pos !== "SP" || (p.starts ?? 0) >= 2) && (!closersOnly || pos !== "RP" || role.has(p.player_id))).sort((a, b) => a.pos_rank - b.pos_rank);
  const ownerByPlayer = new Map((pool.data?.players ?? []).map((player) => [player.id, player.ownedByTeamId]));
  const teamNames = new Map((bundle.data?.teams ?? []).map((team) => [team.id, team.name]));
  const myTeamId = bundle.data?.myTeamId ?? null;

  async function addPlayer(player: P) {
    if (!activeLeagueId || !myTeamId) {
      toast.error("You do not own a team in this league yet.");
      return;
    }
    setAddingId(player.player_id);
    try {
      await addFn({ data: { leagueId: activeLeagueId, teamId: myTeamId, addPlayerId: player.player_id } });
      logAction("Player added", { player: player.full_name });
      toast.success(`${player.full_name} added to your team.`);
      await queryClient.invalidateQueries({ queryKey: ["engine"] });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not add that player.";
      if (/roster is full/i.test(message)) {
        setPendingAdd({ leagueId: activeLeagueId, playerId: player.player_id, playerName: player.full_name });
        toast.message(`Your roster is full — drop someone to add ${player.full_name}.`);
        void navigate({ to: "/roster" });
      } else {
        toast.error(message);
      }
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="space-y-3 pb-6">
      <PageHeader
        title="Weekly rankings"
        eyebrow={isNba ? (data?.startDay ? `Next 7 days · ${fmtDay(data.startDay)}–${fmtDay(data.endDay ?? "")}` : "Next 7 days") : data?.week ? `Week ${data.week} · updated ${new Date(data.publishedAt ?? "").toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : "This week"}
      />
      {!dailySport && data?.week && <ApprovedRankings season={bundle.data?.league?.season_year ?? 2026} week={data.week} kind="week" preset={Number((bundle.data?.settings?.scoring_json as Record<string, unknown> | undefined)?.['rec_te_bonus'] ?? 0)>0?"tep":Number((bundle.data?.settings?.scoring_json as Record<string, unknown> | undefined)?.['rec'] ?? 1)===0?"std":Number((bundle.data?.settings?.scoring_json as Record<string, unknown> | undefined)?.['rec'] ?? 1)===.5?"half":"ppr"}/>}
      {dailySport === "mlb" && pos === "SP" && (
        <button type="button" onClick={() => setTwoStart((v) => !v)}
          className={`min-h-9 rounded-md border px-3 text-[12px] font-bold ${twoStart ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground"}`}>
          {twoStart ? "Showing two-start pitchers" : "Show only two-start pitchers"}
        </button>
      )}
      {dailySport === "mlb" && pos === "RP" && (
        <button type="button" onClick={() => setClosersOnly((v) => !v)}
          className={`min-h-9 rounded-md border px-3 text-[12px] font-bold ${closersOnly ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground"}`}>
          {closersOnly ? "Showing closers + next in line" : "Show only closers"}
        </button>
      )}
      {dailySport === "ncaaf" && myTeamId && (
        <SaturdaySlate mine={(pool.data?.players ?? []).filter((x) => x.ownedByTeamId === myTeamId).map((x) => ({ name: x.name, team: x.nflTeam || null }))} />
      )}
      {dailySport && dailySport !== "ncaaf" && <GamesThisWeek players={(data?.players ?? []) as P[]} />}

      <div className="sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto bg-background/95 px-1 py-1 backdrop-blur">
        {POS.map((p) => (
          <button key={p} type="button" onClick={() => { setPos(p); setOpen(null); }}
            className={`min-h-9 shrink-0 rounded-md px-3 text-[12px] font-bold ${pos === p ? "bg-primary/15 text-foreground" : "text-muted-foreground"}`}>
            {LABEL[p] ?? p}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1.5rem_1fr_3rem_2.5rem_1rem] gap-2 px-2 text-[10px] font-semibold uppercase text-muted-foreground">
        <span>#</span><span>Player</span><span className="text-right">{isNba ? "Wk pts" : "Proj"}</span><span className="text-center">Mtch</span><span />
      </div>
      {data && "noGames" in data && data.noGames ? <p className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-[12px] text-muted-foreground">No games this week, so players are ranked by season value (last season until this one has enough games). Weekly rankings return with the schedule.</p> : null}
      {isLoading && <LoadingLine className="px-2 text-sm text-muted-foreground">Loading rankings…</LoadingLine>}
      {!isLoading && rows.length === 0 && <p className="px-2 text-sm text-muted-foreground">No {LABEL[pos] ?? pos} rankings yet this week.</p>}
      <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
        {rows.map((p) => {
          const g = gradeInfo(p.matchup_grade);
          const isOpen = open === p.player_id;
          const ownerId = ownerByPlayer.get(p.player_id) ?? null;
          const ownerName = ownerId ? (teamNames.get(ownerId) ?? "Rostered") : null;
          const isMine = ownerId != null && ownerId === myTeamId;
          return (
            <li key={p.player_id} className={`relative ${isMine ? MINE_ROW : ownerName ? "" : "border-l-2 border-l-success/50 bg-success/[0.04]"}`}>
              <button type="button" onClick={() => setOpen(isOpen ? null : p.player_id)}
                className="grid w-full grid-cols-[1.5rem_1fr_3rem_2.5rem_1rem] items-center gap-2 px-2 py-2 text-left">
                <span className="num text-xs font-bold text-muted-foreground">{p.pos_rank}</span>
                <span className="flex min-w-0 items-center gap-2">
                  {p.headshot_url ? <img src={p.headshot_url} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full border border-border object-cover" />
                    : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-card text-[9px] font-bold">{p.nfl_team}</span>}
                  <span className="min-w-0">
                    <span className="flex items-center gap-1"><span className="truncate text-sm font-semibold">{p.full_name}</span>{role.get(p.player_id) && <span className="rounded bg-primary/15 px-1 text-[9px] font-bold uppercase text-foreground">{role.get(p.player_id) === "closer" ? "Closer" : "Next up"}</span>}<InjuryTag status={p.injury_status} /></span>
                    <span className="block text-[10px] uppercase text-muted-foreground">{p.nfl_team} · {p.opponent}</span>
                    <span className="flex min-w-0 items-center gap-1">
                      <span className={`truncate text-[10px] font-semibold ${isMine ? "text-primary" : ownerName ? "text-muted-foreground" : "text-success"}`}>{ownerName ?? "Free agent"}</span>
                      {isMine && <YouTag className="py-0 text-[8px]" />}
                    </span>
                  </span>
                </span>
                <span className="num text-right text-sm font-bold">{p.score.toFixed(1)}</span>
                <span className={`mx-auto grid h-6 w-7 place-items-center rounded border text-[11px] font-bold ${g.cls}`}>{g.label}</span>
                {ownerName ? <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} /> : <span />}
              </button>
              {!ownerName && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Add ${p.full_name} to my team`}
                  title={`Add ${p.full_name}`}
                  disabled={addingId === p.player_id || pool.isLoading}
                  onClick={() => addPlayer(p)}
                  className="absolute right-0.5 top-2 h-8 w-8 text-success"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              )}
              {isOpen && (
                <div className="space-y-2 px-3 pb-3">
                  <p className="text-[13px] leading-snug text-foreground">{summary(p)}</p>
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <Stat label="Ranked" value={p.score.toFixed(1)} />
                    <Stat label="Our proj" value={p.our_proj?.toFixed(1) ?? "—"} />
                    <Stat label="Market" value={p.market_proj?.toFixed(1) ?? "—"} />
                    <Stat label="Experts" value={p.espn_pos_rank ? `${LABEL[p.position] ?? p.position}${p.espn_pos_rank}` : "—"} />
                  </div>
                  <button type="button" onClick={() => openPlayer(p.player_id)} className="text-[12px] font-semibold text-primary">
                    Open player card →
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="px-2 text-[11px] text-muted-foreground">Matchup: 1 = easiest, 10 = toughest. {isNba ? "Weekly points add up every game in the next 7 days." : "Always ranks the upcoming week."}</p>
    </div>
  );
}

function fmtDay(d: string) {
  return d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-surface-2 py-1.5">
      <p className="text-[9px] font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="num text-sm font-bold">{value}</p>
    </div>
  );
}

/** Games per team over the next 7 days — more games = more chances to score. */
function GamesThisWeek({ players }: { players: P[] }) {
  const byTeam = new Map<string, number>();
  for (const p of players) {
    const n = Number((p as { games?: number }).games ?? /^(\d+) game/.exec(p.opponent ?? "")?.[1] ?? 0);
    if (p.nfl_team && n > (byTeam.get(p.nfl_team) ?? 0)) byTeam.set(p.nfl_team, n);
  }
  const teams = [...byTeam.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!teams.length) return null;
  const max = teams[0]![1];
  return (
    <section className="rounded-lg border bg-card p-2">
      <p className="mb-1.5 text-[11px] font-bold uppercase text-muted-foreground">Games this week</p>
      <div className="flex flex-wrap gap-1">
        {teams.map(([t, n]) => (
          <span key={t} className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${n === max ? "bg-primary/15 text-foreground" : "bg-muted text-muted-foreground"}`}>
            {t} {n}
          </span>
        ))}
      </div>
    </section>
  );
}

/** My college players grouped by kickoff, so Saturday is easy to plan. */
function SaturdaySlate({ mine }: { mine: { name: string; team: string | null }[] }) {
  const { data } = useQuery(collegeSlateQuery());
  const games = (data?.games ?? []).map((g) => ({ ...g, players: mine.filter((p) => p.team && (p.team === g.home || p.team === g.away)) })).filter((g) => g.players.length);
  if (!games.length) return null;
  return (
    <section className="rounded-lg border bg-card p-2">
      <p className="mb-1.5 text-[11px] font-bold uppercase text-muted-foreground">Your slate</p>
      <ul className="space-y-1">
        {games.map((g) => (
          <li key={g.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 text-[12px]">
            <span className="text-muted-foreground">{new Date(g.starts).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>
            <span className="min-w-0"><span className="font-semibold">{g.away} @ {g.home}</span> <span className="text-muted-foreground">· {g.players.map((p) => p.name).join(", ")}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
