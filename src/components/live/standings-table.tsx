import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";

import type { SportKey } from "@/lib/sports-config";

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
}: {
  sport: SportKey;
  groups: StandingsGroup[];
  ranked: Array<{ code: string; name: string; logo: string; rank: number; record: string }>;
  favorites: string[];
  onToggleFavorite?: ((code: string) => void) | undefined;
}) {
  const names = useMemo(() => groups.map((g) => g.group).filter(Boolean), [groups]);
  const [picked, setPicked] = useState<string>(names[0] ?? "");

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        Standings for this league are not published yet.
      </p>
    );
  }

  const showPicker = sport === "ncaaf" || sport === "ncaam" || sport === "ncaaw" || (sport === "soccer" && groups.length > 1);
  const shown = showPicker ? groups.filter((g) => g.group === (picked || names[0])) : groups;

  const Row = ({ t, index }: { t: StandingsTeam; index: number }) => (
    <li className="flex min-h-10 items-center gap-1.5 border-t border-border/50 px-2 py-1.5 first:border-t-0 active:bg-surface-2">
      <span className="w-4 shrink-0 text-[10px] tabular-nums text-muted-foreground">{index + 1}</span>
      <Link
        to="/live/team/$sport/$teamId"
        params={{ sport, teamId: t.code }}
        search={{ date: undefined }}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        {t.logo ? (
          <img src={t.logo} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" />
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
      {(sport === "ncaaf" || sport === "ncaam" || sport === "ncaaw") && ranked.length > 0 && (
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
                     <img src={t.logo} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" />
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
        <select
          value={picked || names[0]}
          onChange={(e) => setPicked(e.target.value)}
          className="h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm"
        >
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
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
