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

export function LiveBoardExtras({ sport, date, games }: { sport: SportKey; date: string; games: MiniGame[] }) {
  const graded = hasBBScore(sport);

  return (
    <div className="mt-3 grid w-0 min-w-full max-w-full gap-3">
      {graded && <IfPredict><PickFive sport={sport} date={date} /></IfPredict>}

      <section>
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