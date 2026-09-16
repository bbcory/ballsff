/**
 * The "what's happening right now" panel that sits under the scoreboard on a
 * live game screen, plus the summary version shown once a game is final.
 * Every league gets its own body; the shell and the small pieces are shared.
 */

import type {
  BasketballSituation,
  FinalSummary,
  FootballSituation,
  HockeySituation,
  MlbSituation,
  PitchEvent,
  PlayerChip,
  SituationCard,
} from "@/lib/live-situation-types";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------ small parts */

function Shell({ title, note, children }: { title: string; note?: string | undefined; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-3">
      <header className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
        {note ? <span className="truncate text-xs text-muted-foreground">{note}</span> : null}
      </header>
      {children}
    </section>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();
}

function Chip({ player, label, compact }: { player: PlayerChip; label?: string; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[10px] font-semibold text-muted-foreground",
          compact ? "size-7" : "size-9",
        )}
      >
        {player.headshot ? (
          <img
            src={player.headshot}
            alt=""
            loading="lazy"
            className="size-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          initials(player.name)
        )}
      </div>
      <div className="min-w-0">
        {label ? <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p> : null}
        <p className="truncate text-sm font-medium text-foreground">{player.name}</p>
        {player.detail || player.sub ? (
          <p className="truncate text-xs text-muted-foreground">
            {[player.detail, player.sub].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function LineTable({
  labels,
  rows,
}: {
  labels: string[];
  rows: Array<{ code: string; values: string[] }>;
}) {
  if (!labels.length) return null;
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-max text-center text-xs">
        <thead>
          <tr className="text-muted-foreground">
            <th className="px-2 py-1 text-left font-medium">Team</th>
            {labels.map((l) => (
              <th key={l} className="px-2 py-1 font-medium">
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.code} className="border-t border-border/60">
              <td className="px-2 py-1 text-left font-semibold text-foreground">{r.code}</td>
              {labels.map((l, i) => (
                <td key={l} className="px-2 py-1 tabular-nums text-foreground">
                  {r.values[i] ?? "-"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* --------------------------------------------------------------- baseball */

function BaseDiamond({ bases }: { bases: MlbSituation["bases"] }) {
  const base = (on: boolean, className: string) => (
    <span
      className={cn(
        "absolute size-4 rotate-45 rounded-[3px] border",
        on ? "border-primary bg-primary" : "border-border bg-muted",
        className,
      )}
    />
  );
  return (
    <div className="relative size-16 shrink-0">
      {base(Boolean(bases.second), "left-1/2 top-0 -translate-x-1/2")}
      {base(Boolean(bases.third), "left-0 top-1/2 -translate-y-1/2")}
      {base(Boolean(bases.first), "right-0 top-1/2 -translate-y-1/2")}
      {base(false, "bottom-0 left-1/2 -translate-x-1/2 opacity-60")}
    </div>
  );
}

function StrikeZone({ pitches }: { pitches: PitchEvent[] }) {
  const plotted = pitches.filter((p) => p.x !== null && p.y !== null).slice(0, 12);
  if (!plotted.length) return null;
  return (
    <div className="relative h-28 w-24 shrink-0 rounded-md border border-border/60 bg-muted/30">
      <div className="absolute inset-x-[18%] inset-y-[22%] rounded-sm border border-dashed border-border" />
      {plotted.map((p, i) => (
        <span
          key={`${p.index}-${i}`}
          title={p.result}
          style={{ left: `${p.x}%`, bottom: `${p.y}%` }}
          className={cn(
            "absolute size-3.5 -translate-x-1/2 translate-y-1/2 rounded-full border border-background text-[8px] font-bold leading-[13px] text-background",
            p.kind === "strike" && "bg-destructive",
            p.kind === "ball" && "bg-primary",
            p.kind === "in-play" && "bg-foreground",
            p.kind === "other" && "bg-muted-foreground",
          )}
        >
          <span className="block text-center">{p.index}</span>
        </span>
      ))}
    </div>
  );
}

function Mlb({ card }: { card: MlbSituation }) {
  return (
    <Shell title="At the plate" note={card.half}>
      <div className="flex items-start gap-3">
        <BaseDiamond bases={card.bases} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-md bg-muted px-2 py-0.5 font-semibold tabular-nums text-foreground">
              {card.balls}-{card.strikes}
            </span>
            <span>
              {card.outs} out{card.outs === 1 ? "" : "s"}
            </span>
          </div>
          {card.batter ? <Chip player={card.batter} label="Batting" compact /> : null}
          {card.pitcher ? <Chip player={card.pitcher} label="Pitching" compact /> : null}
        </div>
      </div>

      {card.splits.length ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {card.splits.map((s) => (
            <div key={s.label} className="rounded-lg bg-muted/50 px-2 py-1.5 text-center">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">{s.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {card.pitches.length ? (
        <div className="mt-3 flex items-start gap-3">
          <StrikeZone pitches={card.pitches} />
          <ul className="min-w-0 flex-1 space-y-1">
            {card.pitches.slice(0, 6).map((p, i) => (
              <li key={`${p.index}-${i}`} className="flex items-baseline gap-2 text-xs">
                <span className="w-4 shrink-0 tabular-nums text-muted-foreground">{p.index}</span>
                <span className="truncate text-foreground">{p.result}</span>
                <span className="ml-auto shrink-0 text-muted-foreground">
                  {[p.pitch, p.velocity].filter(Boolean).join(" ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {card.onDeck || card.inHole ? (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border/60 pt-3">
          {card.onDeck ? <Chip player={card.onDeck} label="On deck" compact /> : <span />}
          {card.inHole ? <Chip player={card.inHole} label="In the hole" compact /> : null}
        </div>
      ) : null}
    </Shell>
  );
}

/* --------------------------------------------------------------- football */

function Football({ card }: { card: FootballSituation }) {
  return (
    <Shell title="Current drive" note={card.possession ? `${card.possession} ball` : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        {card.downDistance ? (
          <span className="rounded-md bg-muted px-2 py-0.5 text-sm font-semibold text-foreground">
            {card.downDistance}
          </span>
        ) : null}
        {card.ballSpot ? <span className="text-xs text-muted-foreground">{card.ballSpot}</span> : null}
        {card.isRedZone ? (
          <span className="rounded-md bg-destructive px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-destructive-foreground">
            Red zone
          </span>
        ) : null}
      </div>

      {card.ballPct !== null ? (
        <div className="relative mt-3 h-3 rounded-full bg-muted">
          <span className="absolute inset-y-0 left-0 w-[8%] rounded-l-full bg-border" />
          <span className="absolute inset-y-0 right-0 w-[8%] rounded-r-full bg-border" />
          {card.firstDownPct !== null ? (
            <span
              className="absolute inset-y-0 w-0.5 bg-chart-2"
              style={{ left: `${card.firstDownPct}%` }}
            />
          ) : null}
          <span
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
            style={{ left: `${card.ballPct}%` }}
          />
        </div>
      ) : null}

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
        {card.driveSummary ? (
          <div>
            <dt className="text-muted-foreground">Drive</dt>
            <dd className="text-foreground">{card.driveSummary}</dd>
          </div>
        ) : null}
        {card.driveStart ? (
          <div>
            <dt className="text-muted-foreground">Started</dt>
            <dd className="truncate text-foreground">{card.driveStart}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-muted-foreground">Timeouts</dt>
          <dd className="tabular-nums text-foreground">
            Away {card.timeouts.away ?? "-"} · Home {card.timeouts.home ?? "-"}
          </dd>
        </div>
      </dl>

      {card.lastPlay ? <p className="mt-3 text-xs text-muted-foreground">{card.lastPlay}</p> : null}

      {card.leaders.length ? (
        <div className="mt-3 space-y-2 border-t border-border/60 pt-3">
          {card.leaders.map((p) => (
            <Chip key={p.id + p.sub} player={p} compact />
          ))}
        </div>
      ) : null}
    </Shell>
  );
}

/* ------------------------------------------------------------- basketball */

function Basketball({ card }: { card: BasketballSituation }) {
  return (
    <Shell title="Momentum" note={card.run || undefined}>
      <LineTable
        labels={card.periods.labels}
        rows={[
          { code: "Away", values: card.periods.away },
          { code: "Home", values: card.periods.home },
        ]}
      />

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {card.bonus.away ? <Badge>Away in bonus</Badge> : null}
        {card.bonus.home ? <Badge>Home in bonus</Badge> : null}
        <Badge>
          Timeouts {card.timeouts.away ?? "-"} / {card.timeouts.home ?? "-"}
        </Badge>
        <Badge>
          Fouls {card.fouls.away ?? "-"} / {card.fouls.home ?? "-"}
        </Badge>
      </div>

      {card.hot.length ? (
        <div className="mt-3 space-y-2 border-t border-border/60 pt-3">
          {card.hot.map((p) => (
            <Chip key={p.id} player={p} compact />
          ))}
        </div>
      ) : null}

      {card.foulTrouble.length ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Foul trouble: {card.foulTrouble.map((p) => `${p.name} (${p.detail})`).join(", ")}
        </p>
      ) : null}
    </Shell>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-muted px-2 py-0.5 text-foreground">{children}</span>;
}

/* ----------------------------------------------------------------- hockey */

function Hockey({ card }: { card: HockeySituation }) {
  return (
    <Shell title="On the ice" note={card.strength}>
      {card.goalies.length ? (
        <div className="space-y-2">
          {card.goalies.map((g) => (
            <Chip key={g.id} player={g} label="In net" compact />
          ))}
        </div>
      ) : null}

      {card.shots.labels.length ? (
        <div className="mt-3">
          <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Shots by period</p>
          <LineTable
            labels={card.shots.labels}
            rows={[
              { code: "Away", values: card.shots.away },
              { code: "Home", values: card.shots.home },
            ]}
          />
        </div>
      ) : null}

      {card.penalties.length ? (
        <ul className="mt-3 space-y-1 border-t border-border/60 pt-3 text-xs">
          {card.penalties.map((p, i) => (
            <li key={i} className="flex gap-2">
              <span className="shrink-0 font-semibold text-foreground">{p.team}</span>
              <span className="truncate text-muted-foreground">{p.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Shell>
  );
}

/* ------------------------------------------------------------------ final */

function Final({ card }: { card: FinalSummary }) {
  return (
    <Shell title="Final summary">
      <LineTable
        labels={card.periods.labels}
        rows={[
          { code: card.awayCode || "Away", values: card.periods.away },
          { code: card.homeCode || "Home", values: card.periods.home },
        ]}
      />
      {card.moment ? (
        <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs text-foreground">{card.moment}</p>
      ) : null}
      {card.leaders.length ? (
        <div className="mt-3 grid gap-2 border-t border-border/60 pt-3 sm:grid-cols-2">
          {card.leaders.map((p, i) => (
            <Chip key={`${p.id}-${i}`} player={p} compact />
          ))}
        </div>
      ) : null}
    </Shell>
  );
}

/* ------------------------------------------------------------- dispatcher */

export function SituationPanel({ card }: { card: SituationCard | null | undefined }) {
  if (!card) return null;
  switch (card.kind) {
    case "mlb":
      return <Mlb card={card} />;
    case "football":
      return <Football card={card} />;
    case "basketball":
      return <Basketball card={card} />;
    case "hockey":
      return <Hockey card={card} />;
    case "final":
      return <Final card={card} />;
    default:
      return null;
  }
}
