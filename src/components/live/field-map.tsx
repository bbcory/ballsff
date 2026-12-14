/**
 * The little live playing-surface graphics that sit under the scoreboard.
 *
 * Football gets a full 100-yard field with both end zones, the first down line,
 * the current drive drawn behind the ball and a ball that slides to its new
 * spot. Hockey gets a real rink with the game's shots on it, baseball gets a
 * diamond with runners and where balls in play have landed.
 *
 * Everything here is purely visual: the data arrives as props. Nothing moves on
 * its own, and all movement is switched off when the phone asks for less motion.
 */

import { cn } from "@/lib/utils";

/** One play, reduced to only what a surface graphic needs. */
export interface FieldPlay {
  sequence: string | number;
  team: string;
  text: string;
  startPct: number | null;
  endPct: number | null;
  downDistance: string;
  isScoring: boolean;
  isTurnover: boolean;
  coordX: number | null;
  coordY: number | null;
  shootingPlay?: boolean;
  shotMade?: boolean | null;
  period?: number;
}

function clampPct(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, value));
}

/** Smooth movement, unless the phone is set to reduce motion. */
const MOVE = "transition-[left,top,width] duration-700 ease-out motion-reduce:transition-none";

/* ---------------------------------------------------------------- football */

/**
 * Pull the plays belonging to the possession that is happening right now:
 * newest first, stopping as soon as the ball changes hands.
 */
export function currentDrive(plays: FieldPlay[]): FieldPlay[] {
  const withTeam = plays.filter((p) => p.team && (p.startPct != null || p.endPct != null));
  const team = withTeam[0]?.team;
  if (!team) return [];
  const out: FieldPlay[] = [];
  for (const play of withTeam) {
    if (play.team !== team) break;
    out.push(play);
    if (play.isTurnover || play.isScoring) break;
  }
  return out.reverse(); // oldest first, the order a drive is read in
}

/** How a single play went, in the direction the offence is actually moving. */
function playGain(play: FieldPlay, direction: number) {
  if (play.startPct == null || play.endPct == null) return null;
  return (play.endPct - play.startPct) * direction;
}

