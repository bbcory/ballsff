import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeftRight, ChevronDown, FlaskConical, HelpCircle, Radio, Home, LayoutGrid, Loader2, Plus, Repeat, Search, Share2, Users, X } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { useOpenPlayer } from "@/lib/player-sheet";
import { letter, isOut, type LabPlayer } from "@/lib/lab";
import { normName } from "@/lib/lab-ask";
import { useLab } from "./lab-context";

const TABS = [
  { to: "/lab", label: "Home", icon: Home, exact: true },
  { to: "/lab/trade", label: "Trade", icon: ArrowLeftRight, exact: false },
  { to: "/lab/start-sit", label: "Start/Sit", icon: Users, exact: false },
  { to: "/lab/waivers", label: "Waivers", icon: Repeat, exact: false },
] as const;

const MORE = [
  { to: "/lab/rankings", label: "Rankings", hint: "Weekly and rest-of-season, with tiers" },
  { to: "/lab/playoffs", label: "Playoffs", hint: "Weeks 15–17 matchups and schedules" },
  { to: "/lab/ask", label: "Ask the Lab", hint: "Type a question, get an answer" },
  { to: "/lab/polls", label: "Friend polls", hint: "Who to start, trade votes" },
  { to: "/lab/leagues", label: "My leagues", hint: "Add Sleeper, ESPN or a manual team" },
] as const;

/** Lab's own frame: shared top bar with a team picker, lab-tinted, own bottom tabs. */
const STREAM_STORE = "bb-lab-stream";

