/**
 * Soccer pieces shared by score cards, the game header and the preview:
 * scorer lines, the 90-minute goal strip, red-card marks and form dots.
 * Semantic tokens only; team colors arrive as data.
 */
import { cn } from "@/lib/utils";
import { formationRows, redCards, scorerLines, shootoutScore, shortName, soccerShots, stripPct, type SoccerEvent, type SoccerLineup } from "@/lib/soccer-events";

/** Two short scorer columns under a score card: away left, home right. */
export function SoccerScorers({ events, awayCode, homeCode, className = "" }: { events: SoccerEvent[] | undefined; awayCode: string; homeCode: string; className?: string }) {
  if (!events?.length) return null;
  const away = scorerLines(events, "away");
  const home = scorerLines(events, "home");
  const shootout = shootoutScore(events);
  if (away.length === 0 && home.length === 0 && !shootout) return null;
  const col = (code: string, lines: string[]) =>
    lines.length === 0 ? null : (
      <p className="min-w-0 truncate">
        <span className="mr-1 font-bold uppercase text-foreground">{code}</span>
        {lines.join(" · ")}
      </p>
    );
  return (
    <div className={cn("space-y-0.5 text-[9px] leading-tight text-muted-foreground", className)}>
      {col(awayCode, away)}
      {col(homeCode, home)}
      {shootout ? <p className="font-semibold text-foreground">Pens {shootout.away}–{shootout.home}</p> : null}
    </div>
  );
}

/** Red card marks beside a team name. */
export function RedCardMarks({ events, side }: { events: SoccerEvent[] | undefined; side: "home" | "away" }) {
  const n = events ? redCards(events, side) : 0;
  if (n === 0) return null;
  return (
    <span className="inline-flex shrink-0 gap-px" aria-label={`${n} red card${n === 1 ? "" : "s"}`}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="h-2.5 w-[7px] rounded-[1px] bg-destructive" />
      ))}
    </span>
  );
}

/**
 * A 0–90' (or 120') bar with every goal and red card at its minute, away
 * above the line and home below, and a marker at the current minute.
 */
export function SoccerGoalStrip({
  events,
  awayColor,
  homeColor,
  minuteNow,
  awayCode,
  homeCode,
}: {
  events: SoccerEvent[] | undefined;
  awayColor?: string;
  homeColor?: string;
  minuteNow?: number | null;
  awayCode: string;
  homeCode: string;
}) {
  const marks = (events ?? []).filter((e) => e.kind === "goal" || e.kind === "penalty-goal" || e.kind === "own-goal" || e.kind === "red" || e.kind === "second-yellow");
  if (marks.length === 0 && minuteNow == null) return null;
  const extra = marks.some((e) => e.at > 95) || (minuteNow ?? 0) > 95;
  const color = (side: string) => (side === "home" ? homeColor : awayColor) || undefined;
  return (
    <div className="px-3 py-1.5" aria-label="Match timeline">
      <div className="relative h-9">
        <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
        <span className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-border" style={{ left: `${stripPct(45, extra)}%` }} />
        {extra ? <span className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-border" style={{ left: `${stripPct(90, true)}%` }} /> : null}
        {minuteNow != null ? (
          <span className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-destructive" style={{ left: `${stripPct(minuteNow, extra)}%` }} aria-hidden />
        ) : null}
        {marks.map((e, i) => {
          const goal = e.kind !== "red" && e.kind !== "second-yellow";
          const top = e.side === "away";
          return (
            <span
              key={`${e.minute}-${i}`}
              className={cn("absolute flex -translate-x-1/2 flex-col items-center", top ? "bottom-1/2 mb-0.5" : "top-1/2 mt-0.5")}
              style={{ left: `${stripPct(e.at, extra)}%` }}
              title={`${e.minute} ${e.players[0] ?? ""}`}
            >
              {goal ? (
                <span className="h-2.5 w-2.5 rounded-full border border-background bg-foreground" style={{ backgroundColor: color(e.side) }} />
              ) : (
                <span className="h-2.5 w-[7px] rounded-[1px] bg-destructive" />
              )}
            </span>
          );
        })}
      </div>
      <div className="mt-0.5 flex justify-between text-[9px] font-semibold uppercase tabular-nums text-muted-foreground">
        <span>0'</span>
        <span>{awayCode} above · {homeCode} below</span>
        <span>{extra ? "120'" : "90'"}</span>
      </div>
    </div>
  );
}

/** Five form dots, oldest first: W filled primary, D muted, L destructive. */
export function FormDots({ form, className = "" }: { form: string | undefined; className?: string }) {
  if (!form) return null;
  return (
    <span className={cn("inline-flex gap-0.5", className)} aria-label={`Last five: ${form.split("").join(" ")}`}>
      {form.split("").map((r, i) => (
        <span
          key={i}
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded-sm text-[8px] font-bold",
            r === "W" ? "bg-primary/20 text-primary" : r === "L" ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground",
          )}
        >
          {r}
        </span>
      ))}
    </span>
  );
}

