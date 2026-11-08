import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { StartPickup, StartRecap, StartTrade } from "@/lib/start-home.functions";
import { laneIsLive, laneRecord, processLabel, tokenSpot, type Lane } from "@/lib/start-home";
import { cn } from "@/lib/utils";

/** Start screen hero cards — one per moment (see pickMoment in src/lib/start-home.ts). */

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Counts a number up to its new value instead of jumping. */
export function useCountUp(target: number, ms = 900) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (prefersReducedMotion() || from.current === target) {
      from.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(a + (target - a) * eased);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}

export function Count({ value, decimals = 1 }: { value: number; decimals?: number }) {
  const v = useCountUp(value);
  return <>{v.toFixed(decimals)}</>;
}

export function LanesHero({ lanes, live, total, onOpen, onDismiss }: { lanes: Lane[]; live: boolean; total: number; onOpen: (l: Lane) => void; onDismiss?: () => void }) {
  const lead = lanes[0]!;
  const rec = laneRecord(lanes);
  const shown = lanes.slice(0, 4);
  const lines = useMemo(() => {
    const out: string[] = [];
    if (lead.top) out.push(`${lead.top.name} has ${lead.top.points.toFixed(1)} for you in ${lead.leagueName}.`);
    out.push(lead.note);
    return out.filter(Boolean);
  }, [lead]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (lines.length < 2 || prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % lines.length), 4000);
    return () => clearInterval(t);
  }, [lines.length]);

  const mineScore = live ? lead.mine.actual : lead.mine.liveProjected;
  const themScore = live ? lead.them.actual : lead.them.liveProjected;
  return (
    <section className={cn("start-hero p-4", lead.sport !== "nfl" && "start-hero-hoops")} aria-label="Your matchups">
      {onDismiss && <Dismiss onClick={onDismiss} />}
      <div className={cn("flex items-center justify-between", onDismiss && "pr-8")}>
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-primary">
          {live && <span className="start-live mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-destructive align-middle" />}
          {live ? "Live" : "This week"} · {lanes.length} {lanes.length === 1 ? "league" : "leagues"}
        </p>
        {lanes.length > 1 && (
          <p className="font-display text-xl leading-none tabular-nums">
            <span className="text-success">{rec.up}</span>–{rec.down}
          </p>
        )}
      </div>

      <button type="button" onClick={() => onOpen(lead)} className="mt-1.5 flex w-full items-end gap-2 text-left">
        <span className="font-display text-5xl leading-[0.9] text-primary tabular-nums"><Count value={mineScore} /></span>
        <span className="pb-1 font-display text-lg text-muted-foreground">vs</span>
        <span className="font-display text-4xl leading-[0.9] tabular-nums"><Count value={themScore} /></span>
        <span className="ml-auto pb-0.5 text-right text-[11px] leading-tight text-muted-foreground">
          {lead.leagueName}
          <br />
          {live ? `${lead.mine.yetToPlay + lead.mine.inPlay} left to play` : "projected"}
        </span>
      </button>

      <div className="mt-3 grid gap-1.5">
        {shown.map((l) => (
          <LaneRow key={l.leagueId} lane={l} live={live} onOpen={() => onOpen(l)} />
        ))}
      </div>
      {total > shown.length && <p className="mt-1.5 text-[11px] text-muted-foreground">+{total - shown.length} more in Fantasy</p>}

      {lines.length > 0 && (
        <p key={i} className="start-fade mt-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-[12.5px] leading-snug">
          {lines[i % lines.length]}
        </p>
      )}
    </section>
  );
}

export function LaneRow({ lane, live, onOpen }: { lane: Lane; live: boolean; onOpen: () => void }) {
  const me = tokenSpot(lane.chance);
  const them = tokenSpot(100 - lane.chance);
  const pct = useCountUp(lane.chance, 700);
  const tone = lane.chance > 55 ? "text-success" : lane.chance < 45 ? "text-destructive" : "text-primary";
  const score = (s: Lane["mine"]) => Math.round(live ? s.actual : s.liveProjected);
  return (
    <button type="button" onClick={onOpen} className="grid grid-cols-[64px_1fr_40px] items-center gap-2 text-left" aria-label={`${lane.leagueName}: ${Math.round(lane.chance)}% to win`}>
      <span className="truncate text-[12px] font-extrabold">{lane.leagueName}</span>
      <span className="start-track relative h-[22px] rounded-lg">
        <span className="start-token start-token-them" style={{ left: `${them}%` }}>{score(lane.them)}</span>
        <span className={cn("start-token start-token-me", laneIsLive(lane) && "start-jog")} style={{ left: `${me}%` }}>{score(lane.mine)}</span>
      </span>
      <span className={cn("text-right font-display text-xl leading-none tabular-nums", tone)}>{Math.round(pct)}%</span>
    </button>
  );
}

