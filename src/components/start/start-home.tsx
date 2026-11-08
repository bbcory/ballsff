import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, Clock, FlaskConical, HeartPulse, Layers, Mic, Radio, Ticket, Trophy, X } from "lucide-react";
import { toast } from "sonner";

import { BallerOrb } from "@/components/baller/orb";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { presetActiveLeague } from "@/lib/active-league";
import { askBaller, ballerHomeQuery, type BallerMessage } from "@/lib/baller.functions";
import { setEntryDefault } from "@/lib/entry-preference";
import { packBadgeQuery } from "@/lib/packs-queries";
import { liveCountsQuery } from "@/lib/sports-scores-queries";
import { startLanesQuery, startPickupQuery, type StartLanes } from "@/lib/start-home.functions";
import { fixCount, isNewSet, isWaiverWindow, laneRecord, pickMoment, sortLanes, startBadges, type GameForYou, type MomentKind } from "@/lib/start-home";
import { cn } from "@/lib/utils";
import {
  CloseCallHero, FixHero, LanesHero, NewSetHero, PackHero, QuietHero, RecapHero, TradeHero, WaiverHero,
} from "@/components/start/start-heroes";
import { DailyOpener, openerDue } from "@/components/start/daily-opener";

/**
 * The signed-in start screen: header, Big Baller ask bar (answers in place),
 * one smart hero card (moments ranked by pickMoment in src/lib/start-home.ts),
 * a 6-tile launcher (each tile keeps its "what is this" dropdown, Live opens a
 * "for you" sheet) and Up next.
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

type TileBadges = ReturnType<typeof startBadges> & { lab: boolean; stubs: boolean };

const DISMISS_KEY = "bb-start-dismissed";
const LAB_SEEN_KEY = "bb-start-lab-seen";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { return (JSON.parse(window.localStorage.getItem(key) ?? "null") as T) ?? fallback; } catch { return fallback; }
}
function writeJson(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

function greeting(now: Date) {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(now));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function dayLabel(now: Date) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long" }).format(now);
}

function kickoffLabel(iso: string, now: Date) {
  const d = new Date(iso);
  const sameDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d) === new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(d).replace(":00", "");
  return sameDay ? time : `${new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(d)} ${time}`;
}

function gameWhy(g: GameForYou) {
  if (g.reason === "starters") return `Your starters · ${g.leagues} ${g.leagues === 1 ? "league" : "leagues"}`;
  if (g.reason === "follow") return `You follow ${g.team}`;
  if (g.reason === "close") return "Close finish";
  return "";
}

export function StartHome() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const now = useMemo(() => new Date(), []);

  const lanesQ = useQuery(startLanesQuery(true));
  const counts = useQuery(liveCountsQuery).data as Record<string, number> | undefined;
  const pack = useQuery(packBadgeQuery()).data;
  const packReady = Boolean(pack?.ready);
  const baller = useQuery(ballerHomeQuery(null)).data;
  const [dismissed, setDismissed] = useState<Record<string, number>>({});
  const [labSeen, setLabSeen] = useState<number | null>(null);
  const [liveOpen, setLiveOpen] = useState(false);
  const [opener, setOpener] = useState(false);
  useEffect(() => {
    setDismissed(readJson(DISMISS_KEY, {}));
    setLabSeen(readJson<number | null>(LAB_SEEN_KEY, null));
  }, []);

  const d: StartLanes | undefined = lanesQ.data;
  const lanes = useMemo(() => sortLanes(d?.lanes ?? []), [d]);
  const nflIds = useMemo(() => (d?.leagues ?? []).filter((l) => l.sport === "nfl").map((l) => l.id), [d]);
  const trades = d?.trades ?? [];
  const recaps = d?.recaps ?? [];
  const waiverWindow = isWaiverWindow(now);
  const pickupQ = useQuery(startPickupQuery(nflIds, waiverWindow && nflIds.length > 0));
  const closeCall = baller?.ready && baller.enabled ? baller.suggestions.find((s) => s.kind === "start_sit")?.text : undefined;
  const set = pack?.set as { name: string; tagline?: string; startsOn?: string } | null | undefined;
  const today = (pack as { today?: string } | undefined)?.today;

  const available: Partial<Record<MomentKind, string>> = {};
  if (lanes.some((l) => l.mine.inPlay + l.them.inPlay > 0)) available.live = "on";
  if (fixCount(lanes)) available.fix = lanes.flatMap((l) => [...l.issues.map((i) => i.name), l.emptySlots ? `${l.leagueId}:e${l.emptySlots}` : ""]).join("|");
  if (trades.length) available.trade = trades.map((t) => `${t.leagueId}:${t.count}`).join("|");
  if (recaps.length) available.recap = `${recaps[0]!.leagueId}:${recaps[0]!.week}`;
  if (waiverWindow && nflIds.length && (pickupQ.isPending || pickupQ.data)) available.waivers = pickupQ.data?.player.id ?? "loading";
  if (set?.startsOn && today && isNewSet(set.startsOn, today)) available.newset = set.name;
  if (closeCall) available.closecall = closeCall;
  if (lanes.length) available.matchups = String(lanes[0]!.week);
  if (packReady) available.pack = today ?? "today";
  const moment = pickMoment(available, dismissed, Date.now());
  const dismiss = () => {
    const id = available[moment];
    if (id === undefined) return;
    const next = { ...dismissed, [`${moment}:${id}`]: Date.now() };
    setDismissed(next);
    writeJson(DISMISS_KEY, next);
  };

  // Ask in place: the answer shows in the hero spot.
  const [answer, setAnswer] = useState<{ question: string; message: BallerMessage | null; chatId: string | null } | null>(null);
  const ask = useMutation({
    mutationFn: (question: string) => askBaller({ data: { leagueId: baller?.ready ? baller.leagueId ?? "" : "", question, mode: "quick" } }),
    onMutate: (question) => setAnswer({ question, message: null, chatId: null }),
    onSuccess: (res, question) => setAnswer({ question, message: res.messages.find((m) => m.role === "assistant") ?? null, chatId: res.chatId }),
    onError: (e) => {
      setAnswer(null);
      toast.error(e instanceof Error ? e.message : "Big Baller couldn't answer right now.");
    },
  });
  const askHere = (q: string) => {
    if (baller?.ready && baller.leagueId) ask.mutate(q);
    else void navigate({ to: "/baller", search: { q } as never });
  };

  const liveTotal = counts ? Object.values(counts).reduce((a, n) => a + n, 0) : 0;
  const base = startBadges({ lanes, liveGames: liveTotal, packReady, tradesWaiting: trades.reduce((n, t) => n + t.count, 0) });
  const badges: TileBadges = { ...base, lab: Boolean(d?.labWeek && d.labWeek !== labSeen), stubs: Boolean(d?.followToday) };
  const topLiveSport = counts ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] : undefined;
  const week = lanes.find((l) => l.sport === "nfl")?.week ?? lanes[0]?.week;
  const rec = laneRecord(lanes);

  // Optional once-a-day opener (off unless turned on in Settings).
  useEffect(() => {
    if (d && openerDue()) setOpener(true);
  }, [d]);

  const goLive = () => void navigate({ to: "/live", search: { sport: (counts && topLiveSport && counts[topLiveSport] ? topLiveSport : "nfl") as never, date: undefined, tab: "scores" } as never, replace: true });
  const go = (key: TileKey) => {
    switch (key) {
      case "fantasy": return void navigate({ to: "/", replace: true });
      case "live": return (d?.live.length ?? 0) > 0 ? setLiveOpen(true) : goLive();
      case "lab": {
        if (d?.labWeek) { setLabSeen(d.labWeek); writeJson(LAB_SEEN_KEY, d.labWeek); }
        return void navigate({ to: "/lab" });
      }
      case "cards": return void navigate({ to: "/cards", search: { view: "packs", u: undefined } as never });
      case "status": return void navigate({ to: "/status", search: { sport: "nfl", group: "status", player: undefined } as never });
      case "stubs": return void navigate({ to: "/stubs" });
    }
  };
  const openLeague = (leagueId: string, sport: string, to: "/" | "/waivers" | "/trades" | "/lineup" = "/") => {
    presetActiveLeague(leagueId, sport);
    void navigate({ to, replace: to === "/" });
  };

  const hero = (() => {
    if (answer) return <AnswerCard answer={answer} pending={ask.isPending} onClose={() => setAnswer(null)} onOpen={(chatId) => void navigate({ to: "/baller", search: { chat: chatId } as never })} onAsk={askHere} />;
    if (lanesQ.isPending) return <div className="start-hero h-56 animate-pulse" aria-label="Loading your leagues" />;
    switch (moment) {
      case "live": return <LanesHero lanes={lanes} live total={d?.totalLeagues ?? lanes.length} onOpen={(l) => openLeague(l.leagueId, l.sport)} />;
      case "fix": return <FixHero lanes={lanes} onOpen={(l) => openLeague(l.leagueId, l.sport, "/lineup")} onDismiss={dismiss} />;
      case "trade": return <TradeHero trades={trades} onOpen={(t) => openLeague(t.leagueId, t.sport, "/trades")} onDismiss={dismiss} />;
      case "recap": return <RecapHero recaps={recaps} record={lanes.length > 1 ? `${recaps.filter((r) => r.won).length}–${recaps.filter((r) => r.won === false).length}` : ""} onOpen={(r) => openLeague(r.leagueId, "nfl")} onDismiss={dismiss} />;
      case "waivers": return pickupQ.data ? <WaiverHero pick={pickupQ.data} onClaim={(p) => openLeague(p.leagueId, "nfl", "/waivers")} onDismiss={dismiss} /> : <div className="start-hero h-56 animate-pulse" aria-label="Finding your best pickup" />;
      case "newset": return <NewSetHero name={set?.name ?? "New set"} tagline={set?.tagline ?? ""} packReady={packReady} onOpen={() => go("cards")} onDismiss={dismiss} />;
      case "closecall": return <CloseCallHero question={closeCall ?? ""} onAsk={askHere} onDismiss={dismiss} />;
      case "matchups": return <LanesHero lanes={lanes} live={false} total={d?.totalLeagues ?? lanes.length} onOpen={(l) => openLeague(l.leagueId, l.sport)} onDismiss={dismiss} />;
      case "pack": return <PackHero onOpen={() => go("cards")} onDismiss={dismiss} />;
      default: return <QuietHero hasLeagues={(d?.totalLeagues ?? 0) > 0} liveTotal={liveTotal} onLive={goLive} onLab={() => go("lab")} onFantasy={() => go("fantasy")} />;
    }
  })();

  const upNext = (d?.upNext ?? []).map((g) => ({ k: g.startTime ? kickoffLabel(g.startTime, now) : "Soon", v: `${g.away} @ ${g.home} · ${gameWhy(g)}` }));
  const fallback = [
    waiverWindow && pickupQ.data ? { k: "Waivers", v: `Claims run ${pickupQ.data.processTime}` } : null,
    liveTotal ? { k: `${liveTotal} live`, v: counts ? Object.entries(counts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s, n]) => `${s.toUpperCase()} ${n}`).join(" · ") : "" } : null,
    packReady ? { k: "Pack", v: "Today's free pack is ready" } : null,
  ].filter((x): x is { k: string; v: string } => Boolean(x));

  return (
    <div className="start-home mx-auto flex max-w-md flex-col gap-3.5">
      {opener && <DailyOpener lanes={lanes} recaps={recaps} trades={trades.length} fixes={fixCount(lanes)} packReady={packReady} record={lanes.length > 1 ? `${rec.up}–${rec.down}` : ""} onClose={() => setOpener(false)} />}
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

      {baller?.ready && baller.enabled && <AskBar tip={baller.suggestions[0]?.text ?? baller.line} busy={ask.isPending} onAsk={askHere} />}

      {hero}

      <Launcher badges={badges} onGo={go} />

      <UpNext title={upNext.length ? "Up next" : "Right now"} items={upNext.length ? upNext : fallback} />

      <Sheet open={liveOpen} onOpenChange={setLiveOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-3xl pb-[max(1.5rem,var(--safe-bottom))]">
          <SheetHeader className="text-left">
            <SheetTitle className="flex items-center gap-2 font-display text-3xl font-normal">
              <span className="start-live inline-block h-2 w-2 rounded-full bg-destructive" /> Live now · {liveTotal || d?.live.length}
            </SheetTitle>
            <SheetDescription>Sorted for you: your players first, then teams you follow, then close finishes.</SheetDescription>
          </SheetHeader>
          <div className="mt-3 grid gap-2">
            {(d?.live ?? []).map((g) => (
              <button
                key={`${g.sport}:${g.id}`}
                type="button"
                onClick={() => void navigate({ to: "/live/$gameId", params: { gameId: g.id }, search: { sport: g.sport } as never })}
                className="start-glass flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left"
              >
                <span className="w-16 shrink-0 text-[11px] font-extrabold uppercase text-destructive">{g.detail || g.sport.toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl leading-tight tabular-nums">{g.away} {g.awayScore} · {g.home} {g.homeScore}</span>
                  {gameWhy(g) && <span className={cn("text-[11px]", g.reason === "starters" ? "text-primary" : g.reason === "follow" ? "text-lab" : "text-destructive")}>{gameWhy(g)}</span>}
                </span>
              </button>
            ))}
          </div>
          <Button className="start-gold mt-3 h-11 w-full" onClick={() => { setLiveOpen(false); goLive(); }}>
            All scores <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function AskBar({ tip, busy, onAsk }: { tip: string; busy: boolean; onAsk: (q: string) => void }) {
  const [draft, setDraft] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (q.length < 2 || busy) return;
    onAsk(q);
    setDraft("");
  };
  return (
    <form onSubmit={submit} className="start-glass flex h-12 items-center gap-2.5 rounded-full pl-3 pr-1.5">
      <BallerOrb size={22} mood={busy ? "thinking" : "idle"} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <button type="button" disabled={busy} onClick={() => onAsk(tip)} className="block w-full truncate text-left text-[11px] font-bold text-primary">
          {busy ? "Thinking…" : tip}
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

/** Big Baller's answer, right where the hero was. */
function AnswerCard({ answer, pending, onClose, onOpen, onAsk }: {
  answer: { question: string; message: BallerMessage | null; chatId: string | null };
  pending: boolean;
  onClose: () => void;
  onOpen: (chatId: string) => void;
  onAsk: (q: string) => void;
}) {
  const a = answer.message?.answer ?? null;
  return (
    <section className="start-hero p-4" aria-label="Big Baller's answer" aria-live="polite">
      <button type="button" aria-label="Close the answer" onClick={onClose} className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-foreground/5 text-muted-foreground">
        <X className="h-3.5 w-3.5" />
      </button>
      <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-foreground/5 px-3 py-2 text-[13px]">{answer.question}</p>
      <div className="mt-3 flex items-start gap-2.5">
        <BallerOrb size={28} mood={pending ? "thinking" : "talking"} className="shrink-0" />
        <div className="min-w-0 flex-1">
          {pending || !answer.message ? (
            <p className="pt-1 text-[13px] text-muted-foreground">Looking at your lineup…</p>
          ) : (
            <>
              {a?.verdict && <p className="start-fade font-display text-3xl leading-none">{a.verdict}</p>}
              {a?.reasons.length ? (
                <ul className="mt-1.5 space-y-1 text-[13px] leading-snug">
                  {a.reasons.slice(0, 3).map((r) => <li key={r} className="flex gap-1.5"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />{r}</li>)}
                </ul>
              ) : (
                <p className="mt-1 text-[13px] leading-snug">{a?.text || answer.message.body}</p>
              )}
              {a?.confidence && <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Confidence: {a.confidence}</p>}
            </>
          )}
        </div>
      </div>
      {!pending && answer.chatId && (
        <div className="mt-3 flex gap-2">
          <Button className="start-gold h-10 flex-1" onClick={() => onOpen(answer.chatId!)}>{a?.action ? "Review the move" : "Keep talking"}</Button>
          {a?.followups[0] && <Button variant="secondary" className="h-10 flex-1 truncate" onClick={() => onAsk(a.followups[0]!)}>{a.followups[0]}</Button>}
        </div>
      )}
    </section>
  );
}

function Launcher({ badges, onGo }: { badges: TileBadges; onGo: (k: TileKey) => void }) {
  const [info, setInfo] = useState<TileKey | null>(null);
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null; fired: boolean }>({ timer: null, fired: false });

  const badgeFor = (k: TileKey): number | "dot" | null =>
    k === "fantasy" ? badges.fantasy : k === "live" ? badges.live : k === "status" ? badges.status
      : k === "cards" ? (badges.cards ? "dot" : null) : k === "lab" ? (badges.lab ? "dot" : null) : k === "stubs" ? (badges.stubs ? "dot" : null) : null;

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

function UpNext({ title, items }: { title: string; items: Array<{ k: string; v: string }> }) {
  const list = items.slice(0, 3);
  if (!list.length) return null;
  return (
    <section aria-label={title}>
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
        <Clock className="h-3 w-3" /> {title}
      </p>
      <div className="flex gap-2">
        {list.map((x) => (
          <div key={x.k + x.v} className="start-glass min-w-0 flex-1 rounded-xl px-2.5 py-2">
            <p className="truncate font-display text-lg leading-none text-primary">{x.k}</p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-muted-foreground">{x.v}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