export function LabShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [more, setMore] = useState(false);
  const [stream, setStreamState] = useState(false);
  useEffect(() => { setStreamState(localStorage.getItem(STREAM_STORE) === "1"); }, []);
  const setStream = (v: boolean) => { setStreamState(v); localStorage.setItem(STREAM_STORE, v ? "1" : "0"); };
  const moreActive = MORE.some((m) => pathname.startsWith(m.to));
  return (
    <div className={`flex h-[100dvh] flex-col overflow-hidden bg-background ${stream ? "lab-stream" : ""}`}>
      {stream ? (
        <header className="lab-stream-bar flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-[calc(var(--safe-top)+0.5rem)]">
          <span className="flex items-center gap-2">
            <img src="/icon.png" alt="BB Sports" className="h-9 w-9 rounded-lg" />
            <span className="font-display text-xl uppercase leading-none tracking-wide">BB Sports <span className="text-lab">Lab</span></span>
          </span>
          <button type="button" onClick={() => setStream(false)} className="flex items-center gap-1.5 rounded-full border border-lab/50 bg-lab/10 px-3 py-1.5 text-[11px] font-bold uppercase text-lab">
            <Radio className="h-3.5 w-3.5 animate-pulse" /> Live · Exit
          </button>
        </header>
      ) : (
        <AppTopBar middle={<TeamPicker />} settingsTo="/live/settings" />
      )}
      <div className={`shrink-0 bg-gradient-to-r from-lab/0 via-lab/70 to-lab/0 ${stream ? "h-1" : "h-0.5"}`} />
      {!stream && (
        <button type="button" onClick={() => setStream(true)} className="mx-auto mt-2 flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-[10px] font-semibold uppercase text-muted-foreground">
          <Radio className="h-3 w-3 text-lab" /> Stream mode
        </button>
      )}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Stream mode keeps content high: the creator's face covers the lower screen on a green-screen live. */}
        <div className={`mx-auto w-full max-w-2xl px-3 pt-3 ${stream ? "pb-[50dvh]" : "pb-8"}`}>{children}</div>
      </main>
      <nav className="shrink-0 border-t border-border bg-background pb-[var(--safe-bottom)]">
        <ul className="mx-auto flex max-w-md items-stretch">
          {TABS.map((t) => (
            <li key={t.to} className="flex-1">
              <Link to={t.to} activeOptions={{ exact: t.exact }} className="flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[9px] font-semibold uppercase text-muted-foreground" activeProps={{ className: "text-lab" }}>
                <t.icon className="h-5 w-5" />
                {t.label}
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <button type="button" onClick={() => setMore(true)} className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 py-2 text-[9px] font-semibold uppercase ${moreActive ? "text-lab" : "text-muted-foreground"}`}>
              <LayoutGrid className="h-5 w-5" />
              More
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="rounded-t-2xl bg-background pb-[max(1.5rem,var(--safe-bottom))]">
          <SheetHeader><SheetTitle className="flex items-center gap-2 uppercase"><FlaskConical className="h-4 w-4 text-lab" /> Lab</SheetTitle></SheetHeader>
          <div className="mt-3 grid gap-1">
            {MORE.map((m) => (
              <Link key={m.to} to={m.to} onClick={() => setMore(false)} className="flex min-h-12 flex-col justify-center rounded-xl px-3 py-2 active:bg-surface-2" activeProps={{ className: "bg-surface-2 ring-1 ring-lab/40" }}>
                <span className="text-sm font-semibold">{m.label}</span>
                <span className="text-[11px] text-muted-foreground">{m.hint}</span>
              </Link>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function TeamPicker() {
  const { leagues, leagueKey, setLeagueKey, league, preset } = useLab();
  const [open, setOpen] = useState(false);
  const current = leagues.find((l) => l.key === leagueKey);
  const team = league?.teams.find((t) => t.id === league.myTeamId);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 max-w-full items-center gap-1 text-left">
        <span className="min-w-0">
          <span className="block truncate font-display text-[15px] uppercase leading-tight">{current ? current.name : "Lab"}</span>
          <span className="block truncate text-[10px] leading-tight text-muted-foreground">{current ? team?.name ?? providerLabel(current.provider) : `Fantasy advice · ${preset.toUpperCase()}`}</span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-background pb-[max(1.5rem,var(--safe-bottom))]">
          <SheetHeader><SheetTitle className="uppercase">Advice for</SheetTitle></SheetHeader>
          <div className="mt-3 grid gap-1">
            <button type="button" onClick={() => { setLeagueKey(null); setOpen(false); }} className={`flex min-h-12 items-center justify-between rounded-xl px-3 text-left ${!leagueKey ? "bg-surface-2 ring-1 ring-lab/40" : ""}`}>
              <span><span className="block text-sm font-semibold">No team — just browse</span><span className="text-[11px] text-muted-foreground">Rankings and calculators with a scoring preset</span></span>
            </button>
            {leagues.map((l) => (
              <button key={l.key} type="button" onClick={() => { setLeagueKey(l.key); setOpen(false); }} className={`flex min-h-12 items-center justify-between gap-2 rounded-xl px-3 text-left ${l.key === leagueKey ? "bg-surface-2 ring-1 ring-lab/40" : ""}`}>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{l.name}</span><span className="text-[11px] text-muted-foreground">{providerLabel(l.provider)}{l.teamName ? ` · ${l.teamName}` : ""}</span></span>
              </button>
            ))}
            <Link to="/lab/leagues" onClick={() => setOpen(false)} className="mt-1 flex min-h-12 items-center gap-2 rounded-xl border border-dashed border-lab/50 px-3 text-sm font-semibold text-lab">
              <Plus className="h-4 w-4" /> Add a league or team
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function providerLabel(p: string) {
  return p === "app" ? "BB league" : p === "sleeper" ? "Sleeper" : p === "espn" ? "ESPN" : "Manual team";
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-3">
      <h1 className="font-display text-2xl uppercase leading-none">{title}</h1>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function Card({ title, right, children, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-3 rounded-2xl border border-border bg-surface-1 p-3 ${className}`}>
      {(title || right) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title && <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** The plain-English answer that leads every screen. */
export function Verdict({ tone, title, children }: { tone: "good" | "ok" | "bad"; title: string; children?: ReactNode }) {
  const c = tone === "good" ? "border-success/40 bg-success/10" : tone === "bad" ? "border-destructive/40 bg-destructive/10" : "border-lab/40 bg-lab/10";
  return (
    <div className={`mb-3 rounded-2xl border p-3 ${c}`}>
      <p className="font-display text-lg uppercase leading-tight">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function GradeChip({ score, size = "sm" }: { score: number; size?: "sm" | "lg" }) {
  const tone = score >= 72 ? "bg-success/15 text-success border-success/40" : score >= 45 ? "bg-lab/15 text-lab border-lab/40" : score >= 30 ? "bg-warning/15 text-warning border-warning/40" : "bg-destructive/15 text-destructive border-destructive/40";
  return (
    <span className={`inline-flex items-center justify-center rounded-md border font-display tabular-nums ${size === "lg" ? "h-10 min-w-10 px-2 text-xl" : "h-6 min-w-8 px-1 text-xs"} ${tone}`} title={`${score} / 99`}>
      {letter(score)}
    </span>
  );
}

export function ValueNum({ v }: { v: number }) {
  return <span className="font-display tabular-nums text-sm">{v}</span>;
}

export function Why({ children }: { children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger aria-label="Why?" className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground">
        <HelpCircle className="h-3.5 w-3.5" />
      </PopoverTrigger>
      <PopoverContent className="w-64 text-xs leading-relaxed">{children}</PopoverContent>
    </Popover>
  );
}

export function MatchupDot({ grade }: { grade: number | null }) {
  if (grade === null) return <span className="text-[10px] text-muted-foreground">—</span>;
  const c = grade <= 3 ? "bg-success" : grade <= 7 ? "bg-warning" : "bg-destructive";
  return <span className={`inline-block h-2 w-2 rounded-full ${c}`} title={`Matchup ${grade}/10 (1 easiest)`} />;
}

export function InjuryTag({ injury }: { injury: string }) {
  if (!injury) return null;
  const bad = isOut(injury);
  return <span className={`rounded px-1 text-[9px] font-bold uppercase ${bad ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning"}`}>{injury.length > 4 ? injury.slice(0, 3) : injury}</span>;
}

/** One compact player row. Tap name to open the shared player card. */
export function PlayerLine({ p, right, sub, onRemove }: { p: LabPlayer; right?: ReactNode; sub?: ReactNode; onRemove?: () => void }) {
  const open = useOpenPlayer();
  return (
    <div className="flex min-h-12 items-center gap-2 py-1.5">
      <button type="button" onClick={() => open(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        {p.headshot ? <img src={p.headshot} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold">{p.pos}</span>}
        <span className="min-w-0">
          <span className="flex items-center gap-1.5"><span className="truncate text-sm font-semibold">{p.name}</span><InjuryTag injury={p.injury} /></span>
          <span className="block truncate text-[11px] text-muted-foreground">{sub ?? `${p.pos} · ${p.team || "FA"}${p.opp ? ` · vs ${p.opp}` : " · bye"}`}</span>
        </span>
      </button>
      {right}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${p.name}`} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>
      )}
    </div>
  );
}

/** Search the whole pool (or a given list) and pick a player. */
export function PlayerPicker({ label, onPick, exclude, from, positions }: { label: string; onPick: (p: LabPlayer) => void; exclude?: Set<string> | undefined; from?: LabPlayer[] | undefined; positions?: string[] | undefined }) {
  const { pool } = useLab();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const list = from ?? pool?.players ?? [];
  const hits = useMemo(() => {
    const t = normName(q);
    return list
      .filter((p) => !exclude?.has(p.id) && (!positions || positions.includes(p.pos)) && (!t || normName(p.name).includes(t) || p.team.toLowerCase() === t))
      .slice(0, 40);
  }, [q, list, exclude, positions]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border text-sm font-semibold text-muted-foreground active:bg-surface-2">
        <Plus className="h-4 w-4" /> {label}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="flex h-[85dvh] flex-col rounded-t-2xl bg-background pb-[max(1rem,var(--safe-bottom))]">
          <SheetHeader><SheetTitle className="uppercase">{label}</SheetTitle></SheetHeader>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players or a team (e.g. DAL)" className="h-11 pl-9" />
          </div>
          <div className="mt-2 min-h-0 flex-1 divide-y divide-border overflow-y-auto">
            {hits.map((p) => (
              <button key={p.id} type="button" onClick={() => { onPick(p); setOpen(false); setQ(""); }} className="flex w-full items-center justify-between gap-2 py-2 text-left">
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="text-[11px] text-muted-foreground">{p.pos} · {p.team || "FA"} · {p.week} this week</span></span>
                <GradeChip score={p.value} />
              </button>
            ))}
            {hits.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No players match.</p>}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function Loading({ label = "Crunching the numbers…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-lab" /> {label}
    </div>
  );
}

export function NeedTeam({ what }: { what: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-lab/50 bg-lab/5 p-4 text-center">
      <p className="text-sm font-semibold">Pick a team to get {what}</p>
      <p className="mt-1 text-xs text-muted-foreground">Use a BB league, connect Sleeper or ESPN, or type in your players.</p>
      <Link to="/lab/leagues" className="mt-3 inline-flex h-10 items-center rounded-xl bg-lab px-4 text-sm font-semibold text-lab-foreground">Add a team</Link>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface-2 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={`h-8 shrink-0 flex-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold ${value === o.value ? "bg-lab text-lab-foreground" : "text-muted-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------- Share cards ------------------------------ */

function cssVar(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Draws a simple Lab card on a canvas and shares or downloads it. */
export async function shareLabCard(card: { kicker: string; title: string; lines: { left: string; right?: string }[]; footer?: string }) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const bg = cssVar("--background", "#0b1220"), fg = cssVar("--foreground", "#f5f7fb"), lab = cssVar("--lab", "#4fd1c5"), muted = cssVar("--muted-foreground", "#8a94a6"), surface = cssVar("--surface-2", "#1a2233");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.8, 0, 50, W * 0.8, 0, 900);
  g.addColorStop(0, lab); g.addColorStop(1, "transparent");
  ctx.globalAlpha = 0.25; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  ctx.fillStyle = lab; ctx.font = "bold 40px system-ui, sans-serif"; ctx.fillText(card.kicker.toUpperCase(), 80, 140);
  ctx.fillStyle = fg; ctx.font = "800 76px system-ui, sans-serif";
  wrap(ctx, card.title, 80, 240, W - 160, 88).forEach((l, i) => ctx.fillText(l, 80, 240 + i * 88));
  let y = 520;
  for (const line of card.lines.slice(0, 8)) {
    ctx.fillStyle = surface; roundRect(ctx, 80, y - 64, W - 160, 96, 24); ctx.fill();
    ctx.fillStyle = fg; ctx.font = "600 42px system-ui, sans-serif"; ctx.fillText(clip(ctx, line.left, W - 420), 116, y);
    if (line.right) { ctx.fillStyle = lab; ctx.font = "800 44px system-ui, sans-serif"; const w = ctx.measureText(line.right).width; ctx.fillText(line.right, W - 116 - w, y); }
    y += 118;
  }
  if (card.footer) { ctx.fillStyle = muted; ctx.font = "500 34px system-ui, sans-serif"; wrap(ctx, card.footer, 80, H - 150, W - 160, 44).slice(0, 2).forEach((l, i) => ctx.fillText(l, 80, H - 150 + i * 44)); }
  ctx.fillStyle = lab; ctx.font = "bold 36px system-ui, sans-serif"; ctx.fillText("BB SPORTS LAB", 80, H - 50);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) return;
  const file = new File([blob], "bb-lab.png", { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: card.title }); return; } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "bb-lab.png"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, _x: number, _y: number, max: number, _lh: number) {
  const words = text.split(" "); const lines: string[] = []; let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}
function clip(ctx: CanvasRenderingContext2D, t: string, max: number) {
  if (ctx.measureText(t).width <= max) return t;
  let s = t; while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function ShareButton({ onShare, label = "Share" }: { onShare: () => void; label?: string }) {
  return (
    <button type="button" onClick={onShare} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold">
      <Share2 className="h-3.5 w-3.5" /> {label}
    </button>
  );
}
