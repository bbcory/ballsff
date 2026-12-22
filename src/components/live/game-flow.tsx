import { isHoops } from "@/lib/sports-config";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { gameScoreSeriesQuery } from "@/lib/sports-scores-queries";
import { Flame } from "lucide-react";

import { gameFlow, periodCount, totalSeconds } from "@/lib/game-flow";
import { periodText, type SportKey } from "@/lib/sports-config";
import type { LivePlay } from "@/components/live/play-row";

type Side = { code: string; name: string; logo: string };


function Logo({ side, className = "size-7" }: { side: Side; className?: string }) {
  return side.logo ? <img loading="lazy" decoding="async" src={side.logo} alt={side.code} className={`${className} shrink-0 object-contain`} /> : <span className="font-display text-[12px] uppercase">{side.code}</span>;
}

function mmss(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function at(sport: SportKey, period: number, clock: string) {
  return `${clock ? `${clock} ` : ""}${periodText(sport, period, "")}`;
}

/** Real-style game flow: differential, leads, broadcast, runs, shot chart. */
export function GameFlowSections({
  sport,
  plays,
  away,
  home,
  broadcast,
  slot,
  gameId,
  competition = "",
  live = false,
}: {
  sport: SportKey;
  plays: LivePlay[];
  away: Side;
  home: Side;
  broadcast?: string;
  /** "top" renders differential/leads/broadcast; "bottom" renders run/shots/runs. */
  slot: "top" | "bottom";
  /** With a game id the flow reads every play's score, not just the plays the feed has loaded. */
  gameId?: string;
  competition?: string;
  live?: boolean;
}) {
  const series = useQuery({ ...gameScoreSeriesQuery(sport, gameId ?? "", live, competition), enabled: Boolean(gameId) });
  const flowPlays = useMemo(() => {
    const all = series.data?.plays;
    if (!all?.length) return plays;
    // The full list plus anything newer the feed already has.
    const newest = all[all.length - 1]!.sequence;
    return [...all, ...plays.filter((p) => p.sequence > newest)];
  }, [series.data, plays]);
  const flow = useMemo(() => gameFlow(sport, flowPlays, isHoops(sport) ? 8 : 3), [sport, flowPlays]);
  const scored = flow.points.length > 1;

  if (slot === "top") {
    return (
      <>
        {scored ? <Differential sport={sport} flow={flow} away={away} home={home} /> : null}
        {scored && (flow.biggest.away || flow.biggest.home) ? (
          <section className="border-t border-border/60 px-1 pt-3">
            <h3 className="text-[15px] font-semibold text-muted-foreground">
              Biggest leads <span className="font-normal">· {flow.leadChanges} lead change{flow.leadChanges === 1 ? "" : "s"}</span>
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {([[away, flow.biggest.away], [home, flow.biggest.home]] as const).map(([side, lead]) => (
                <div key={side.code} className="flex items-center gap-2">
                  <Logo side={side} className="size-8" />
                  {lead ? (
                    <p className="tabular-nums"><span className="text-[18px] font-bold text-foreground">{lead.lead}</span> <span className="text-[13px] text-muted-foreground">at {at(sport, lead.period, lead.clock)}</span></p>
                  ) : <p className="text-[13px] text-muted-foreground">Never led</p>}
                </div>
              ))}
            </div>
          </section>
        ) : null}
        {broadcast ? (
          <section className="border-t border-border/60 px-1 pt-3">
            <h3 className="text-[15px] font-semibold text-muted-foreground">Broadcasts</h3>
            <p className="mt-1 text-[15px] text-foreground">{broadcast}</p>
          </section>
        ) : null}
      </>
    );
  }

  return (
    <>
      {flow.active ? (
        <section className="border-t border-border/60 px-1 pt-3">
          <h3 className="text-[15px] font-semibold text-muted-foreground">Active run</h3>
          <div className="mt-2 flex items-center gap-3">
            <Logo side={flow.active.team === "away" ? away : home} className="size-9" />
            <div>
              <p className="text-[11px] text-muted-foreground">{(flow.active.team === "away" ? away : home).name}</p>
              <p className="tabular-nums">
                <span className="text-[18px] font-bold text-foreground">{flow.active.pts} - {flow.active.opp}</span>
                <span className="text-[14px] text-muted-foreground"> in last {mmss(flow.active.seconds)}</span>
                {flow.active.pts - flow.active.opp >= 10 ? <Flame className="ml-1 inline size-4 text-warning" aria-label="Hot run" /> : null}
              </p>
            </div>
          </div>
        </section>
      ) : null}
      {isHoops(sport) ? <ShotChart sport={sport} plays={plays} away={away} home={home} /> : null}
      {flow.runs.length > 0 ? (
        <section className="border-t border-border/60 px-1 pt-3">
          <h3 className="text-[15px] font-semibold text-muted-foreground">Runs</h3>
          <ul className="mt-2 space-y-2">
            {[...flow.runs].slice(0, 6).sort((a, b) => a.start.sequence - b.start.sequence).map((r, i) => (
              <li key={i} className="flex items-center gap-3 tabular-nums">
                <Logo side={r.team === "away" ? away : home} />
                <span className="text-[16px] font-bold text-foreground">{r.pts}-{r.opp}</span>
                <span className="truncate text-[13px] text-muted-foreground">{at(sport, r.start.period, r.start.clock)} to {at(sport, r.end.period, r.end.clock)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function Differential({ sport, flow, away, home }: { sport: SportKey; flow: ReturnType<typeof gameFlow>; away: Side; home: Side }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 320, H = 120, mid = H / 2;
  const max = Math.max(5, ...flow.points.map((p) => Math.abs(p.diff)));
  const end = Math.max(flow.end, totalSeconds(sport, periodCount(sport)));
  const x = (t: number) => (t / end) * W;
  const y = (d: number) => mid - (d / max) * (mid - 6);
  // Step line: the margin holds until the next score.
  let d = `M0 ${mid}`;
  for (let i = 1; i < flow.points.length; i++) {
    const p = flow.points[i]!;
    d += ` L${x(p.t).toFixed(1)} ${y(flow.points[i - 1]!.diff).toFixed(1)} L${x(p.t).toFixed(1)} ${y(p.diff).toFixed(1)}`;
  }
  const lastX = x(flow.points.at(-1)!.t);
  const area = `${d} L${lastX.toFixed(1)} ${mid} Z`;
  const regs = periodCount(sport);
  const hp = hover != null ? flow.points[hover] : null;
  return (
    <section className="border-t border-border/60 px-1 pt-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-muted-foreground">Differential</h3>
        {hp ? <span className="text-[12px] tabular-nums text-muted-foreground">{hp.diff === 0 ? "Tied" : `${hp.diff > 0 ? away.code : home.code} +${Math.abs(hp.diff)}`}</span> : null}
      </div>
      <div className="relative mt-2">
        <div className="pointer-events-none absolute left-0 top-0"><Logo side={away} className="size-5" /></div>
        <div className="pointer-events-none absolute bottom-4 left-0"><Logo side={home} className="size-5" /></div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-32 w-full touch-none"
          preserveAspectRatio="none"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const t = ((e.clientX - r.left) / r.width) * end;
            let idx = 0;
            for (let i = 0; i < flow.points.length; i++) if (flow.points[i]!.t <= t) idx = i;
            setHover(idx);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id="diff-top"><rect x="0" y="0" width={W} height={mid} /></clipPath>
            <clipPath id="diff-bot"><rect x="0" y={mid} width={W} height={mid} /></clipPath>
          </defs>
          {Array.from({ length: regs - 1 }, (_, i) => (
            <line key={i} x1={(W * (i + 1)) / regs} x2={(W * (i + 1)) / regs} y1="0" y2={H} className="stroke-border" strokeDasharray="3 4" />
          ))}
          <line x1="0" x2={W} y1={mid} y2={mid} className="stroke-border" />
          <path d={area} clipPath="url(#diff-top)" className="fill-primary/35" />
          <path d={area} clipPath="url(#diff-bot)" className="fill-chart-5/35" />
          <path d={d} fill="none" className="stroke-foreground/70" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          {hp ? <line x1={x(hp.t)} x2={x(hp.t)} y1="0" y2={H} className="stroke-foreground/50" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        <div className="mt-1 grid text-[11px] font-semibold text-muted-foreground" style={{ gridTemplateColumns: `repeat(${regs}, minmax(0,1fr))` }}>
          {Array.from({ length: regs }, (_, i) => <span key={i}>{periodText(sport, i + 1, "")}</span>)}
        </div>
      </div>
    </section>
  );
}

function ShotChart({ sport, plays, away, home }: { sport: SportKey; plays: LivePlay[]; away: Side; home: Side }) {
  const [period, setPeriod] = useState(0);
  const [show, setShow] = useState<"all" | "makes" | "misses">("all");
  const shots = plays.filter((p) => p.shootingPlay && p.coordX != null && p.coordY != null && !/free throw/i.test(`${p.playType} ${p.text}`));
  if (shots.length === 0) return null;
  const periods = Array.from(new Set(shots.map((s) => s.period))).sort((a, b) => a - b);
  const shown = shots.filter((s) => (period === 0 || s.period === period) && (show === "all" || (show === "makes" ? s.shotMade : !s.shotMade)));
  const half = (side: Side) => (
    <div className="relative aspect-[50/47] overflow-hidden bg-surface-2">
      <span className="absolute left-1/2 top-0 h-[40%] w-[32%] -translate-x-1/2 border-x border-b border-foreground/20 bg-foreground/5" />
      <span className="absolute left-1/2 top-[40%] size-[24%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/20" />
      <span className="absolute left-1/2 top-0 h-[60%] w-[88%] -translate-x-1/2 rounded-b-full border-x border-b border-foreground/25" />
      <span className="absolute left-1/2 top-[8%] size-2 -translate-x-1/2 rounded-full border-2 border-warning/80" />
      {shown.filter((s) => s.team === side.code).map((s) => (
        <span
          key={s.sequence}
          title={s.text}
          className={`absolute -translate-x-1/2 -translate-y-1/2 ${s.shotMade ? "size-2.5 rounded-full bg-primary" : "size-2 bg-destructive/80"}`}
          style={{ left: `${s.coordX}%`, top: `${s.coordY}%` }}
        />
      ))}
      <div className="absolute bottom-1 left-1"><Logo side={side} className="size-5" /></div>
    </div>
  );
  const tab = (active: boolean) => `text-[14px] font-semibold ${active ? "text-primary" : "text-muted-foreground"}`;
  return (
    <section className="border-t border-border/60 pt-3">
      <h3 className="px-1 text-[15px] font-semibold text-muted-foreground">Shot chart</h3>
      <div className="mt-2 grid grid-cols-2 gap-px bg-border">{half(away)}{half(home)}</div>
      <div className="mt-2 flex justify-center gap-4">
        <button type="button" className={tab(period === 0)} onClick={() => setPeriod(0)}>All</button>
        {periods.map((p) => <button key={p} type="button" className={tab(period === p)} onClick={() => setPeriod(p)}>{periodText(sport, p, "")}</button>)}
      </div>
      <div className="mt-1.5 flex justify-center gap-4">
        <button type="button" className={tab(show !== "misses")} onClick={() => setShow(show === "makes" ? "all" : "makes")}><span className="mr-1 inline-block size-2 rounded-full bg-primary" />Makes</button>
        <button type="button" className={tab(show !== "makes")} onClick={() => setShow(show === "misses" ? "all" : "misses")}><span className="mr-1 inline-block size-2 bg-destructive/80" />Misses</button>
      </div>
      <p className="mt-1 text-center text-[10px] text-muted-foreground">Spots from the league feed · {sport === "nba" ? "tracking" : "charted"} shots only</p>
    </section>
  );
}
