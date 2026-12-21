/**
 * The Games arcade kit: shell, top strip (BB Points, level ring, streak),
 * player faces, sounds, confetti, loading and how-to-play. Every Games screen
 * renders inside <GamesShell>, which scopes the arcade design layer.
 */
import { safeReturnPath } from "@/lib/growth";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame, HelpCircle, Volume2, VolumeX } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { myPointsQuery } from "@/components/points-pill";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { smartBack } from "@/lib/nav-history";
import { loadPack } from "@/lib/games/load";
import { GAME_INFO, SPORT_GAMES, type GameKey, type GameSport } from "@/lib/games/sports";
import { faceUrl, player, type PackIndex } from "@/lib/games/pack";
import { gamesHomeQuery } from "@/lib/games.functions";

// ---------------------------------------------------------------- pack

export function usePack(sport: GameSport) {
  return useQuery({ queryKey: ["games", "pack", sport], queryFn: () => loadPack(sport), staleTime: Infinity, gcTime: Infinity, retry: 2 });
}

// ---------------------------------------------------------------- sound

const SOUND_KEY = "bb-games-sound";

export function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
}

type Sfx = "tap" | "lock" | "spin" | "win" | "lose" | "horn" | "buzz" | "tick" | "stamp" | "good" | "bad" | "coin" | "whoosh" | "reveal" | "milestone";

let ctx: AudioContext | null = null;

/** Tiny synthesized sounds (no audio files) plus a matching haptic. */
export function sfx(kind: Sfx, step = 0) {
  haptic(kind === "win" || kind === "horn" || kind === "milestone" ? "success" : kind === "lose" || kind === "buzz" || kind === "bad" ? "warning" : kind === "lock" || kind === "stamp" || kind === "good" ? "medium" : "light");
  if (typeof window === "undefined" || !soundOn()) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    const c = ctx;
    // A context first made outside a tap (a sound fired from a timer) starts suspended on iPhones and would
    // stay silent: wake it on every sound, which works as soon as one comes from a tap. A refusal is fine.
    if (c.state === "suspended") void Promise.resolve(c.resume()).catch(() => undefined);
    const t0 = c.currentTime;
    const tone = (freq: number, start: number, dur: number, type: OscillatorType = "square", vol = 0.06, slide?: number) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0 + start);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + start + dur);
      g.gain.setValueAtTime(vol, t0 + start);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      o.connect(g).connect(c.destination);
      o.start(t0 + start);
      o.stop(t0 + start + dur + 0.02);
    };
    if (kind === "tap") tone(660, 0, 0.05, "triangle", 0.05);
    else if (kind === "tick") tone(1200, 0, 0.025, "square", 0.025);
    else if (kind === "lock") (tone(420, 0, 0.06, "square", 0.06), tone(840, 0.05, 0.08, "triangle", 0.05));
    else if (kind === "stamp") tone(140, 0, 0.12, "sawtooth", 0.08, 70);
    else if (kind === "spin") tone(300, 0, 0.35, "sawtooth", 0.03, 900);
    else if (kind === "win") [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.18, "triangle", 0.06));
    else if (kind === "horn") (tone(233, 0, 0.6, "sawtooth", 0.07), tone(294, 0, 0.6, "sawtooth", 0.05));
    else if (kind === "lose") tone(330, 0, 0.35, "triangle", 0.06, 160);
    else if (kind === "buzz") tone(110, 0, 0.45, "square", 0.07);
    // A right answer climbs a pentatonic scale with the streak (step), so a hot run sounds hot.
    else if (kind === "good") {
      const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
      const f = scale[Math.min(scale.length - 1, Math.max(0, step))] ?? 523;
      tone(f, 0, 0.09, "triangle", 0.07);
      tone(f * 1.5, 0.07, 0.16, "triangle", 0.05);
    } else if (kind === "bad") (tone(196, 0, 0.16, "sawtooth", 0.06, 120), tone(98, 0.12, 0.3, "square", 0.05, 70));
    else if (kind === "coin") (tone(988, 0, 0.07, "square", 0.04), tone(1319, 0.07, 0.22, "square", 0.04));
    else if (kind === "whoosh") tone(180, 0, 0.22, "sawtooth", 0.025, 1400);
    else if (kind === "reveal") (tone(392, 0, 0.08, "triangle", 0.05), tone(587, 0.08, 0.08, "triangle", 0.05), tone(784, 0.16, 0.2, "triangle", 0.06));
    else if (kind === "milestone") [523, 659, 784, 1047, 1319].forEach((f, i) => (tone(f, i * 0.07, 0.22, "triangle", 0.06), tone(f / 2, i * 0.07, 0.22, "sawtooth", 0.025)));
  } catch {
    /* no audio here */
  }
}

