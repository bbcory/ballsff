import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, Flame, FlaskConical, HeartPulse, Layers, Mic, Radio, Ticket, Trophy } from "lucide-react";
import { toast } from "sonner";

import { BallerOrb } from "@/components/baller/orb";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { presetActiveLeague } from "@/lib/active-league";
import { ballerHomeQuery } from "@/lib/baller.functions";
import { setEntryDefault } from "@/lib/entry-preference";
import { packBadgeQuery } from "@/lib/packs-queries";
import { liveCountsQuery } from "@/lib/sports-scores-queries";
import { startLanesQuery, startPickupQuery, type StartPickup } from "@/lib/start-home.functions";
import {
  isWaiverWindow,
  laneIsLive,
  laneRecord,
  pickHero,
  processLabel,
  sortLanes,
  startBadges,
  tokenSpot,
  type Lane,
} from "@/lib/start-home";
import { cn } from "@/lib/utils";

/**
 * The signed-in start screen: header, Big Baller ask bar, one smart hero card,
 * a 6-tile launcher (each tile keeps its "what is this" dropdown) and Up next.
 * Hero rules and badges are pure in src/lib/start-home.ts.
 */

type TileKey = "fantasy" | "live" | "lab" | "cards" | "status" | "stubs";

const TILES: Array<{
  key: TileKey;
  label: string;
  icon: typeof Trophy;
  text: string;
  badge: string;
  blurb: string;
  points?: string[];
}> = [
  { key: "fantasy", label: "Fantasy", icon: Trophy, text: "text-primary", badge: "bg-primary text-primary-foreground", blurb: "Your league room — matchups, lineup, waivers, trade grades, league news and history." },
  { key: "live", label: "Live", icon: Radio, text: "text-destructive", badge: "bg-destructive text-destructive-foreground", blurb: "Fast scores and play feeds for every sport, with favorites, alerts, box scores and live moments." },
  { key: "lab", label: "Lab", icon: FlaskConical, text: "text-lab", badge: "bg-lab text-lab-foreground", blurb: "Fantasy advice for any team — trade checks, start/sit, pickups and rankings, including Sleeper and ESPN leagues." },
  {
    key: "cards", label: "Cards", icon: Layers, text: "text-cards", badge: "bg-cards text-background",
    blurb: "Collect NFL and NBA players and level them up from real games.",
    points: ["A free pack every day: NBA, NFL Offense or NFL Defense — 3 Set Cards + a Multiplier", "Your first Player Card is free", "A new set with its own design every two weeks"],
  },
  { key: "status", label: "Status", icon: HeartPulse, text: "text-success", badge: "bg-success text-success-foreground", blurb: "The live injury report for every sport — who's out, questionable or back, with injury details and a body view." },
  { key: "stubs", label: "Stubs", icon: Ticket, text: "text-primary", badge: "bg-primary text-primary-foreground", blurb: "Your own log of every game you've been to — the score, the stadium and how it turned out." },
];

