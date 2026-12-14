import { ChipPicker } from "@/components/live/chip-picker";
import { isCollege } from "@/lib/sports-config";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";

import type { SportKey } from "@/lib/sports-config";
import { conferenceWord, hasViews, seasonLabel, seasonOptions, standingsView, type StandingsView } from "@/lib/standings-views";

interface StandingsTeam {
  code: string;
  name: string;
  logo: string;
  wins: number;
  losses: number;
  ties: number;
  otLosses: number;
  winPct: number;
  gamesBack: string;
  streak: string;
  differential: string;
  pointsFor?: number;
  conferenceRecord: string;
  rank: number | null;
}

interface StandingsGroup {
  group: string;
  parent: string;
  teams: StandingsTeam[];
}

function recordOf(sport: SportKey, t: StandingsTeam) {
  if (sport === "soccer") return `${t.wins}-${t.ties}-${t.losses}`;
  if (sport === "nhl") return `${t.wins}-${t.losses}-${t.otLosses}`;
  if (t.ties > 0) return `${t.wins}-${t.losses}-${t.ties}`;
  return `${t.wins}-${t.losses}`;
}

/** Standings for one league. College football leads with the Top 25. */
export function StandingsTable({
  sport,
  groups,
  ranked,
  favorites,
  onToggleFavorite,
  season = null,
  currentSeason = null,
  onSeason,
}: {
  /** The season shown, the current one, and a way to switch (past seasons). */
  season?: number | null | undefined;
  currentSeason?: number | null | undefined;
  onSeason?: ((season: number | null) => void) | undefined;
  sport: SportKey;
  groups: StandingsGroup[];
  ranked: Array<{ code: string; name: string; logo: string; rank: number; record: string }>;
  favorites: string[];
  onToggleFavorite?: ((code: string) => void) | undefined;
}) {
  const names = useMemo(() => groups.map((g) => g.group).filter(Boolean), [groups]);
  const [picked, setPicked] = useState<string>(names[0] ?? "");
  // Division / conference / whole league (sports whose standings come in divisions).
  const [view, setView] = useState<StandingsView>("division");
  const viewsOn = hasViews(groups) && !isCollege(sport) && sport !== "soccer";
  const leagueName = sport.toUpperCase();
  const seasonPicker = onSeason && currentSeason ? (
    <label className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
      Season
      <select
        aria-label="Standings season"
        value={season ?? currentSeason}
        onChange={(e) => { const y = Number(e.target.value); onSeason(y === currentSeason ? null : y); }}
        className="h-8 rounded-md border border-border bg-surface-2 px-2 text-xs text-foreground"
      >
        {seasonOptions(currentSeason).map((y) => <option key={y} value={y}>{seasonLabel(sport, y)}{y === currentSeason ? " (now)" : ""}</option>)}
      </select>
    </label>
  ) : null;

  if (groups.length === 0) {
    return (
      <div className="space-y-2">
        {seasonPicker}
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          {season && currentSeason && season !== currentSeason ? `No standings found for ${seasonLabel(sport, season)}.` : "Standings for this league are not published yet."}
        </p>
      </div>
    );
  }

  const showPicker = isCollege(sport) || (sport === "soccer" && groups.length > 1);
  const shown = showPicker
    ? groups.filter((g) => g.group === (picked || names[0]))
    : viewsOn ? standingsView(groups, view, sport, leagueName) : groups;

  const Row = ({ t, index }: { t: StandingsTeam; index: number }) => (
    <li className="flex min-h-10 items-center gap-1.5 border-t border-border/50 px-2 py-1.5 first:border-t-0 active:bg-surface-2">
      <span className="w-4 shrink-0 text-[10px] tabular-nums text-muted-foreground">{index + 1}</span>
      <Link
        to="/live/team/$sport/$teamId"
        params={{ sport, teamId: t.code }}
        search={{ date: undefined, ...(season && currentSeason && season !== currentSeason ? { season } : {}) }}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        {t.logo ? (
          <img decoding="async" src={t.logo} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" />
        ) : (
          <span className="h-7 w-7 shrink-0 rounded-full bg-surface-2" />
        )}
        <span className="min-w-0 flex-1 truncate text-[13px]">{t.name || t.code}</span>
      </Link>
      {onToggleFavorite && (
        <button
          type="button"
          aria-label={`Favourite ${t.code}`}
          onClick={() => onToggleFavorite(t.code)}
          className="shrink-0 p-1"
        >
          <Star
            className={`h-3.5 w-3.5 ${favorites.includes(t.code) ? "fill-primary text-primary" : "text-muted-foreground"}`}
          />
        </button>
      )}
      <span className="w-14 shrink-0 text-right text-[11px] tabular-nums">{recordOf(sport, t)}</span>
      <span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
         {sport === "soccer" ? t.pointsFor ?? "" : t.gamesBack && t.gamesBack !== "-" ? t.gamesBack : t.streak || ""}
      </span>
    </li>
  );

  return (
    <div className="space-y-2">
      {seasonPicker || viewsOn ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {viewsOn ? (
            <div role="tablist" aria-label="Standings view" className="flex rounded-lg border border-border bg-surface-2/60 p-0.5">
              {([["division", "Division"], ["conference", conferenceWord(sport)], ["league", "League"]] as const).map(([key, label]) => (
                <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}
                  className={`h-7 rounded-md px-2.5 text-[11px] font-semibold ${view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  {label}
                </button>
              ))}
            </div>
          ) : <span />}
          {seasonPicker}
        </div>
      ) : null}
      {(isCollege(sport)) && ranked.length > 0 && (
        <section className="rounded-md border border-border bg-surface-2/50">
          <h3 className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Top 25
          </h3>
          <ol className="pb-1">
            {ranked.slice(0, 25).map((t) => (
              <li key={t.code} className="flex items-center gap-2 border-t border-border/50 px-2.5 py-1.5">
                <span className="w-5 shrink-0 text-[11px] font-semibold tabular-nums text-primary">{t.rank}</span>
                <Link
                  to="/live/team/$sport/$teamId"
                  params={{ sport, teamId: t.code }}
        search={{ date: undefined }}
                  className="flex min-w-0 flex-1 items-center gap-2 active:opacity-80"
                >
                  {t.logo ? (
                     <img decoding="async" src={t.logo} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" />
                  ) : (
                     <span className="h-7 w-7 shrink-0 rounded-full bg-surface-2" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13px]">{t.name || t.code}</span>
                </Link>
                <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{t.record}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {showPicker && (
        <ChipPicker label="Group" value={picked || names[0] || ""} options={names.map((n) => ({ value: n, label: n }))} onChange={setPicked} />
      )}

      {shown.map((g) => (
        <section key={g.group} className="rounded-md border border-border bg-surface-2/50">
          <h3 className="flex items-center justify-between px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span className="truncate">{g.group}</span>
             <span className="shrink-0 text-[10px] normal-case">{sport === "nhl" ? "W-L-OTL" : sport === "soccer" ? "W-D-L · Pts" : "W-L"}</span>
          </h3>
          <ol className="pb-1">
            {g.teams.map((t, i) => (
              <Row key={t.code} t={t} index={i} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
