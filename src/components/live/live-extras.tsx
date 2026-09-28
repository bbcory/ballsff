import { useMemo } from "react";
import { Radio, Trophy } from "lucide-react";

import { MiniGamesCard } from "@/components/live/mini-games-card";
import { PickFive } from "@/components/live/pick-five";
import { IfPredict } from "@/components/predict/predict-gate";
import { hasBBScore } from "@/lib/bb-score";
import { sportConfig, startEventLabel, type SportKey } from "@/lib/sports-config";
import { FeedSection } from "@/components/live/live-feed-ui";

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
    <div className="mt-3 grid w-0 min-w-full max-w-full gap-3">
      {graded && <IfPredict><PickFive sport={sport} date={date} /></IfPredict>}

      <section className="grid gap-3 sm:grid-cols-2">
        <FeedSection title="Trending">
          <div className="grid grid-cols-2 border-y border-border/60">
            {trending.length === 0 ? (
              <p className="text-sm text-muted-foreground">No movement yet.</p>
            ) : (
              trending.map((row) => (
                <div key={`${row.label}-${row.value}`} className="flex min-w-0 items-center justify-between gap-2 border-b border-border/50 px-2 py-1.5 odd:border-r">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{row.label}</span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums">{row.value}</span>
                    <span className="block max-w-[7rem] truncate text-[10px] text-muted-foreground">{row.sub}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </FeedSection>

        {graded ? (
          <IfPredict><MiniGamesCard sport={sport} date={date} /></IfPredict>
        ) : (
          <IfPredict><FeedSection title="Make a call">
            <p className="border-y border-border/60 py-2 text-[12px] leading-snug text-muted-foreground">
              Open a card and lock a pick before {startEventLabel(sport).toLowerCase()}.
            </p>
          </FeedSection></IfPredict>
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
        { icon: Radio, title: "Watch for", text: sport === "ufc" ? "knockdowns, takedowns and finish swings" : "scoring runs, pressure moments and late-game swings" },
        { icon: Trophy, title: "Follow along", text: "Tap any card for the live feed, stats and moments" },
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