import { useMemo } from "react";

interface Leader {
  team: string;
  label: string;
  player: string;
  stat: string;
  headshot: string;
}

/** Live/final top performers, grouped by team, from the scoreboard feed. */
export function GameLeaders({
  leaders,
  awayCode,
  homeCode,
  live,
}: {
  leaders: Leader[];
  awayCode: string;
  homeCode: string;
  live: boolean;
}) {
  if (leaders.length === 0) return null;
  const sides = [awayCode, homeCode].map((code) => ({ code, rows: leaders.filter((l) => l.team === code).slice(0, 3) }));
  if (sides.every((s) => s.rows.length === 0)) return null;
  return (
    <section className="mt-2 border-t border-border/70 pt-2">
      <h2 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
        Game leaders
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {sides.map((s) => (
          <ul key={s.code} className="min-w-0 space-y-1.5">
            <li className="text-[10px] font-semibold uppercase text-muted-foreground">{s.code}</li>
            {s.rows.map((l) => (
              <li key={`${l.label}-${l.player}`} className="flex min-w-0 items-center gap-1.5">
                {l.headshot ? (
                  <img src={l.headshot} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full bg-surface-2 object-cover" />
                ) : (
                  <span className="h-8 w-8 shrink-0 rounded-full bg-surface-2" />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold leading-tight">{l.player}</span>
                  <span className="block truncate text-[10px] leading-tight text-muted-foreground">{l.stat}</span>
                </span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}

interface MomentumPlay {
  sequence: number;
  period: number;
  homeScore: number;
  awayScore: number;
}

interface InsightPlay extends MomentumPlay {
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  athleteName?: string;
  team: string;
}

/** Small evidence-based reads that break up the feed without inventing analysis. */
export function GameInsightCards({
  plays,
  homeCode,
  awayCode,
  live,
}: {
  plays: InsightPlay[];
  homeCode: string;
  awayCode: string;
  live: boolean;
}) {
  if (plays.length < 3) return null;
  const chronological = [...plays].sort((a, b) => a.sequence - b.sequence);
  const latest = chronological[chronological.length - 1];
  if (!latest) return null;
  const margin = latest.homeScore - latest.awayScore;
  const scoring = chronological.filter((play) => play.isScoring);
  const turningPoint = [...chronological].reverse().find((play) => play.isTurnover) ?? scoring[scoring.length - 1];
  const recent = chronological.slice(-8);
  const homeEvents = recent.filter((play) => play.team === homeCode).length;
  const awayEvents = recent.filter((play) => play.team === awayCode).length;
  const control = homeEvents === awayEvents ? "The recent action is evenly split." : `${homeEvents > awayEvents ? homeCode : awayCode} has driven more of the recent action.`;
  const outlook = margin === 0 ? "Level game — the next major moment can swing it." : `${margin > 0 ? homeCode : awayCode} leads by ${Math.abs(margin)}${live ? "; game state now favors protecting that edge." : "."}`;
  const cards = [
    turningPoint ? { label: "Why it matters", text: turningPoint.text } : null,
    { label: "Game control", text: control },
    { label: live ? "Game outlook" : "Final margin", text: outlook },
  ].filter((card): card is { label: string; text: string } => Boolean(card));
  return (
    <section className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3" aria-label="Game analysis">
      {cards.map((card) => (
        <div key={card.label} className="border-l-2 border-primary bg-surface-2/55 px-2.5 py-2">
          <p className="text-[9px] font-bold uppercase text-primary">{card.label}</p>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">{card.text}</p>
        </div>
      ))}
    </section>
  );
}

/** Score margin across the game, built from the stored plays. Home above the line. */
export function MomentumChart({
  plays,
  homeCode,
  awayCode,
  homeColor,
  awayColor,
}: {
  plays: MomentumPlay[];
  homeCode: string;
  awayCode: string;
  homeColor: string;
  awayColor: string;
}) {
  const points = useMemo(() => {
    const sorted = [...plays].sort((a, b) => a.sequence - b.sequence);
    const out: Array<{ i: number; m: number; period: number }> = [{ i: 0, m: 0, period: sorted[0]?.period ?? 1 }];
    let last = 0;
    sorted.forEach((p, i) => {
      const m = (p.homeScore ?? 0) - (p.awayScore ?? 0);
      if (m !== last || i === sorted.length - 1) out.push({ i: i + 1, m, period: p.period });
      last = m;
    });
    return { out, n: Math.max(1, sorted.length) };
  }, [plays]);

  if (plays.length < 6 || points.out.length < 3) return null;
  const W = 320;
  const H = 72;
  const max = Math.max(3, ...points.out.map((p) => Math.abs(p.m)));
  const x = (i: number) => (i / points.n) * W;
  const y = (m: number) => H / 2 - (m / max) * (H / 2 - 4);
  const path = points.out.map((p, k) => `${k === 0 ? "M" : "L"}${x(p.i).toFixed(1)},${y(p.m).toFixed(1)}`).join(" ");
  const breaks = points.out.filter((p, k) => k > 0 && p.period !== points.out[k - 1]!.period).map((p) => x(p.i));
  const biggest = points.out.reduce((b, p) => (Math.abs(p.m) > Math.abs(b.m) ? p : b), points.out[0]!);
  const hc = homeColor || "var(--primary)";
  const ac = awayColor || "var(--muted-foreground)";

  return (
    <section className="mt-2 border-t border-border/70 pt-2">
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span>Momentum</span>
        <span className="text-[10px] normal-case tracking-normal">
          Biggest lead: {biggest.m === 0 ? "none" : `${biggest.m > 0 ? homeCode : awayCode} by ${Math.abs(biggest.m)}`}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[72px] w-full" preserveAspectRatio="none" role="img" aria-label="Score margin through the game">
        <defs>
          <clipPath id="mom-top"><rect x="0" y="0" width={W} height={H / 2} /></clipPath>
          <clipPath id="mom-bot"><rect x="0" y={H / 2} width={W} height={H / 2} /></clipPath>
        </defs>
        {breaks.map((bx, k) => (
          <line key={k} x1={bx} x2={bx} y1={0} y2={H} stroke="var(--border)" strokeDasharray="2 3" />
        ))}
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="var(--border)" />
        <path d={`${path} L${W},${H / 2} L0,${H / 2} Z`} fill={hc} opacity={0.25} clipPath="url(#mom-top)" />
        <path d={`${path} L${W},${H / 2} L0,${H / 2} Z`} fill={ac} opacity={0.25} clipPath="url(#mom-bot)" />
        <path d={path} fill="none" stroke="var(--foreground)" strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex justify-between text-[9px] uppercase text-muted-foreground">
        <span>▲ {homeCode}</span>
        <span>▼ {awayCode}</span>
      </div>
    </section>
  );
}

/** Weather and key injuries for the pregame screen. */
export function PreviewNotes({
  weather,
  injuries,
}: {
  weather: string;
  injuries: Array<{ team: string; player: string; position: string; status: string }>;
}) {
  if (!weather && injuries.length === 0) return null;
  return (
    <section className="mt-2 border-t border-border/70 pt-2">
      {weather && (
        <p className="mb-2 text-[12px]">
          <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Weather</span>
          {weather}
        </p>
      )}
      {injuries.length > 0 && (
        <>
          <h2 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Injury report</h2>
          <ul className="space-y-1">
            {injuries.map((i, k) => (
              <li key={`${i.player}-${k}`} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="truncate">
                  <span className="mr-1.5 text-[10px] uppercase text-muted-foreground">{i.team}</span>
                  {i.player}
                  {i.position && <span className="ml-1 text-[10px] text-muted-foreground">{i.position}</span>}
                </span>
                <span
                  className={`shrink-0 text-[10px] font-semibold uppercase ${
                    /out/i.test(i.status) ? "text-destructive" : "text-muted-foreground"
                  }`}
                >
                  {i.status}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