// ---------------------------------------------------------------- confetti

export function confetti(count = 70) {
  if (typeof document === "undefined") return;
  const colors = ["var(--ga)", "var(--gb)", "var(--g-good)", "var(--g-near)", "var(--g-ink)"];
  const host = document.querySelector(".games-arcade") ?? document.body;
  for (let i = 0; i < count; i++) {
    const el = document.createElement("i");
    el.className = "g-confetti-bit";
    const style = el.style as CSSStyleDeclaration;
    style.left = `${Math.random() * 100}vw`;
    style.background = colors[i % colors.length] ?? "var(--ga)";
    style.setProperty("--dx", `${(Math.random() - 0.5) * 40}vw`);
    style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 1440)}deg`);
    style.setProperty("--dur", `${1.6 + Math.random() * 1.6}s`);
    style.animationDelay = `${Math.random() * 0.25}s`;
    host.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }
}

/** Before sending someone to sign in: remember this screen (a duel or room invite, the board) so they come straight back. */
export function rememberReturn() {
  if (typeof window === "undefined") return;
  const back = safeReturnPath(window.location.pathname + window.location.search);
  try {
    if (back) sessionStorage.setItem("bb-after-login", back);
  } catch {
    /* private mode */
  }
}

// ---------------------------------------------------------------- moments
// Short-lived effects any game can fire: no state, no re-render, gone in about a second.

type Tone = "gold" | "good" | "bad";

function fxOff(): boolean {
  return typeof document === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

function fxNode(cls: string, tone: Tone, ms: number): HTMLElement {
  const el = document.createElement("i");
  el.className = cls;
  el.dataset["tone"] = tone;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

/** Where an effect starts: the middle of an element, or a point, or the middle of the screen. */
function fxPoint(at?: Element | { x: number; y: number } | null): { x: number; y: number } {
  if (at && "getBoundingClientRect" in at) {
    const r = at.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  if (at) return at;
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
}

/** Words that rise and fade ("+10", "Nice", "So close"). */
export function floater(text: string, at?: Element | { x: number; y: number } | null, tone: Tone = "gold") {
  if (typeof document === "undefined") return;
  const p = fxPoint(at);
  const el = fxNode("g-floater", tone, 1100);
  el.textContent = text;
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
}

/** A ring of sparks from a point. */
export function sparks(at?: Element | { x: number; y: number } | null, tone: Tone = "gold", count = 12) {
  if (fxOff()) return;
  const p = fxPoint(at);
  for (let i = 0; i < count; i++) {
    const el = fxNode("g-spark", tone, 700);
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const d = 38 + Math.random() * 46;
    el.style.left = `${p.x - 3}px`;
    el.style.top = `${p.y - 3}px`;
    el.style.setProperty("--sx", `${Math.cos(a) * d}px`);
    el.style.setProperty("--sy", `${Math.sin(a) * d}px`);
  }
}

/** A quick wash of colour over the whole screen. */
export function flash(tone: Tone = "gold") {
  if (fxOff()) return;
  fxNode("g-flash", tone, 500);
}

/** A banner that slams in for a big moment ("10 IN A ROW"). */
export function slam(text: string) {
  if (typeof document === "undefined") return;
  document.querySelectorAll(".g-slam").forEach((n) => n.remove());
  const el = fxNode("g-slam", "gold", 1550);
  el.textContent = text;
}

/** Right answer: sound that climbs with the streak, sparks, and a banner at round numbers. */
export function hitRight(streak: number, at?: Element | { x: number; y: number } | null) {
  sfx("good", Math.max(0, streak - 1));
  sparks(at, "good", 10);
  if (streak > 0 && (streak === 5 || streak % 10 === 0)) {
    setTimeout(() => {
      sfx("milestone");
      slam(`${streak} in a row`);
      confetti(streak >= 20 ? 70 : 40);
    }, 280);
  }
}

/** Wrong answer: a thud and a red wash. */
export function hitWrong() {
  sfx("bad");
  flash("bad");
}

// ---------------------------------------------------------------- shell

export function GamesShell({
  title,
  game,
  back = true,
  children,
  wide = false,
  deskWide = false,
  focus,
}: {
  title: string;
  game?: GameKey;
  back?: boolean;
  children: ReactNode;
  wide?: boolean;
  /** Computer only: full content width (phones/the app keep their normal width). */
  deskWide?: boolean;
  /** A game in play owns the screen: no section row, the game's name in the bar. Default: every screen but Games home. */
  focus?: boolean;
}) {
  const router = useRouter();
  const navigate = useNavigate();
  const goBack = () => smartBack(router, () => void navigate({ to: "/games" }));
  return (
    <div className={`games-arcade flex min-h-[100dvh] flex-col`} data-game={game}>
      <div className="sticky top-0 z-40">
        <AppTopBar
          title={title}
          onBack={back ? goBack : undefined}
          settingsTo="/live/settings"
          sections={!(focus ?? back)}
          middle={(focus ?? back) ? <span className="block truncate g-title text-[1.45rem] leading-none g-chrome">{title}</span> : undefined}
        />
        <GamesStrip />
      </div>
      <main className={`mx-auto box-border w-full ${wide ? "max-w-3xl" : "max-w-xl"} ${deskWide ? "desk:max-w-5xl" : wide ? "desk:max-w-4xl" : "desk:max-w-2xl"} flex-1 px-3 pb-[max(2.5rem,var(--safe-bottom))] pt-3`}>{children}</main>
    </div>
  );
}

/** Always-on strip inside Games: BB Points, level ring, Games streak, sound. */
export function GamesStrip() {
  const { user } = useAuth();
  const points = useQuery({ ...myPointsQuery(), enabled: Boolean(user) });
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const [sound, setSound] = useState(true);
  useEffect(() => setSound(soundOn()), []);
  const level = points.data?.level;
  const p = Math.max(0, Math.min(1, level?.progress ?? 0));
  return (
    <div className="border-b border-[color:var(--g-line)] bg-[color:var(--g-bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-11 max-w-3xl items-center gap-2 px-3">
        {user ? (
          <>
            <Link to="/points" className="flex items-center gap-2" aria-label={`Level ${level?.level ?? 1}`}>
              <span className="g-ring flex h-8 w-8 items-center justify-center" style={{ "--p": p } as CSSProperties}>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--g-bg)] font-display text-[13px] leading-none">{level?.level ?? 1}</span>
              </span>
              <span className="leading-tight">
                <span className="block text-[10px] font-bold uppercase tracking-[0.18em] g-dim">{level?.tier ?? "Rookie"}</span>
                <span className="block font-display text-[15px] tabular-nums">{(points.data?.balance ?? 0).toLocaleString("en-US")} <span className="text-[10px] g-dim">BB</span></span>
              </span>
            </Link>
            <span className="ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 g-panel-2" aria-label={`Games streak ${home.data?.streak ?? 0} days`}>
              <Flame className={`h-4 w-4 g-accent ${(home.data?.streak ?? 0) > 0 ? "g-flame" : "opacity-40"}`} />
              <span className="font-display text-[15px] tabular-nums">{home.data?.streak ?? 0}</span>
            </span>
          </>
        ) : (
          <Link to="/login" onClick={rememberReturn} className="text-[12px] font-bold uppercase tracking-wide g-accent">Sign in to save streaks and earn BB Points</Link>
        )}
        <button
          type="button"
          aria-label={sound ? "Mute game sounds" : "Turn game sounds on"}
          className={`${user ? "" : "ml-auto"} flex h-8 w-8 items-center justify-center rounded-full g-panel-2`}
          onClick={() => {
            setSoundOn(!sound);
            setSound(!sound);
            if (!sound) sfx("tap");
          }}
        >
          {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 g-dim" />}
        </button>
      </div>
    </div>
  );
}

export function GamesSplash({ label = "Loading the board" }: { label?: string }) {
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-4">
      <div className="g-jumbotron flex h-24 w-44 items-center justify-center">
        <span className="g-title text-4xl g-chrome g-flicker">BB</span>
      </div>
      <p className="text-[12px] font-bold uppercase tracking-[0.3em] g-dim">{label}</p>
      <div className="g-bar w-40">
        <i className="g-loading-bar" style={{ width: "40%" }} />
      </div>
    </div>
  );
}

export function PackGate({ sport, children }: { sport: GameSport; children: (index: PackIndex) => ReactNode }) {
  const pack = usePack(sport);
  if (pack.isLoading) return <GamesSplash />;
  if (pack.error || !pack.data)
    return (
      <div className="g-panel mt-8 p-6 text-center">
        <p className="g-title text-3xl g-chrome">Board's down</p>
        <p className="mt-2 text-sm g-dim">{pack.error instanceof Error ? pack.error.message : "The player data didn't load."}</p>
        <button type="button" className="g-btn mt-4" onClick={() => void pack.refetch()}>Try again</button>
      </div>
    );
  return <>{children(pack.data)}</>;
}

// ---------------------------------------------------------------- faces

/** A player's face (headshot when one exists) or a jersey-number tile in team colors. */
export function Face({ index, p, color, size = 44, className = "" }: { index: PackIndex; p: number; color?: string | undefined; size?: number; className?: string }) {
  const pl = player(index, p);
  const src = faceUrl(index, p);
  const [broken, setBroken] = useState(false);
  const bg = color ?? "var(--g-panel-2)";
  const style: CSSProperties = { width: size, height: size, background: `linear-gradient(160deg, ${bg}, var(--g-bg))` };
  if (src && !broken)
    return (
      <span className={`relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-xl ${className}`} style={style}>
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className="h-[112%] w-auto max-w-none object-cover object-top" />
      </span>
    );
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl font-display leading-none ${className}`} style={{ ...style, fontSize: size * 0.48, color: "var(--g-ink)", textShadow: "0 2px 0 var(--g-shade)" }}>
      {pl.j ? `#${pl.j}` : initials(pl.n)}
    </span>
  );
}