function greeting(now: Date) {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(now));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function dayLabel(now: Date) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long" }).format(now);
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Counts a number up to its new value instead of jumping. */
function useCountUp(target: number, ms = 900) {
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

function Count({ value, decimals = 1 }: { value: number; decimals?: number }) {
  const v = useCountUp(value);
  return <>{v.toFixed(decimals)}</>;
}

export function StartHome() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const now = useMemo(() => new Date(), []);

  const lanesQ = useQuery(startLanesQuery(true));
  const counts = useQuery(liveCountsQuery).data as Record<string, number> | undefined;
  const packReady = Boolean(useQuery(packBadgeQuery()).data?.ready);
  const baller = useQuery(ballerHomeQuery(null)).data;

  const lanes = useMemo(() => sortLanes(lanesQ.data?.lanes ?? []), [lanesQ.data]);
  const nflIds = useMemo(() => (lanesQ.data?.leagues ?? []).filter((l) => l.sport === "nfl").map((l) => l.id), [lanesQ.data]);
  const waiverWindow = isWaiverWindow(now);
  const wantHero = pickHero({ lanes, waiverWindow, hasWaiverLeague: nflIds.length > 0 });
  const pickupQ = useQuery(startPickupQuery(nflIds, wantHero === "waivers"));
  // No pickup worth making → fall back to this week's matchups.
  const hero = wantHero === "waivers" && pickupQ.isSuccess && !pickupQ.data ? (lanes.length ? "matchups" : "quiet") : wantHero;

  const liveTotal = counts ? Object.values(counts).reduce((a, n) => a + n, 0) : 0;
  const badges = startBadges({ lanes, liveGames: liveTotal, packReady });
  const topLiveSport = counts ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] : undefined;
  const week = lanes.find((l) => l.sport === "nfl")?.week ?? lanes[0]?.week;

  const go = (key: TileKey) => {
    switch (key) {
      case "fantasy": return void navigate({ to: "/", replace: true });
      case "live": return void navigate({ to: "/live", search: { sport: (counts && topLiveSport && counts[topLiveSport] ? topLiveSport : "nfl") as never, date: undefined, tab: "scores" } as never, replace: true });
      case "lab": return void navigate({ to: "/lab" });
      case "cards": return void navigate({ to: "/cards", search: { view: "packs", u: undefined } as never });
      case "status": return void navigate({ to: "/status", search: { sport: "nfl", group: "status", player: undefined } as never });
      case "stubs": return void navigate({ to: "/stubs" });
    }
  };
  const openLeague = (leagueId: string, sport: string, to: "/" | "/waivers" = "/") => {
    presetActiveLeague(leagueId, sport);
    void navigate({ to, replace: to === "/" });
  };

  return (
    <div className="start-home mx-auto flex max-w-md flex-col gap-3.5">
      <header className="flex items-center gap-3">
        <BrandLogo className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
            {dayLabel(now)}{week ? ` · Week ${week}` : ""}
          </p>
          <h1 className="truncate text-2xl font-extrabold uppercase leading-none tracking-tight">
            {greeting(now)}{profile?.display_name || profile?.username ? `, ${profile.display_name || profile.username}` : ""}
          </h1>
        </div>
      </header>

      {baller?.ready && baller.enabled && <AskBar tip={baller.suggestions[0]?.text ?? baller.line} onAsk={(q) => void navigate({ to: "/baller", search: { q } as never })} />}

      {lanesQ.isPending ? (
        <div className="start-hero h-56 animate-pulse" aria-label="Loading your leagues" />
      ) : hero === "live" || hero === "matchups" ? (
        <LanesHero lanes={lanes} live={hero === "live"} total={lanesQ.data?.totalLeagues ?? lanes.length} onOpen={(l) => openLeague(l.leagueId, l.sport)} />
      ) : hero === "waivers" ? (
        pickupQ.data ? <WaiverHero pick={pickupQ.data} onClaim={(p) => openLeague(p.leagueId, "nfl", "/waivers")} /> : <div className="start-hero h-56 animate-pulse" aria-label="Finding your best pickup" />
      ) : (
        <QuietHero hasLeagues={(lanesQ.data?.totalLeagues ?? 0) > 0} liveTotal={liveTotal} onLive={() => go("live")} onLab={() => go("lab")} onFantasy={() => go("fantasy")} />
      )}

      <Launcher badges={badges} onGo={go} />

      <UpNext
        items={[
          hero === "waivers" && pickupQ.data ? { k: processLabel(pickupQ.data.processTime), v: "Waiver claims run" } : null,
          liveTotal ? { k: `${liveTotal} live`, v: counts ? Object.entries(counts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s, n]) => `${s.toUpperCase()} ${n}`).join(" · ") : "" } : null,
          packReady ? { k: "Pack", v: "Today's free pack is ready" } : null,
          badges.status ? { k: `${badges.status} playing`, v: "Your starters in action" } : null,
        ]}
      />
    </div>
  );
}

function AskBar({ tip, onAsk }: { tip: string; onAsk: (q: string) => void }) {
  const [draft, setDraft] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (q) onAsk(q);
  };
  return (
    <form onSubmit={submit} className="start-glass flex h-12 items-center gap-2.5 rounded-full pl-3 pr-1.5">
      <BallerOrb size={22} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onAsk(tip)} className="block w-full truncate text-left text-[11px] font-bold text-primary">
          {tip}
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Ask the Big Baller"
          placeholder="Ask the Big Baller anything"
          className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        />
      </div>
      <button type="submit" aria-label="Ask" className="start-gold flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
        {draft.trim() ? <ArrowRight className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </button>
    </form>
  );
}

