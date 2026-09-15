import { useMemo } from "react";

export interface FeedPlay {
  sequence: number;
  period: number;
  clock: string;
  team: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
}

/** Running play-by-play, newest at the top. */
export function PlayFeed({
  plays,
  home,
  away,
  myPlayers,
  onlyMine,
}: {
  plays: FeedPlay[];
  home: string;
  away: string;
  myPlayers: string[];
  onlyMine: boolean;
}) {
  const matcher = useMemo(
    () => myPlayers.map((name) => ({ name, last: name.split(" ").slice(-1)[0] ?? name })),
    [myPlayers],
  );

  const rows = plays
    .map((play) => {
      const mine = matcher.filter((m) => play.text.includes(m.name) || play.text.includes(m.last)).map((m) => m.name);
      return { play, mine };
    })
    .filter((r) => (onlyMine ? r.mine.length > 0 : true));

  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        {onlyMine ? "None of your players have touched the ball yet." : "No plays yet."}
      </p>
    );
  }

  return (
    <ol className="space-y-2">
      {rows.map(({ play, mine }) => (
        <li
          key={play.sequence}
          className={`rounded-2xl border p-3 ${
            play.isScoring
              ? "border-primary/40 bg-primary/10"
              : play.isTurnover
                ? "border-amber-500/40 bg-amber-500/10"
                : "border-border bg-surface-2"
          }`}
        >
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span className="truncate">
              {play.team || "—"} · Q{play.period} {play.clock}
            </span>
            <span className="tabular-nums">
              {away} {play.awayScore} – {home} {play.homeScore}
            </span>
          </div>
          <p className="text-sm leading-snug text-foreground">{play.text}</p>
          {(play.isScoring || mine.length > 0) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {play.isScoring && (
                <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                  Score
                </span>
              )}
              {mine.map((name) => (
                <span
                  key={name}
                  className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground ring-1 ring-primary/30"
                >
                  {name}
                </span>
              ))}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