export function FootballField({
  ballPct,
  firstDownPct,
  homeCode,
  awayCode,
  possession,
  redZone = false,
  label,
  drive = [],
  flash = null,
  className,
}: {
  ballPct: number | null;
  firstDownPct?: number | null;
  homeCode?: string;
  awayCode?: string;
  possession?: string;
  redZone?: boolean;
  label?: string;
  /** Plays of the possession in progress, oldest first. */
  drive?: FieldPlay[];
  /** Brief highlight after something big. */
  flash?: "score" | "turnover" | null;
  className?: string;
}) {
  const ball = clampPct(ballPct);
  const first = clampPct(firstDownPct ?? null);
  if (ball === null) return null;

  // The playing surface sits between the two end zones, each a tenth of the
  // graphic, so a yard line maps cleanly onto the middle 80%.
  const toLeft = (pct: number) => 10 + (pct / 100) * 80;
  // Which way the offence is moving, so the arrow and the trail point right.
  const towardHome = first !== null ? first >= ball : true;
  const driveStart = clampPct(drive[0]?.startPct ?? null);
  const trailFrom = driveStart !== null ? Math.min(driveStart, ball) : null;
  const trailTo = driveStart !== null ? Math.max(driveStart, ball) : null;

  return (
    <div className={cn("space-y-1", className)}>
      <div
        className={cn(
          "relative h-14 overflow-hidden rounded-md border bg-[hsl(var(--chart-2)/0.18)] transition-colors duration-500 motion-reduce:transition-none",
          flash === "score" && "border-primary bg-primary/25",
          flash === "turnover" && "border-destructive bg-destructive/20",
          !flash && "border-border/70",
        )}
      >
        {/* End zones */}
        <div className="absolute inset-y-0 left-0 flex w-[10%] items-center justify-center bg-primary/25">
          <span className="rotate-180 text-[8px] font-bold uppercase tracking-wide text-foreground/70 [writing-mode:vertical-rl]">
            {awayCode ?? ""}
          </span>
        </div>
        <div className="absolute inset-y-0 right-0 flex w-[10%] items-center justify-center bg-primary/25">
          <span className="text-[8px] font-bold uppercase tracking-wide text-foreground/70 [writing-mode:vertical-rl]">
            {homeCode ?? ""}
          </span>
        </div>

        {/* Yard lines every 10, with numbers at the 20s */}
        {Array.from({ length: 9 }, (_, i) => (i + 1) * 10).map((yard) => (
          <span key={yard} className="absolute inset-y-1 w-px bg-foreground/20" style={{ left: `${toLeft(yard)}%` }} />
        ))}
        {[20, 50, 80].map((yard) => (
          <span
            key={`n${yard}`}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[8px] font-semibold tabular-nums text-foreground/35"
            style={{ left: `${toLeft(yard)}%` }}
          >
            {yard === 50 ? 50 : 20}
          </span>
        ))}

        {/* Red zone shading nearest the target end zone */}
        {redZone ? (
          <span
            className="absolute inset-y-0 w-[16%] bg-destructive/20"
            style={{ left: towardHome ? `${toLeft(80)}%` : `${toLeft(0)}%` }}
          />
        ) : null}

        {/* How far this drive has come */}
        {trailFrom !== null && trailTo !== null && trailTo - trailFrom > 0.5 ? (
          <span
            className={cn("absolute inset-y-[30%] rounded-sm bg-primary/30", MOVE)}
            style={{ left: `${toLeft(trailFrom)}%`, width: `${((trailTo - trailFrom) / 100) * 80}%` }}
          />
        ) : null}
        {driveStart !== null ? (
          <span
            className={cn("absolute inset-y-[22%] w-px bg-foreground/40", MOVE)}
            style={{ left: `${toLeft(driveStart)}%` }}
          />
        ) : null}

        {/* First down line */}
        {first !== null ? (
          <span className={cn("absolute inset-y-0 w-[2px] bg-chart-2", MOVE)} style={{ left: `${toLeft(first)}%` }} />
        ) : null}

        {/* Line of scrimmage + ball */}
        <span
          className={cn("absolute inset-y-0 w-[2px] bg-foreground/70", MOVE)}
          style={{ left: `${toLeft(ball)}%` }}
        />
        <span
          className={cn(
            "absolute top-1/2 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[50%/60%] bg-[#7a4a22] text-[7px] font-bold text-white shadow",
            MOVE,
          )}
          style={{ left: `${toLeft(ball)}%` }}
        >
          {towardHome ? "›" : "‹"}
        </span>
      </div>
      {label || possession ? (
        <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
          {[possession ? `${possession} ball` : "", label].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Slim broadcast field track for the scoreboard: yard ticks, the drive so far,
 * the line to gain, and the offence's logo riding on the ball spot.
 */
export function MicroFootballField({
  ballPct,
  firstDownPct,
  driveStartPct,
  logo,
  code,
  color,
  redZone = false,
  className,
}: {
  ballPct: number | null;
  firstDownPct?: number | null;
  driveStartPct?: number | null;
  logo?: string | undefined;
  code?: string | undefined;
  color?: string | undefined;
  redZone?: boolean;
  className?: string;
}) {
  const ball = clampPct(ballPct);
  if (ball === null) return null;
  const first = clampPct(firstDownPct ?? null);
  const start = clampPct(driveStartPct ?? null);
  // 0 and 100 are the goal lines; leave a little room for the end-zone label.
  const x = (pct: number) => 4 + (pct / 100) * 92;
  const towardHome = first !== null ? first >= ball : true;
  const toGain: [number, number] | null = first !== null ? [Math.min(ball, first), Math.max(ball, first)] : null;
  const trail: [number, number] | null = start !== null ? [Math.min(start, ball), Math.max(start, ball)] : null;
  const ticks = [10, 20, 30, 40, 50, 60, 70, 80, 90];
  const labels: Array<[number, string]> = [[0, "G"], [20, "20"], [50, "50"], [80, "20"], [100, "G"]];

  return (
    <div className={cn("relative h-9 select-none", className)} aria-label={`Ball at ${Math.round(ball)} percent of the field`}>
      {/* track */}
      <div className="absolute inset-x-0 top-[9px] h-[3px] rounded-full bg-muted-foreground/25" />
      {redZone ? (
        <div className="absolute top-[9px] h-[3px] rounded-full bg-destructive/50" style={{ left: `${x(towardHome ? 80 : 0)}%`, width: `${0.2 * 92}%` }} />
      ) : null}
      {trail && trail[1] - trail[0] > 0.5 ? (
        <div className={cn("absolute top-[9px] h-[3px] bg-foreground/35", MOVE)} style={{ left: `${x(trail[0])}%`, width: `${((trail[1] - trail[0]) / 100) * 92}%` }} />
      ) : null}
      {toGain ? (
        <div className={cn("absolute top-[8px] h-[5px] rounded-full bg-chart-2", MOVE)} style={{ left: `${x(toGain[0])}%`, width: `${((toGain[1] - toGain[0]) / 100) * 92}%` }} />
      ) : null}
      {ticks.map((t) => (
        <span key={t} className="absolute top-[5px] h-[11px] w-px bg-muted-foreground/40" style={{ left: `${x(t)}%` }} />
      ))}
      {first !== null ? (
        <span className={cn("absolute top-[2px] h-[17px] w-[2px] rounded bg-warning", MOVE)} style={{ left: `${x(first)}%` }} />
      ) : null}
      {labels.map(([p, l], i) => (
        <span key={i} className="absolute top-[21px] -translate-x-1/2 text-[9px] font-semibold tabular-nums text-muted-foreground" style={{ left: `${x(p)}%` }}>
          {l}
        </span>
      ))}
      {/* ball: the offence's logo token */}
      <span
        className={cn("absolute top-[10px] flex size-[22px] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border-2 border-background bg-surface shadow-md ring-1 ring-foreground/20", MOVE)}
        style={{ left: `${x(ball)}%`, borderColor: color || undefined }}
      >
        {logo ? <img loading="lazy" decoding="async" src={logo} alt="" className="size-[16px] object-contain" /> : <span className="text-[7px] font-bold text-foreground">{code}</span>}
      </span>
    </div>
  );
}

/** Live win chance, as one thin bar with both team codes on it. */
export function WinChanceBar({
  homePct,
  homeCode,
  awayCode,
  className,
}: {
  homePct: number | null;
  homeCode: string;
  awayCode: string;
  className?: string;
}) {
  const home = clampPct(homePct);
  if (home === null) return null;
  const away = 100 - home;
  const leader = home >= away ? homeCode : awayCode;
  const leaderPct = Math.round(Math.max(home, away));
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span className="shrink-0 text-[9px] font-semibold uppercase text-muted-foreground">{awayCode}</span>
      <span className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className={cn("absolute inset-y-0 left-0 rounded-full bg-chart-2", MOVE)}
          style={{ width: `${away}%` }}
        />
        <span
          className={cn("absolute inset-y-0 right-0 rounded-full bg-primary", MOVE)}
          style={{ width: `${home}%` }}
        />
      </span>
      <span className="shrink-0 text-[9px] font-semibold uppercase text-muted-foreground">{homeCode}</span>
      <span className="shrink-0 text-[10px] font-semibold tabular-nums text-foreground">
        {leader} {leaderPct}%
      </span>
    </div>
  );
}

/**
 * The drive told as one row of ticks — a tick per play, tall for a gain, short
 * for a loss, marked for first downs, turnovers and scores. Tap one to read it.
 */
export function DriveStrip({
  drive,
  onPick,
  className,
}: {
  drive: FieldPlay[];
  onPick?: (play: FieldPlay) => void;
  className?: string;
}) {
  if (drive.length < 2) return null;
  const first = drive[0];
  const last = drive[drive.length - 1];
  const span = (last?.endPct ?? 0) - (first?.startPct ?? 0);
  const direction = span === 0 ? 1 : Math.sign(span);

  return (
    <div className={cn("flex h-[14px] items-end gap-[3px] overflow-x-auto", className)}>
      {drive.map((play) => {
        const gain = playGain(play, direction);
        const big = gain !== null && Math.abs(gain) >= 4;
        const height = gain === null ? 6 : Math.max(4, Math.min(13, 5 + Math.abs(gain)));
        const firstDown = /1st\s*(&|and)/i.test(play.downDistance) && (gain ?? 0) > 0;
        return (
          <button
            key={String(play.sequence)}
            type="button"
            onClick={() => onPick?.(play)}
            title={play.text}
            aria-label={play.text}
            className={cn(
              "w-[5px] shrink-0 rounded-sm",
              play.isScoring
                ? "bg-primary"
                : play.isTurnover
                  ? "bg-destructive"
                  : gain === null
                    ? "bg-muted-foreground/50"
                    : gain > 0
                      ? big
                        ? "bg-chart-2"
                        : "bg-chart-2/60"
                      : "bg-destructive/60",
              firstDown && "ring-1 ring-foreground/50",
            )}
            style={{ height }}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ hockey */

/** A rink with the game's shots on it and the last play marked. */
export function RinkMap({
  x,
  y,
  shots = [],
  homeCode,
  awayCode,
  className,
}: {
  x: number | null;
  y: number | null;
  shots?: FieldPlay[];
  homeCode?: string;
  awayCode?: string;
  className?: string;
}) {
  const px = clampPct(x);
  const py = clampPct(y);
  const plotted = shots.filter((s) => s.coordX != null && s.coordY != null).slice(0, 40);
  if (px === null && plotted.length === 0) return null;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="relative h-[68px] w-full overflow-hidden rounded-[22px] border border-border/70 bg-[hsl(var(--chart-1)/0.12)]">
        {/* Centre red line and the two blue lines */}
        <span className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-destructive/50" />
        <span className="absolute inset-y-0 left-[26%] w-[2px] bg-primary/60" />
        <span className="absolute inset-y-0 right-[26%] w-[2px] bg-primary/60" />
        {/* Goal lines */}
        <span className="absolute inset-y-2 left-[8%] w-px bg-destructive/40" />
        <span className="absolute inset-y-2 right-[8%] w-px bg-destructive/40" />
        {/* Creases */}
        <span className="absolute left-[8%] top-1/2 h-4 w-3 -translate-y-1/2 rounded-r-full border border-primary/50 bg-primary/10" />
        <span className="absolute right-[8%] top-1/2 h-4 w-3 -translate-y-1/2 rounded-l-full border border-primary/50 bg-primary/10" />
        {/* Centre circle and the four face-off dots */}
        <span className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-destructive/40" />
        {[
          { left: "17%", top: "26%" },
          { left: "17%", top: "74%" },
          { left: "83%", top: "26%" },
          { left: "83%", top: "74%" },
        ].map((pos) => (
          <span
            key={`${pos.left}${pos.top}`}
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-destructive/30"
            style={pos}
          />
        ))}

        {/* Shots, goals filled brighter */}
        {plotted.map((s, i) => (
          <span
            key={String(s.sequence)}
            title={s.text}
            className={cn(
              "absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border",
              s.isScoring
                ? "border-primary bg-primary"
                : s.shotMade
                  ? "border-chart-2 bg-chart-2/70"
                  : "border-muted-foreground bg-transparent",
              i < 6 ? "opacity-100" : "opacity-40",
            )}
            style={{ left: `${clampPct(s.coordX)}%`, top: `${clampPct(s.coordY)}%` }}
          />
        ))}

        {/* Where the last play happened */}
        {px !== null && py !== null ? (
          <span
            className={cn(
              "absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow ring-2 ring-foreground/30",
              MOVE,
            )}
            style={{ left: `${px}%`, top: `${py}%` }}
          />
        ) : null}
      </div>
      {plotted.length ? (
        <p className="flex items-center justify-between text-[9px] uppercase tracking-wide text-muted-foreground">
          <span>
            {awayCode ?? ""} {awayCode && homeCode ? "·" : ""} {homeCode ?? ""} shots
          </span>
          <span>Filled = goal</span>
        </p>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- baseball */

/** The diamond with runners on it, plus where balls in play have landed. */
export function BaseballField({
  first,
  second,
  third,
  hits = [],
  className,
}: {
  first: boolean;
  second: boolean;
  third: boolean;
  /** Balls in play with a location, newest first. */
  hits?: FieldPlay[];
  className?: string;
}) {
  const plotted = hits.filter((h) => h.coordX != null && h.coordY != null).slice(0, 18);
  const base = (on: boolean, style: React.CSSProperties) => (
    <span
      className={cn(
        "absolute size-[9px] rotate-45 rounded-[2px] border",
        on ? "border-primary bg-primary" : "border-border bg-muted",
      )}
      style={style}
    />
  );

  return (
    <div className={cn("relative size-16 shrink-0 overflow-hidden rounded-md border border-border/70", className)}>
      {/* Outfield grass, then the infield wedge inside it */}
      <span className="absolute inset-0 bg-[hsl(var(--chart-2)/0.16)]" />
      <span className="absolute inset-x-[10%] bottom-0 top-[38%] bg-[hsl(var(--chart-1)/0.14)] [clip-path:polygon(50%_100%,0_25%,100%_25%)]" />
      {/* Foul lines out of home plate */}
      <span className="absolute bottom-[6%] left-1/2 h-[92%] w-px origin-bottom -rotate-45 bg-foreground/25" />
      <span className="absolute bottom-[6%] left-1/2 h-[92%] w-px origin-bottom rotate-45 bg-foreground/25" />

      {/* Where balls in play have landed */}
      {plotted.map((h, i) => (
        <span
          key={String(h.sequence)}
          title={h.text}
          className={cn(
            "absolute size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full",
            h.isScoring ? "bg-primary" : "bg-foreground/70",
            i < 4 ? "opacity-100" : "opacity-45",
          )}
          style={{ left: `${clampPct(h.coordX)}%`, top: `${clampPct(h.coordY)}%` }}
        />
      ))}

      {base(second, { left: "50%", top: "30%", transform: "translate(-50%, -50%) rotate(45deg)" })}
      {base(third, { left: "26%", top: "56%", transform: "translate(-50%, -50%) rotate(45deg)" })}
      {base(first, { left: "74%", top: "56%", transform: "translate(-50%, -50%) rotate(45deg)" })}
      <span
        className="absolute size-[8px] rounded-[2px] border border-border bg-foreground/60"
        style={{ left: "50%", top: "80%", transform: "translate(-50%, -50%) rotate(45deg)" }}
      />
    </div>
  );
}