function LanesHero({ lanes, live, total, onOpen }: { lanes: Lane[]; live: boolean; total: number; onOpen: (l: Lane) => void }) {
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
    <section className="start-hero p-4" aria-label="Your matchups">
      <div className="flex items-center justify-between">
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

function LaneRow({ lane, live, onOpen }: { lane: Lane; live: boolean; onOpen: () => void }) {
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

function WaiverHero({ pick, onClaim }: { pick: NonNullable<StartPickup>; onClaim: (p: NonNullable<StartPickup>) => void }) {
  return (
    <section className="start-hero p-4" aria-label="Waiver night">
      <div className="flex items-center justify-between gap-2">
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

function QuietHero({ hasLeagues, liveTotal, onLive, onLab, onFantasy }: { hasLeagues: boolean; liveTotal: number; onLive: () => void; onLab: () => void; onFantasy: () => void }) {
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

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-lg border border-border bg-background/40 px-2.5 py-1 text-[11.5px] font-bold">{children}</span>;
}

function Launcher({ badges, onGo }: { badges: ReturnType<typeof startBadges>; onGo: (k: TileKey) => void }) {
  const [info, setInfo] = useState<TileKey | null>(null);
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null; fired: boolean }>({ timer: null, fired: false });

  const badgeFor = (k: TileKey): number | "dot" | null =>
    k === "fantasy" ? badges.fantasy : k === "live" ? badges.live : k === "status" ? badges.status : k === "cards" ? (badges.cards ? "dot" : null) : null;

  // Press and hold Fantasy or Live: open there by default from now on.
  const startPress = (k: TileKey) => {
    if (k !== "fantasy" && k !== "live") return;
    press.current.fired = false;
    press.current.timer = setTimeout(() => {
      press.current.fired = true;
      setEntryDefault(k);
      toast.success(`BB Sports will open in ${k === "live" ? "Live" : "Fantasy"} from now on. Change it in Settings.`);
    }, 600);
  };
  const endPress = () => {
    if (press.current.timer) clearTimeout(press.current.timer);
    press.current.timer = null;
  };

  const rows: TileKey[][] = [["fantasy", "live", "lab"], ["cards", "status", "stubs"]];
  return (
    <nav aria-label="Sections" className="grid gap-2.5">
      {rows.map((row) => (
        <div key={row.join()} className="contents">
          <div className="grid grid-cols-3 gap-2.5">
            {row.map((k) => {
              const t = TILES.find((x) => x.key === k)!;
              const b = badgeFor(k);
              const open = info === k;
              return (
                <div key={k} className={cn("start-tile start-glass relative h-[92px] rounded-[20px]", open && cn("start-tile-open", t.text))}>
                  <button
                    type="button"
                    className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[20px] active:scale-[0.97]"
                    onClick={() => {
                      if (press.current.fired) { press.current.fired = false; return; }
                      onGo(k);
                    }}
                    onPointerDown={() => startPress(k)}
                    onPointerUp={endPress}
                    onPointerLeave={endPress}
                    onContextMenu={(e) => { if (k === "fantasy" || k === "live") e.preventDefault(); }}
                  >
                    <t.icon className={cn("h-6 w-6", t.text)} />
                    <span className="text-[10.5px] font-extrabold uppercase tracking-[0.16em]">{t.label}</span>
                  </button>
                  {b === "dot" ? (
                    <span key="dot" aria-label="Ready" className={cn("start-pop absolute right-2.5 top-2.5 h-2 w-2 rounded-full", t.badge)} />
                  ) : b ? (
                    <span key={b} className={cn("start-pop absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10.5px] font-extrabold tabular-nums", t.badge)}>{b}</span>
                  ) : null}
                  <button
                    type="button"
                    aria-label={open ? `Hide what ${t.label} is` : `What is ${t.label}?`}
                    aria-expanded={open}
                    onClick={() => setInfo((v) => (v === k ? null : k))}
                    className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-foreground/5"
                  >
                    <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", open ? cn("rotate-180", t.text) : "text-muted-foreground")} />
                  </button>
                </div>
              );
            })}
          </div>
          {info && row.includes(info) && <InfoPanel tile={TILES.find((x) => x.key === info)!} onOpen={() => onGo(info)} />}
        </div>
      ))}
    </nav>
  );
}

function InfoPanel({ tile, onOpen }: { tile: (typeof TILES)[number]; onOpen: () => void }) {
  return (
    <div className="start-glass start-fade rounded-2xl px-3.5 py-3 text-[12.5px] leading-snug">
      <p>{tile.blurb}</p>
      {tile.points && (
        <ul className="mt-1.5 space-y-1 text-muted-foreground">
          {tile.points.map((p) => (
            <li key={p} className="flex gap-1.5"><span className={cn("mt-1.5 h-1 w-1 shrink-0 rounded-full", tile.badge.split(" ")[0])} />{p}</li>
          ))}
        </ul>
      )}
      <Button variant="secondary" className={cn("mt-2.5 h-9 w-full", tile.text)} onClick={onOpen}>
        Open {tile.label} <ArrowRight className="ml-1 h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

function UpNext({ items }: { items: Array<{ k: string; v: string } | null> }) {
  const list = items.filter((x): x is { k: string; v: string } => Boolean(x)).slice(0, 3);
  if (!list.length) return null;
  return (
    <section aria-label="Up next">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
        <Flame className="h-3 w-3" /> Right now
      </p>
      <div className="flex gap-2">
        {list.map((x) => (
          <div key={x.k} className="start-glass min-w-0 flex-1 rounded-xl px-2.5 py-2">
            <p className="font-display text-lg leading-none text-primary">{x.k}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{x.v}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