/** The board surface for a sport (court, turf, ice, diamond). */
export function sportSurface(sport: GameSport): string {
  switch (sport) {
    case "nfl":
      return "g-turf";
    case "ncaaf":
      return "g-turf-college";
    case "wnba":
      return "g-floor-wnba";
    case "ncaam":
    case "ncaaw":
      return "g-court-college";
    case "nhl":
      return "g-ice";
    case "mlb":
      return "g-diamond";
    default:
      return "g-court";
  }
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

// ---------------------------------------------------------------- how to play

const SEEN_KEY = "bb-games-howto";

export function useHowTo(game: GameKey) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
      if (!seen.includes(game)) setOpen(true);
    } catch {
      /* ignore */
    }
  }, [game]);
  const close = () => {
    setOpen(false);
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
      if (!seen.includes(game)) localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, game]));
    } catch {
      /* ignore */
    }
  };
  return { open, show: () => setOpen(true), close };
}

export function HowToPlay({ game, open, onClose, extra }: { game: GameKey; open: boolean; onClose: () => void; extra?: ReactNode }) {
  const info = GAME_INFO[game];
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="games-arcade max-w-sm border-[color:var(--g-line)]" data-game={game}>
        <DialogHeader>
          <DialogTitle className="g-title text-4xl g-chrome">{info.name}</DialogTitle>
          <DialogDescription className="g-dim">{info.blurb}</DialogDescription>
        </DialogHeader>
        <ol className="mt-1 space-y-2">
          {info.steps.map((s, i) => (
            <li key={s} className="flex gap-3 g-panel-2 p-3 g-rise" style={{ animationDelay: `${i * 80}ms` }}>
              <span className="g-title text-3xl g-accent">{i + 1}</span>
              <span className="text-sm leading-snug">{s}</span>
            </li>
          ))}
        </ol>
        {extra}
        <button type="button" className="g-btn mt-2 w-full" onClick={onClose}>Let's play</button>
      </DialogContent>
    </Dialog>
  );
}