/** Minute of a live match from its clock ("67'", "45'+2'") for the strip marker. */
export function liveMinute(clock: string | undefined): number | null {
  const m = (clock ?? "").match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

/**
 * Under the match header: scorers for both sides, the goal strip once the
 * match starts, and last-five form before kick-off.
 */
export function SoccerMatchSummary({
  game,
  live,
}: {
  game: {
    status: "pre" | "in" | "post";
    clock: string;
    events?: SoccerEvent[] | undefined;
    homeForm?: string | undefined;
    awayForm?: string | undefined;
    home: { code: string; color: string };
    away: { code: string; color: string };
  };
  live: boolean;
}) {
  const pre = game.status === "pre";
  if (pre) {
    if (!game.homeForm && !game.awayForm) return null;
    return (
      <section className="mt-2 flex items-center justify-between gap-3 border-y border-border/60 px-3 py-2" aria-label="Recent form">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground">{game.away.code}<FormDots form={game.awayForm} /></span>
        <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Last 5</span>
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground"><FormDots form={game.homeForm} />{game.home.code}</span>
      </section>
    );
  }
  const events = game.events ?? [];
  const away = scorerLines(events, "away");
  const home = scorerLines(events, "home");
  const shootout = shootoutScore(events);
  if (events.length === 0 && !live) return null;
  return (
    <section className="mt-2 border-y border-border/60 bg-surface-2/40" aria-label="Goals and cards">
      {away.length > 0 || home.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 px-3 pt-2 text-[11px] leading-snug">
          <ul className="min-w-0 space-y-0.5">{away.map((l) => <li key={l} className="truncate">{l}</li>)}</ul>
          <ul className="min-w-0 space-y-0.5 text-right">{home.map((l) => <li key={l} className="truncate">{l}</li>)}</ul>
        </div>
      ) : null}
      {shootout ? <p className="px-3 pt-1 text-center text-[11px] font-bold">Penalties {game.away.code} {shootout.away} – {shootout.home} {game.home.code}</p> : null}
      <SoccerGoalStrip
        events={events}
        awayColor={game.away.color}
        homeColor={game.home.color}
        minuteNow={live ? liveMinute(game.clock) : null}
        awayCode={game.away.code}
        homeCode={game.home.code}
      />
    </section>
  );
}

/**
 * Both starting XIs on one pitch: away attacking down from the top, home up
 * from the bottom, keepers at the ends. Shirt numbers in team colors; a
 * player who went off is dimmed. Substitutes used are listed underneath.
 */
