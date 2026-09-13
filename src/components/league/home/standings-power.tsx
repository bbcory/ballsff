import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { espnLeagueQuery } from "@/lib/espn-queries";
import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";
import { Movement } from "@/components/league/movement";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";

type Tab = "standings" | "power";

/** Standings and power rankings share one card with a small toggle. */
export function StandingsPowerCard() {
  const [tab, setTab] = useState<Tab>("standings");
  const league = useLeague();
  const { teamId: myTeamId, espnTeamId } = useMyLeagueTeam();
  const { data: espn } = useQuery(espnLeagueQuery);
  const { data: branding = [] } = useQuery(teamBrandingQuery);

  const standings = (espn?.teams ?? [])
    .map((t) => teamIdentity(t, branding))
    .slice()
    .sort((a, b) => b.wins - a.wins || b.pointsFor - a.pointsFor);

  const latestWeek = league.weeks[0];
  const previousWeek = league.weeks[1];
  const entries = latestWeek
    ? league.entries.filter((e) => e.week_id === latestWeek.id).sort((a, b) => a.rank - b.rank)
    : [];
  const prevRank = new Map(
    previousWeek ? league.entries.filter((e) => e.week_id === previousWeek.id).map((e) => [e.team_id, e.rank]) : [],
  );
  const teamName = new Map(league.teams.map((t) => [t.id, t.name]));

  return (
    <section className="panel mb-4">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-lg uppercase tracking-tight">{tab === "standings" ? "Standings" : "Power ranks"}</h2>
        <div className="flex rounded-lg border border-border bg-surface-2 p-0.5">
          {(["standings", "power"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-9 rounded-md px-3 text-[11px] font-semibold uppercase tracking-widest ${
                tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {t === "standings" ? "W-L" : "Power"}
            </button>
          ))}
        </div>
      </div>

      {tab === "standings" ? (
        <ol className="divide-y divide-border border-t border-border">
          {standings.map((t, i) => {
            const mine = espnTeamId != null && t.id === espnTeamId;
            return (
              <li key={t.id} className={`flex min-h-11 items-center gap-3 px-4 py-2 text-sm ${mine ? MINE_ROW : ""}`}>
                <span className="num w-5 shrink-0 text-right text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
                {mine && <YouTag />}
                <span className="num shrink-0 text-muted-foreground">
                  {t.wins}-{t.losses}
                  {t.ties ? `-${t.ties}` : ""}
                </span>
              </li>
            );
          })}
          {standings.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">No standings yet.</li>}
        </ol>
      ) : (
        <ol className="divide-y divide-border border-t border-border">
          {entries.map((entry) => {
            const prev = prevRank.get(entry.team_id);
            const mine = myTeamId !== null && entry.team_id === myTeamId;
            return (
              <li key={entry.id} className={`flex min-h-11 items-center gap-3 px-4 py-2 text-sm ${mine ? MINE_ROW : ""}`}>
                <span className="num w-5 shrink-0 text-right text-muted-foreground">{entry.rank}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{teamName.get(entry.team_id) ?? "Unknown"}</span>
                {mine && <YouTag />}
                <Movement delta={prev ? prev - entry.rank : 0} hasPrev={prev !== undefined} />
              </li>
            );
          })}
          {entries.length === 0 && (
            <li className="px-4 py-6 text-sm text-muted-foreground">The commissioner hasn't posted rankings yet.</li>
          )}
        </ol>
      )}
    </section>
  );
}
