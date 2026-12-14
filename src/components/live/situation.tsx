/**
 * The "what's happening right now" panel that sits under the scoreboard on a
 * live game screen, plus the summary version shown once a game is final.
 *
 * Density is the point: everything is packed into a couple of rows so the top
 * live plays are still on screen underneath it. Nothing here is shrunk below a
 * readable size — the savings come from tighter rows, inline chips and shared
 * lines instead of stacked blocks.
 */

import { useState } from "react";
import { SoccerPitch } from "@/components/live/soccer-bits";
import { ChevronDown, ChevronUp } from "lucide-react";

import type {
  BasketballSituation,
  FinalSummary,
  FootballSituation,
  HockeySituation,
  MlbSituation,
  SoccerSituation,
  PitchEvent,
  PlayerChip,
  SituationCard,
} from "@/lib/live-situation-types";
import {
  BaseballField,
  DriveStrip,
  FootballField,
  RinkMap,
  WinChanceBar,
  currentDrive,
  type FieldPlay,
} from "@/components/live/field-map";
import { CourtMap, type CourtShot } from "@/components/live/court-map";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------ small parts */

function Shell({
  title,
  note,
  right,
  children,
  forceOpen = false,
}: {
  title: string;
  note?: string | undefined;
  right?: React.ReactNode;
  children: React.ReactNode;
  /** Open regardless of the header toggle (e.g. soccer lineups picked). */
  forceOpen?: boolean;
}) {
  const [open, setExpanded] = useState(false);
  const expanded = open || forceOpen;
  return (
    <section className="overflow-hidden rounded-md border border-border/70 bg-card/70 shadow-sm">
      {/* The header doubles as a stat line so it never costs a row of its own. */}
      <header className="flex min-h-8 w-full items-center gap-1.5 px-2.5 py-1">
        <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
        <h2 className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </h2>
        {note ? <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{note}</span> : <span className="flex-1" />}
        {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
        </button>
        {right ? <div className="flex shrink-0 items-center gap-1">{right}</div> : null}
      </header>
      {/* Collapsed it's one line, so the play feed starts right under it; tap to open the full card. */}
      {expanded ? <div className="border-t border-border/50 px-2.5 py-2 [&_.live-visual-detail]:block">{children}</div> : null}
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

/** One player on a single line: face, name, and their line of stats. */
function Chip({ player, label }: { player: PlayerChip; label?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <div className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[9px] font-semibold text-muted-foreground">
        {player.headshot ? (
          <img decoding="async"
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
      <p className="min-w-0 truncate text-[12px] leading-tight">
        {label ? <span className="mr-1 text-[10px] uppercase text-muted-foreground">{label}</span> : null}
        <span className="font-medium text-foreground">{player.name}</span>
        {player.detail || player.sub ? (
          <span className="text-muted-foreground"> · {[player.detail, player.sub].filter(Boolean).join(" · ")}</span>
        ) : null}
      </p>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] leading-tight text-foreground">{children}</span>
  );
}

function LineTable({ labels, rows }: { labels: string[]; rows: Array<{ code: string; values: string[] }> }) {
  if (!labels.length) return null;
  return (
    <div className="-mx-0.5 overflow-x-auto">
      <table className="w-full min-w-max text-center text-[11px] leading-tight">
        <thead>
          <tr className="text-muted-foreground">
            <th className="px-1.5 py-0.5 text-left font-medium" />
            {labels.map((l) => (
              <th key={l} className="px-1.5 py-0.5 font-medium">
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.code}>
              <td className="px-1.5 py-0.5 text-left font-semibold text-foreground">{r.code}</td>
              {labels.map((l, i) => (
                <td key={l} className="px-1.5 py-0.5 tabular-nums text-foreground">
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


function StrikeZone({ pitches }: { pitches: PitchEvent[] }) {
  const plotted = pitches.filter((p) => p.x !== null && p.y !== null).slice(0, 12);
  if (!plotted.length) return null;
  return (
    <div className="relative h-[72px] w-16 shrink-0 rounded border border-border/60 bg-muted/30">
      <div className="absolute inset-x-[18%] inset-y-[22%] rounded-sm border border-dashed border-border" />
      {plotted.map((p, i) => (
        <span
          key={`${p.index}-${i}`}
          title={`${p.result}${p.velocity ? ` · ${p.velocity}` : ""}`}
          style={{ left: `${p.x}%`, bottom: `${p.y}%` }}
          className={cn(
            "absolute size-3 -translate-x-1/2 translate-y-1/2 rounded-full border border-background text-center text-[7px] font-bold leading-[11px] text-background",
            p.kind === "strike" && "bg-destructive",
            p.kind === "ball" && "bg-primary",
            p.kind === "in-play" && "bg-foreground",
            p.kind === "other" && "bg-muted-foreground",
          )}
        >
          {p.index}
        </span>
      ))}
    </div>
  );
}

function Mlb({ card, plays = [] }: { card: MlbSituation; plays?: FieldPlay[] }) {
  const [expanded, setExpanded] = useState(false);
  const note = [card.half, `${card.outs} out${card.outs === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  const hits = plays.filter((p) => p.coordX != null && p.coordY != null).slice(0, 18);
  return (
    <section className="overflow-hidden rounded-md border border-border/70 bg-card/70 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="grid min-h-14 w-full grid-cols-[42px_54px_minmax(0,1fr)_34px] items-center gap-2 px-2.5 py-1.5 text-left"
      >
        <BaseballField
          first={Boolean(card.bases.first)}
          second={Boolean(card.bases.second)}
          third={Boolean(card.bases.third)}
          hits={hits}
          className="size-9"
        />
        <span className="flex flex-col items-center border-x border-border/50 px-1">
          <span className="text-[8px] font-semibold uppercase text-muted-foreground">Count</span>
          <span className="text-base font-bold tabular-nums leading-5 text-foreground">{card.balls}-{card.strikes}</span>
        </span>
        <span className="min-w-0 space-y-0.5">
          <span className="flex min-w-0 items-center gap-1 text-[11px] leading-tight">
            <span className="w-3 shrink-0 text-[9px] font-bold text-muted-foreground">P</span>
            <span className="truncate font-semibold text-foreground">{card.pitcher?.name || "—"}</span>
          </span>
          <span className="flex min-w-0 items-center gap-1 text-[11px] leading-tight">
            <span className="w-3 shrink-0 text-[9px] font-bold text-primary">B</span>
            <span className="truncate font-semibold text-primary">{card.batter?.name || "—"}</span>
          </span>
          <span className="block truncate text-[9px] text-muted-foreground">{note}</span>
        </span>
        <span className="flex flex-col items-center rounded bg-muted/70 py-1">
          <span className="text-[7px] font-semibold uppercase text-muted-foreground">Outs</span>
          <span className="text-sm font-bold leading-none text-foreground">{card.outs}</span>
          {expanded ? <ChevronUp className="mt-0.5 size-3 text-muted-foreground" /> : <ChevronDown className="mt-0.5 size-3 text-muted-foreground" />}
        </span>
      </button>

      {expanded ? <div className="border-t border-border/50 px-2.5 py-2">
      <div className="flex items-start gap-2.5">
        <BaseballField
          first={Boolean(card.bases.first)}
          second={Boolean(card.bases.second)}
          third={Boolean(card.bases.third)}
          hits={hits}
        />


        <div className="min-w-0 flex-1 space-y-1">
          {card.batter ? <Chip player={card.batter} label="AB" /> : null}
          {card.pitcher ? <Chip player={card.pitcher} label="P" /> : null}
          {card.splits.length ? (
            <p className="truncate text-[11px] text-muted-foreground">
              {card.splits.map((s) => `${s.label} ${s.value}`).join(" · ")}
            </p>
          ) : null}
          {card.onDeck || card.inHole ? (
            <p className="truncate text-[11px] text-muted-foreground">
              {[card.onDeck ? `On deck ${card.onDeck.name}` : "", card.inHole ? `In hole ${card.inHole.name}` : ""]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>

        {card.pitches.length ? <StrikeZone pitches={card.pitches} /> : null}
      </div>

      {card.pitches.length ? (
        <div className="-mx-0.5 mt-1.5 flex gap-1 overflow-x-auto pb-0.5">
          {card.pitches.slice(0, 8).map((p, i) => (
            <span
              key={`${p.index}-${i}`}
              className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] leading-tight text-foreground"
            >
              <span className="text-muted-foreground">{p.index}</span> {p.result}
              {p.velocity ? <span className="text-muted-foreground"> {p.velocity}</span> : null}
            </span>
          ))}
        </div>
      ) : null}
      </div> : null}
    </section>
  );
}

/* --------------------------------------------------------------- football */

function Football({
  card,
  homeCode,
  awayCode,
  fallbackBallPct,
  plays = [],
}: {
  card: FootballSituation;
  homeCode?: string | undefined;
  awayCode?: string | undefined;
  fallbackBallPct?: number | null | undefined;
  plays?: FieldPlay[];
}) {
  const drive = currentDrive(plays);
  const newest = plays[0];
  // A brief highlight when the newest play was a score or a giveaway.
  const flash = newest?.isScoring ? "score" : newest?.isTurnover ? "turnover" : null;
  const [picked, setPicked] = useState<FieldPlay | null>(null);
  const playText = picked?.text || card.lastPlay;

  return (
    <Shell
      title="Drive"
      note={[card.possession ? `${card.possession} ball` : "", card.driveSummary || card.ballSpot]
        .filter(Boolean)
        .join(" · ")}
      right={
        <>
          {card.isRedZone ? (
            <span className="rounded bg-destructive px-1.5 text-[10px] font-bold uppercase leading-5 text-destructive-foreground">
              RZ
            </span>
          ) : null}
          {card.downDistance ? (
            <span className="rounded bg-muted px-2 text-[14px] font-bold leading-6 text-foreground">
              {card.downDistance}
            </span>
          ) : null}
          <span className="text-[11px] tabular-nums text-muted-foreground">
            TO {card.timeouts.away ?? "-"}/{card.timeouts.home ?? "-"}
          </span>
        </>
      }
    >
      <div className="live-visual-detail">
      <FootballField
        ballPct={card.ballPct ?? fallbackBallPct ?? null}
        firstDownPct={card.firstDownPct}
        homeCode={homeCode ?? ""}
        awayCode={awayCode ?? ""}
        redZone={card.isRedZone}
        label={card.ballSpot}
        drive={drive}
        flash={flash}
      />
      </div>

      {card.winPct != null ? (
        <WinChanceBar
          homePct={card.winPct}
          homeCode={homeCode ?? "Home"}
          awayCode={awayCode ?? "Away"}
          className="live-visual-detail mt-1"
        />
      ) : null}

      {drive.length > 1 ? (
        <div className="live-visual-detail mt-1 flex items-end gap-2">
          <DriveStrip drive={drive} onPick={(p) => setPicked((cur) => (cur?.sequence === p.sequence ? null : p))} />
          <span className="ml-auto shrink-0 truncate text-[10px] uppercase tracking-wide text-muted-foreground">
            {card.driveStart ? `from ${card.driveStart}` : `${drive.length} plays`}
          </span>
        </div>
      ) : null}

      {playText ? <p className="live-visual-detail mt-1 line-clamp-2 text-[11px] text-foreground/90">{playText}</p> : null}

      {card.leaders.length ? (
        <div className="live-visual-detail mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 max-[380px]:grid-cols-1">
          {card.leaders.slice(0, 2).map((p) => (
            <Chip key={p.id + p.sub} player={p} />
          ))}
        </div>
      ) : null}
    </Shell>
  );
}


/* ------------------------------------------------------------- basketball */

/** Slim "who's out there" row: five names with points and fouls. */
function OnCourtRow({ code, players }: { code: string; players: BasketballSituation["onCourt"]["home"] }) {
  if (!players.length) return null;
  return (
    <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {code}
      </span>
      {players.map((p) => (
        <span
          key={p.id + p.name}
          className={cn(
            "shrink-0 rounded px-1.5 py-0.5 text-[11px] leading-tight",
            p.trouble ? "bg-destructive/20 text-destructive" : "bg-muted text-foreground",
          )}
        >
          {p.name} <span className="tabular-nums text-muted-foreground">{p.pts}p</span>
          {p.fouls ? <span className="tabular-nums text-muted-foreground"> · {p.fouls}f</span> : null}
        </span>
      ))}
    </div>
  );
}

function Basketball({ card, plays = [], homeCode = "Home", awayCode = "Away" }: { card: BasketballSituation; plays?: FieldPlay[]; homeCode?: string | undefined; awayCode?: string | undefined }) {
  const shots = plays
    .filter((play) => play.shootingPlay && play.coordX != null && play.coordY != null)
    .slice(0, 60)
    .map<CourtShot>((play) => ({ key: play.sequence, x: play.coordX as number, y: play.coordY as number, made: play.shotMade ?? null, team: play.team, label: play.text }));
  return (
    <Shell
      title="Momentum"
      note={card.run || undefined}
      right={
        <>
          {card.clutch ? (
            <span className="rounded bg-destructive px-1.5 text-[10px] font-bold uppercase leading-5 text-destructive-foreground">
              Clutch
            </span>
          ) : null}
          {card.bonus.away ? <Badge>A bonus</Badge> : null}
          {card.bonus.home ? <Badge>H bonus</Badge> : null}
          <span className="text-[11px] tabular-nums text-muted-foreground">
            TO {card.timeouts.away ?? "-"}/{card.timeouts.home ?? "-"}
          </span>
        </>
      }
    >
      {/* The play feed is the main event: the shot chart only opens with the header. */}
      {shots.length ? <div className="live-visual-detail mb-1.5"><CourtMap shots={shots} homeCode={homeCode ?? "Home"} awayCode={awayCode ?? "Away"} caption={shots[0]?.label ?? ""} /></div> : null}
      <LineTable
        labels={card.periods.labels}
        rows={[
          { code: "Away", values: card.periods.away },
          { code: "Home", values: card.periods.home },
        ]}
      />

      <p className="live-visual-detail mt-0.5 text-[11px] tabular-nums text-muted-foreground">
        Team fouls {card.fouls.away ?? "-"}/{card.fouls.home ?? "-"}
      </p>

      {card.onCourt.away.length || card.onCourt.home.length ? (
        <div className="live-visual-detail mt-1.5 space-y-0.5">
          <OnCourtRow code={card.codes.away} players={card.onCourt.away} />
          <OnCourtRow code={card.codes.home} players={card.onCourt.home} />
        </div>
      ) : null}

      {card.hot.length ? (
        <div className="live-visual-detail mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 max-[380px]:grid-cols-1">
          {card.hot.map((p) => (
            <Chip key={p.id} player={p} />
          ))}
        </div>
      ) : null}

      {card.foulTrouble.length ? (
        <p className="live-visual-detail mt-1 truncate text-[11px] text-muted-foreground">
          Foul trouble: {card.foulTrouble.map((p) => `${p.name} (${p.detail})`).join(", ")}
        </p>
      ) : null}
    </Shell>
  );
}

/* ----------------------------------------------------------------- hockey */

function Hockey({
  card,
  puck,
  homeCode,
  awayCode,
  plays = [],
}: {
  card: HockeySituation;
  puck?: { x: number | null; y: number | null } | undefined;
  homeCode?: string | undefined;
  awayCode?: string | undefined;
  plays?: FieldPlay[];
}) {
  const shots = plays.filter((p) => p.coordX != null && p.coordY != null).slice(0, 40);
  return (
    <Shell title="On the ice" note={card.strength}>
      {puck || shots.length ? (
        <div className="live-visual-detail">
        <RinkMap
          x={puck?.x ?? null}
          y={puck?.y ?? null}
          shots={shots}
          homeCode={homeCode ?? ""}
          awayCode={awayCode ?? ""}
          className="mb-1.5"
        />
        </div>
      ) : null}

      {card.goalies.length ? (
        <div className="live-visual-detail grid grid-cols-2 gap-x-3 gap-y-0.5 max-[380px]:grid-cols-1">
          {card.goalies.map((g) => (
            <Chip key={g.id} player={g} />
          ))}
        </div>
      ) : null}

      {card.shots.labels.length ? (
        <div className="live-visual-detail mt-1.5">
          <LineTable
            labels={card.shots.labels}
            rows={[
              { code: "Away", values: card.shots.away },
              { code: "Home", values: card.shots.home },
            ]}
          />
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Shots by period</p>
        </div>
      ) : null}

      {card.penalties.length ? (
        <ul className="live-visual-detail mt-1.5 space-y-0.5 text-[11px]">
          {card.penalties.map((p, i) => (
            <li key={i} className="truncate">
              <span className="font-semibold text-foreground">{p.team}</span>{" "}
              <span className="text-muted-foreground">{p.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Shell>
  );
}

function Soccer({ card, homeCode = "Home", awayCode = "Away" }: { card: SoccerSituation; homeCode?: string | undefined; awayCode?: string | undefined }) {
  const [lineups, setLineups] = useState(false);
  const hasXi = (card.xi?.length ?? 0) > 0;
  const row = (label: string, away: string | number, home: string | number, awayN: number, homeN: number) => {
    const total = awayN + homeN;
    const awayPct = total > 0 ? (awayN / total) * 100 : 50;
    return (
      <div key={label} className="space-y-0.5">
        <div className="flex items-center justify-between text-[11px] tabular-nums">
          <span className="font-semibold">{away}</span>
          <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
          <span className="font-semibold">{home}</span>
        </div>
        <div className="flex h-1 overflow-hidden rounded-full bg-muted">
          <span className="h-full bg-foreground/70" style={{ width: `${awayPct}%` }} />
          <span className="h-full flex-1 bg-primary/70" />
        </div>
      </div>
    );
  };
  return (
    <Shell
      title="Match flow"
      forceOpen={lineups}
      note={card.formation.away || card.formation.home ? `${awayCode} ${card.formation.away || "—"} · ${homeCode} ${card.formation.home || "—"}` : "Live team stats"}
      right={(hasXi || card.lineups.home.length > 0) ? <button type="button" onClick={() => setLineups((value) => !value)} className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase text-foreground">{lineups ? "Stats" : "Lineups"}</button> : undefined}
    >
      {lineups ? (
        hasXi ? (
          <SoccerPitch xi={card.xi!} />
        ) : (
          <div className="grid grid-cols-2 gap-3"><div><p className="mb-1 text-[9px] font-bold uppercase text-muted-foreground">{awayCode}</p>{card.lineups.away.map((player) => <Chip key={player.id} player={player} />)}</div><div><p className="mb-1 text-[9px] font-bold uppercase text-muted-foreground">{homeCode}</p>{card.lineups.home.map((player) => <Chip key={player.id} player={player} />)}</div></div>
        )
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground"><span>{awayCode}</span><span>{homeCode}</span></div>
          {card.possession.home != null || card.possession.away != null
            ? row("Possession", `${card.possession.away ?? "—"}%`, `${card.possession.home ?? "—"}%`, card.possession.away ?? 0, card.possession.home ?? 0)
            : null}
          {row("Shots", card.shots.away, card.shots.home, card.shots.away, card.shots.home)}
          {row("On target", card.shots.awayOnTarget, card.shots.homeOnTarget, card.shots.awayOnTarget, card.shots.homeOnTarget)}
          {row("Corners", card.corners.away, card.corners.home, card.corners.away, card.corners.home)}
          {row("Cards", card.cards.away, card.cards.home, card.cards.away, card.cards.home)}
        </div>
      )}
    </Shell>
  );
}

/* ------------------------------------------------------------------ final */

function Final({ card }: { card: FinalSummary }) {
  return (
    <Shell title="Final summary" note={card.moment || undefined}>
      <LineTable
        labels={card.periods.labels}
        rows={[
          { code: card.awayCode || "Away", values: card.periods.away },
          { code: card.homeCode || "Home", values: card.periods.home },
        ]}
      />
      {card.moment ? (
        <p className="mt-1.5 line-clamp-2 rounded bg-muted/50 px-2 py-1 text-[11px] text-foreground">
          {card.moment}
        </p>
      ) : null}
      {card.leaders.length ? (
        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 max-[380px]:grid-cols-1">
          {card.leaders.map((p, i) => (
            <Chip key={`${p.id}-${i}`} player={p} />
          ))}
        </div>
      ) : null}
    </Shell>
  );
}

/* ------------------------------------------------------------- dispatcher */

export function SituationPanel({
  card,
  homeCode,
  awayCode,
  puck,
  fallbackBallPct,
  plays = [],
}: {
  card: SituationCard | null | undefined;
  fallbackBallPct?: number | null | undefined;
  homeCode?: string | undefined;
  awayCode?: string | undefined;
  puck?: { x: number | null; y: number | null } | undefined;
  /** The game's plays, newest first, for the surface graphics. */
  plays?: FieldPlay[];
}) {
  if (!card) return null;
  switch (card.kind) {
    case "mlb":
      return <Mlb card={card} plays={plays} />;
    case "football":
      return (
        <Football
          card={card}
          homeCode={homeCode}
          awayCode={awayCode}
          fallbackBallPct={fallbackBallPct}
          plays={plays}
        />
      );
     case "basketball":
       return <Basketball card={card} plays={plays} homeCode={homeCode} awayCode={awayCode} />;
    case "hockey":
      return <Hockey card={card} puck={puck} homeCode={homeCode} awayCode={awayCode} plays={plays} />;
    case "soccer":
      return <Soccer card={card} homeCode={homeCode} awayCode={awayCode} />;
    case "final":
      return <Final card={card} />;

    default:
      return null;
  }
}