export function SoccerPitch({
  xi,
  awayColor,
  homeColor,
}: {
  xi: SoccerLineup[];
  awayColor?: string;
  homeColor?: string;
}) {
  const away = xi.find((l) => l.side === "away") ?? xi[0];
  const home = xi.find((l) => l.side === "home") ?? xi[1];
  if (!away && !home) return null;
  const half = (lineup: SoccerLineup | undefined, color: string | undefined, flip: boolean) => {
    if (!lineup) return <div className="flex-1" />;
    const rows = formationRows(lineup.formation, lineup.starters);
    const ordered = flip ? rows : [...rows].reverse();
    return (
      <div className="flex flex-1 flex-col justify-around gap-1 py-1">
        {ordered.map((row, i) => (
          <div key={i} className="flex items-start justify-around">
            {row.map((p) => (
              <div key={p.id || p.name} className={cn("flex w-14 flex-col items-center gap-0.5", p.off && "opacity-55")}>
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-background text-[10px] font-bold tabular-nums text-foreground"
                  style={color ? { backgroundColor: color } : undefined}
                >
                  {p.jersey || "·"}
                </span>
                <span className="w-full truncate text-center text-[9px] font-semibold leading-tight text-foreground">{shortName(p.name)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  };
  return (
    <div>
      <div className="relative flex h-[440px] flex-col overflow-hidden rounded-lg border border-border bg-surface-2/70">
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-border" />
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border" />
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-10 w-32 -translate-x-1/2 border border-t-0 border-border" />
        <span aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-10 w-32 -translate-x-1/2 border border-b-0 border-border" />
        <p className="absolute left-2 top-1.5 text-[9px] font-bold uppercase text-muted-foreground">{away?.team} {away?.formation}</p>
        <p className="absolute bottom-1.5 left-2 text-[9px] font-bold uppercase text-muted-foreground">{home?.team} {home?.formation}</p>
        {half(away, awayColor, true)}
        {half(home, homeColor, false)}
      </div>
      {(away?.subs.length || home?.subs.length) ? (
        <div className="mt-2 grid grid-cols-2 gap-3 text-[10px]">
          {[away, home].map((l, i) => (
            <div key={i} className="min-w-0">
              <p className="mb-0.5 font-bold uppercase text-muted-foreground">{l?.team} subs on</p>
              {(l?.subs ?? []).map((p) => <p key={p.id || p.name} className="truncate">{p.jersey ? `#${p.jersey} ` : ""}{p.name}</p>)}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Every shot on one pitch: away attacking left, home attacking right.
 * Goals are large filled dots, on target filled, off target and blocked hollow.
 */
export function SoccerShotMap({
  plays,
  home,
  away,
}: {
  plays: Parameters<typeof soccerShots>[0];
  home: { code: string; color: string };
  away: { code: string; color: string };
}) {
  const shots = soccerShots(plays, home.code, away.code);
  if (shots.length === 0) return null;
  const count = (side: "home" | "away", r?: string) => shots.filter((s) => s.side === side && (!r || s.result === r || (r === "on" && s.result === "goal"))).length;
  const color = (side: "home" | "away") => (side === "home" ? home.color : away.color) || undefined;
  return (
    <section aria-label="Shot map">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-display text-[15px] uppercase">Shot map</h3>
        <span className="text-[10px] text-muted-foreground">● on target · ○ off target / blocked</span>
      </div>
      <div className="relative aspect-[105/68] w-full overflow-hidden rounded-lg border border-border bg-surface-2/70">
        <span aria-hidden className="absolute inset-y-0 left-1/2 border-l border-border" />
        <span aria-hidden className="absolute left-1/2 top-1/2 h-[27%] w-[17%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-border" />
        <span aria-hidden className="absolute left-0 top-1/2 h-[59%] w-[16%] -translate-y-1/2 border border-l-0 border-border" />
        <span aria-hidden className="absolute right-0 top-1/2 h-[59%] w-[16%] -translate-y-1/2 border border-r-0 border-border" />
        <span aria-hidden className="absolute left-0 top-1/2 h-[27%] w-[5.5%] -translate-y-1/2 border border-l-0 border-border" />
        <span aria-hidden className="absolute right-0 top-1/2 h-[27%] w-[5.5%] -translate-y-1/2 border border-r-0 border-border" />
        {shots.map((s, i) => {
          const size = s.result === "goal" ? 14 : 9;
          const filled = s.result === "goal" || s.result === "on";
          return (
            <span
              key={i}
              title={`${s.minute} ${s.name} · ${s.result === "goal" ? "Goal" : s.result === "on" ? "On target" : s.result === "blocked" ? "Blocked" : "Off target"}`}
              className={cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2", s.result === "goal" && "ring-2 ring-foreground/70")}
              style={{
                left: `${s.x}%`,
                top: `${s.y}%`,
                width: size,
                height: size,
                borderColor: color(s.side) ?? "currentColor",
                backgroundColor: filled ? color(s.side) ?? "currentColor" : "transparent",
              }}
            />
          );
        })}
        <span className="absolute left-1.5 top-1 text-[9px] font-bold uppercase text-muted-foreground">{away.code} →</span>
        <span className="absolute right-1.5 top-1 text-[9px] font-bold uppercase text-muted-foreground">← {home.code}</span>
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums">
        <span><b>{count("away")}</b> shots · {count("away", "on")} on target · {count("away", "goal")} goals</span>
        <span><b>{count("home")}</b> shots · {count("home", "on")} on target · {count("home", "goal")} goals</span>
      </div>
    </section>
  );
}
