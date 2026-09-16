import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Activity, Flame, Gamepad2, Newspaper, Radio, Star, Trophy } from "lucide-react";

import { sportConfig, startEventLabel, type SportKey } from "@/lib/sports-config";
import { Button } from "@/components/ui/button";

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

function slateKey(sport: SportKey, date: string) {
  return `bb-daily-five:${sport}:${date}`;
}

function niceStart(iso: string | null) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function teamLabel(team: MiniTeam) {
  return team.code || team.name;
}

export function LiveBoardExtras({ sport, date, games }: { sport: SportKey; date: string; games: MiniGame[] }) {
  const cfg = sportConfig(sport);
  const [dailyFive, setDailyFive] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !date) return;
    const raw = window.localStorage.getItem(slateKey(sport, date));
    setDailyFive(raw ? raw.split(",").filter(Boolean).slice(0, 5) : []);
  }, [sport, date]);

  useEffect(() => {
    if (typeof window === "undefined" || !date) return;
    window.localStorage.setItem(slateKey(sport, date), dailyFive.join(","));
  }, [sport, date, dailyFive]);

  const candidates = useMemo(
    () =>
      games
        .filter((g) => g.status !== "post")
        .flatMap((g) => [
          { key: `${g.externalId}:away`, game: g, team: g.away, opponent: teamLabel(g.home) },
          { key: `${g.externalId}:home`, game: g, team: g.home, opponent: teamLabel(g.away) },
        ])
        .filter((p) => teamLabel(p.team))
        .slice(0, 12),
    [games],
  );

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
      .map((g) => ({ label: `${teamLabel(g.away)} vs ${teamLabel(g.home)}`, value: niceStart(g.startTime), sub: g.broadcast || g.spread || "Upcoming" }));
  }, [games]);

  const toggle = (key: string) => {
    setDailyFive((prev) => {
      if (prev.includes(key)) return prev.filter((x) => x !== key);
      if (prev.length >= 5) return prev;
      return [...prev, key];
    });
  };

  return (
    <div className="mt-4 grid gap-3">
      <section className="panel overflow-hidden p-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              <Gamepad2 className="h-3.5 w-3.5" /> Daily 5
            </p>
            <h2 className="mt-0.5 text-xl uppercase leading-none">Pick five to pop</h2>
          </div>
          <Link to="/live/leaderboard" className="text-[11px] font-semibold text-primary">
            Leaderboard
          </Link>
        </div>

        {candidates.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface-2 px-3 py-3 text-sm text-muted-foreground">
            No pickable slate on this day. Check the next card or open the calendar.
          </p>
        ) : (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {candidates.map((p) => {
              const picked = dailyFive.includes(p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => toggle(p.key)}
                  className={`min-h-[82px] w-[132px] shrink-0 rounded-xl border p-2 text-left ${
                    picked ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2/70"
                  }`}
                >
                  <div className="mb-2 flex items-center gap-2">
                    {p.team.logo ? <img src={p.team.logo} alt="" className="h-7 w-7 object-contain" /> : <span className="h-7 w-7 rounded-full bg-muted" />}
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{teamLabel(p.team)}</span>
                    {picked && <Star className="h-3.5 w-3.5 shrink-0 fill-primary text-primary" />}
                  </div>
                  <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">vs {p.opponent}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{startEventLabel(sport)} {niceStart(p.game.startTime)}</p>
                </button>
              );
            })}
          </div>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">{dailyFive.length}/5 saved on this device for today's slate.</p>
      </section>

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

        <div className="panel p-4">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            <Activity className="h-3.5 w-3.5" /> Mini challenges
          </p>
          <div className="grid gap-2 text-sm">
            <Challenge icon={Trophy} text={sport === "ufc" ? "Call the next finish method." : "Pick the biggest scorer on the slate."} />
            <Challenge icon={Radio} text={`Follow one ${cfg.label} matchup before ${startEventLabel(sport).toLowerCase()}.`} />
            <Challenge icon={Newspaper} text="Check the box score, then lock one game pick." />
          </div>
          <Button variant="outline" size="sm" className="mt-3 h-9 w-full" asChild>
            <Link to="/live/leaderboard">Open leaderboard</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function Challenge({ icon: Icon, text }: { icon: typeof Trophy; text: string }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted-foreground">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
      <span>{text}</span>
    </p>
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