export function WaiverHero({ pick, onClaim, onDismiss }: { pick: NonNullable<StartPickup>; onClaim: (p: NonNullable<StartPickup>) => void; onDismiss: () => void }) {
  return (
    <section className="start-hero p-4" aria-label="Waiver night">
      <Dismiss onClick={onDismiss} />
      <div className="flex items-center justify-between gap-2 pr-8">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-primary">Waiver night · claims run {processLabel(pick.processTime)}</p>
        <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{pick.leagueName}</p>
      </div>
      <h2 className="start-fade mt-1.5 font-display text-3xl leading-none">Your best pickup</h2>
      <div className="start-fade mt-3 flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-success bg-success/10 font-display text-xl text-success">{pick.player.pos}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-2xl leading-none">{pick.player.name}</p>
          <p className="mt-1 truncate text-[12px] text-muted-foreground">{[pick.player.pos, pick.player.team].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-3xl leading-none text-success tabular-nums">+<Count value={pick.gain} /></p>
          <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">pts / week</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {pick.bid && <Chip>Bid {pick.bid.low}–{pick.bid.high} of {pick.bid.left}</Chip>}
        {pick.drop && <Chip>Drop {pick.drop}</Chip>}
      </div>
      <Button className="start-gold mt-3 h-11 w-full" onClick={() => onClaim(pick)}>
        Go to waivers
      </Button>
    </section>
  );
}

export function QuietHero({ hasLeagues, liveTotal, onLive, onLab, onFantasy }: { hasLeagues: boolean; liveTotal: number; onLive: () => void; onLab: () => void; onFantasy: () => void }) {
  return (
    <section className="start-hero p-4" aria-label="Today">
      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-primary">{liveTotal ? `${liveTotal} games live` : "Quiet right now"}</p>
      <h2 className="mt-1.5 font-display text-3xl leading-none">{hasLeagues ? "Nothing on in your leagues" : "No league yet"}</h2>
      <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
        {hasLeagues ? "Check this week's Lab calls or see what's live around the league." : "Start or join a league, import one from ESPN or Sleeper, or jump into live scores."}
      </p>
      <div className="mt-3 flex gap-2">
        {hasLeagues ? (
          <Button className="start-gold h-11 flex-1" onClick={onLab}>Lab calls</Button>
        ) : (
          <Button className="start-gold h-11 flex-1" onClick={onFantasy}>Start a league</Button>
        )}
        <Button variant="secondary" className="h-11 flex-1" onClick={onLive}>Live scores</Button>
      </div>
    </section>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-lg border border-border bg-background/40 px-2.5 py-1 text-[11.5px] font-bold">{children}</span>;
}


/** Small X in a hero's corner: hides this card for 6 hours unless what it says changes. */
export function Dismiss({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Hide this for now" onClick={onClick} className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-foreground/5 text-muted-foreground">
      <X className="h-3.5 w-3.5" />
    </button>
  );
}

function Eyebrow({ children, tone = "text-primary" }: { children: ReactNode; tone?: string }) {
  return <p className={cn("pr-8 text-[10.5px] font-extrabold uppercase tracking-[0.2em]", tone)}>{children}</p>;
}

export function FixHero({ lanes, onOpen, onDismiss }: { lanes: Lane[]; onOpen: (l: Lane) => void; onDismiss: () => void }) {
  const hit = lanes.filter((l) => l.issues.length || l.emptySlots);
  const first = hit[0]!;
  const lines = hit.flatMap((l) => [
    ...l.issues.map((i) => ({ l, text: `${i.name} is ${i.why}`, key: `${l.leagueId}:${i.name}` })),
    ...(l.emptySlots ? [{ l, text: `${l.emptySlots} empty starting ${l.emptySlots === 1 ? "spot" : "spots"}`, key: `${l.leagueId}:empty` }] : []),
  ]);
  return (
    <section className="start-hero p-4" aria-label="Lineup problems">
      <Dismiss onClick={onDismiss} />
      <Eyebrow tone="text-destructive">Fix your lineup · before kickoff</Eyebrow>
      <h2 className="start-fade mt-1.5 font-display text-3xl leading-none">{lines.length === 1 ? "One starter needs a swap" : `${lines.length} lineup problems`}</h2>
      <ul className="mt-3 grid gap-1.5">
        {lines.slice(0, 4).map((x) => (
          <li key={x.key}>
            <button type="button" onClick={() => onOpen(x.l)} className="start-fade flex w-full items-center gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-left">
              <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{x.text}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground">{x.l.leagueName}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button className="start-gold mt-3 h-11 w-full" onClick={() => onOpen(first)}>
        Fix lineup in {first.leagueName}
      </Button>
    </section>
  );
}

export function TradeHero({ trades, onOpen, onDismiss }: { trades: StartTrade[]; onOpen: (t: StartTrade) => void; onDismiss: () => void }) {
  const t = trades[0]!;
  const total = trades.reduce((n, x) => n + x.count, 0);
  return (
    <section className="start-hero p-4" aria-label="Trade offers">
      <Dismiss onClick={onDismiss} />
      <Eyebrow>Trade offer · {t.leagueName}</Eyebrow>
      <h2 className="start-fade mt-1.5 font-display text-3xl leading-none">{total === 1 ? `${t.from} sent you a trade` : `${total} trades are waiting on you`}</h2>
      <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
        Open it to see what you give and get, with the Value Grade for both sides before you answer.
      </p>
      {trades.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {trades.map((x) => <Chip key={x.leagueId}>{x.leagueName} · {x.count}</Chip>)}
        </div>
      )}
      <Button className="start-gold mt-3 h-11 w-full" onClick={() => onOpen(t)}>
        Review the trade
      </Button>
    </section>
  );
}

export function RecapHero({ recaps, record, onOpen, onDismiss }: { recaps: StartRecap[]; record: string; onOpen: (r: StartRecap) => void; onDismiss: () => void }) {
  const r = recaps[0]!;
  const word = r.won === null ? "T" : r.won ? "W" : "L";
  return (
    <section className="start-hero p-4" aria-label="Last week">
      <Dismiss onClick={onDismiss} />
      <Eyebrow>Week {r.week} final · {r.leagueName}</Eyebrow>
      <div className="mt-1 flex items-end gap-3">
        <span className={cn("font-display text-7xl leading-[0.85]", r.won ? "text-success" : r.won === false ? "text-destructive" : "text-primary")}>{word}</span>
        <div className="pb-1">
          <p className="font-display text-3xl leading-none tabular-nums"><Count value={r.mine} /> – <Count value={r.them} /></p>
          <p className="text-[12px] text-muted-foreground">vs {r.opponent}</p>
        </div>
      </div>
      {r.mvp && <p className="start-fade mt-2.5 text-[13px]"><b>{r.mvp.name}</b> led you with {r.mvp.points.toFixed(1)}.</p>}
      {recaps.length > 1 && (
        <p className="mt-1 text-[12px] text-muted-foreground">
          {recaps.slice(1).map((x) => `${x.leagueName}: ${x.won === null ? "T" : x.won ? "W" : "L"} ${x.mine.toFixed(1)}–${x.them.toFixed(1)}`).join(" · ")}
        </p>
      )}
      {record && <p className="mt-1 text-[12px] text-muted-foreground">Across your leagues: {record}</p>}
      <Button className="start-gold mt-3 h-11 w-full" onClick={() => onOpen(r)}>
        See the recap
      </Button>
    </section>
  );
}

export function NewSetHero({ name, tagline, packReady, onOpen, onDismiss }: { name: string; tagline: string; packReady: boolean; onOpen: () => void; onDismiss: () => void }) {
  return (
    <section className="start-hero start-hero-cards p-4" aria-label="New card set">
      <Dismiss onClick={onDismiss} />
      <Eyebrow tone="text-cards">New set · live now</Eyebrow>
      <div className="mt-2 flex items-center gap-4">
        <div aria-hidden className="start-holo h-32 w-24 shrink-0 rounded-xl p-1">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg bg-background">
            <span className="font-display text-4xl text-cards">?</span>
          </div>
        </div>
        <div className="min-w-0">
          <h2 className="start-fade font-display text-3xl leading-none">{name}</h2>
          {tagline && <p className="mt-1.5 text-[12.5px] leading-snug text-muted-foreground">{tagline}</p>}
          <p className="mt-1.5 text-[12.5px] font-bold">{packReady ? "Your free pack is ready." : "New design, new cards to chase."}</p>
        </div>
      </div>
      <Button className="start-gold mt-3 h-11 w-full" onClick={onOpen}>
        {packReady ? "Open your pack" : "See the set"}
      </Button>
    </section>
  );
}

export function PackHero({ onOpen, onDismiss }: { onOpen: () => void; onDismiss: () => void }) {
  return (
    <section className="start-hero start-hero-cards p-4" aria-label="Free pack">
      <Dismiss onClick={onDismiss} />
      <Eyebrow tone="text-cards">Cards · today</Eyebrow>
      <h2 className="start-fade mt-1.5 font-display text-3xl leading-none">Your free pack is ready</h2>
      <p className="mt-2 text-[13px] leading-snug text-muted-foreground">Three Set Cards and a Multiplier. Your players level up from real games.</p>
      <Button className="start-gold mt-3 h-11 w-full" onClick={onOpen}>Open pack</Button>
    </section>
  );
}

export function CloseCallHero({ question, onAsk, onDismiss }: { question: string; onAsk: (q: string) => void; onDismiss: () => void }) {
  return (
    <section className="start-hero p-4" aria-label="Close call">
      <Dismiss onClick={onDismiss} />
      <Eyebrow tone="text-lab">Close call this week</Eyebrow>
      <h2 className="start-fade mt-1.5 font-display text-3xl leading-none">{question}</h2>
      <p className="mt-2 text-[13px] leading-snug text-muted-foreground">Big Baller looks at your league's scoring, the matchups and this week's usage, then makes the call.</p>
      <Button className="start-gold mt-3 h-11 w-full" onClick={() => onAsk(question)}>
        Get the call <ArrowRight className="ml-1 h-4 w-4" />
      </Button>
    </section>
  );
}
