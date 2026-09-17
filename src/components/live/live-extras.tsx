import { useMemo } from "react";
import { Flame, Radio, Trophy } from "lucide-react";

import { MiniGamesCard } from "@/components/live/mini-games-card";
import { PickFive } from "@/components/live/pick-five";
import { TopGrades } from "@/components/live/top-grades";
import { hasBBScore } from "@/lib/bb-score";
import { sportConfig, startEventLabel, type SportKey } from "@/lib/sports-config";

type MiniTeam = { code: string; name: string; score: number; logo: string; record?: string };
type MiniGame = {
  sport: SportKey;
  externalId: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  statusDetail: string;
  spread: string;
  overUnder: string;
  broadcast?: string;
  home: MiniTeam;
  away: MiniTeam;
};

function niceStart(iso: string | null) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function teamLabel(team: MiniTeam) {
  return team.code || team.name;
}

export function LiveBoardExtras({ sport, date, games }: { sport: SportKey; date: string; games: MiniGame[] }) {
  const graded = hasBBScore(sport);

  const trending = useMemo(() => {
    const live = games.filter((g) => g.status === "in");
    if (live.length) {
      return live
        .flatMap((g) => [
          { label: teamLabel(g.away), value: String(g.away.score), sub: `${teamLabel(g.home)} ${g.home.score}` },
          { label: teamLabel(g.home), value: String(g.home.score), sub: `${teamLabel(g.away)} ${g.away.score}` },
        ])
        .sort((a, b) => Number(b.value) - Number(a.value))
        .slice(0, 4);
    }
    return games
      .slice(0, 4)
      .map((g) => ({
        label: `${teamLabel(g.away)} vs ${teamLabel(g.home)}`,
        value: niceStart(g.startTime),
        sub: g.broadcast || g.spread || "Upcoming",
      }));
  }, [games]);

  return (
    <div className="mt-4 grid w-[calc(100vw-2rem)] min-w-0 max-w-full gap-3 sm:w-full">
      {graded && <PickFive sport={sport} date={date} />}
      {graded && <TopGrades sport={sport} date={date} />}

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="panel p-4">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            <Flame className="h-3.5 w-3.5" /> Trending
          </p>
          <div className="space-y-2">
            {trending.length === 0 ? (
              <p className="text-sm text-muted-foreground">No movement yet.</p>
            ) : (
              trending.map((row) => (
                <div key={`${row.label}-${row.value}`} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{row.label}</span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums">{row.value}</span>
                    <span className="block max-w-[7rem] truncate text-[10px] text-muted-foreground">{row.sub}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {graded ? (
          <MiniGamesCard sport={sport} date={date} />
        ) : (
          <div className="panel p-4">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              <Trophy className="h-3.5 w-3.5" /> Make a call
            </p>
            <p className="text-[12px] leading-snug text-muted-foreground">
              Open a card and lock a pick before {startEventLabel(sport).toLowerCase()}.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export function QuietGameCards({ sport }: { sport: SportKey }) {
  const cfg = sportConfig(sport);
  return (
    <section className="mt-3 grid gap-2 sm:grid-cols-3">
      {[
        { icon: Flame, title: "Watch for", text: sport === "ufc" ? "knockdowns, takedowns and finish swings" : "scoring runs, pressure moments and late-game swings" },
        { icon: Trophy, title: "Make a call", text: "Lock a pick before the game starts and climb the board" },
        { icon: Radio, title: cfg.label, text: `${startEventLabel(sport)} windows, live feed and postgame highlights stay here` },
      ].map((item) => (
        <div key={item.title} className="rounded-xl border border-border bg-surface-2/70 p-3">
          <item.icon className="mb-2 h-4 w-4 text-primary" />
          <p className="text-[11px] font-bold uppercase tracking-wide">{item.title}</p>
          <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{item.text}</p>
        </div>
      ))}
    </section>
  );
}