export function HelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="How to play" onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-full g-panel-2">
      <HelpCircle className="h-4 w-4" />
    </button>
  );
}

// ---------------------------------------------------------------- numbers

/** A number that rolls up to its value. */
export function Roll({ value, dp = 0, ms = 900, className = "" }: { value: number; dp?: number; ms?: number; className?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <span className={`tabular-nums ${className}`}>{shown.toFixed(dp)}</span>;
}

/** Stable shuffled list of reveal faces for the board animations. */
export function useShuffleFrames<T>(items: readonly T[], running: boolean, every = 70): T | undefined {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!running || items.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % items.length), every);
    return () => clearInterval(id);
  }, [running, items.length, every]);
  return useMemo(() => items[i % Math.max(1, items.length)], [items, i]);
}

export function SportPills({ sport, onPick, sports }: { sport: GameSport; onPick: (s: GameSport) => void; sports: readonly GameSport[] }) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {sports.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => {
            sfx("tap");
            onPick(s);
          }}
          className={`h-9 min-w-[3.6rem] shrink-0 flex-1 rounded-full px-3 font-display text-lg tracking-wide transition-colors ${s === sport ? "g-btn !min-h-9 !rounded-full !text-lg" : "g-panel-2"}`}
        >
          {SPORT_GAMES[s].label}
        </button>
      ))}
    </div>
  );
}
