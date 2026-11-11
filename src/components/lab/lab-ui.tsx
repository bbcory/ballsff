import { useMemo, useState, type ReactNode } from "react";
import { useRef } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeftRight, ChevronDown, FlaskConical, HelpCircle, Home, LayoutGrid, Loader2, MessageCircleQuestion, Plus, RefreshCw, Search, Share2, Users, Vote, X } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { useDesktop } from "@/lib/desktop";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { useOpenPlayer } from "@/lib/player-sheet";
import { letter, isOut, SCORING_PRESETS, type LabPlayer } from "@/lib/lab";
import { normName } from "@/lib/lab-ask";
import { useLab, useLabMaybe } from "./lab-context";
import { LAB_TOOLS } from "./lab-tools";
import { LAB_WORKSPACES, STANDALONE_TOOLS, workspaceTools } from "./lab-workspaces";
import { WorkspaceHeader } from "./workspace-header";
import { PageTransition } from "@/components/page-transition";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { CountUp } from "@/components/count-up";
import { ShareFrame } from "./share-frame";

const TABS = [
  { to: "/lab", label: "Home", icon: Home, exact: true },
  { to: "/lab/trade", label: "Trade", icon: ArrowLeftRight, exact: false },
  { to: "/lab/start-sit", label: "Start/Sit", icon: Users, exact: false },
  { to: "/lab/search", label: "Search", icon: Search, exact: false },
] as const;

const MORE = [
  { to: "/lab/ask", label: "Ask the Lab", hint: "Type a question, get an answer", icon: MessageCircleQuestion },
  { to: "/lab/polls", label: "Friend polls", hint: "Start/sit and trade votes", icon: Vote },
  { to: "/lab/leagues", label: "My leagues", hint: "Sleeper, ESPN, MFL or manual", icon: Users },
] as const;

/** Lab's own frame: shared top bar with a team picker, lab-tinted, own bottom tabs. */
export function LabShell({ children }: { children: ReactNode }) {
  const labMain = useRef<HTMLElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [more, setMore] = useState(false);
  const desktop = useDesktop();
  const moreActive = [...MORE, ...LAB_TOOLS.filter((t) => !["/lab/trade", "/lab/start-sit"].includes(t.to))].some((m) => pathname.startsWith(m.to));
  return (
    <div className="lab-look flex h-[100dvh] flex-col overflow-hidden bg-background">
      <AppTopBar middle={<TeamPicker />} settingsTo="/live/settings" />
      <div className="h-0.5 shrink-0 bg-gradient-to-r from-lab/0 via-lab/80 to-lab/0" />
      <main ref={labMain} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain desk:order-2">
        <PullToRefresh scrollRef={labMain}><div className="mx-auto w-full max-w-4xl desk:max-w-6xl px-3 [html[data-design=premium]_&]:px-4 pb-8 pt-3"><LeagueErrorBanner /><WorkspaceHeader /><PageTransition>{children}</PageTransition></div></PullToRefresh>
      </main>
      {/* Phone: bottom tabs. Computer (desk:): a tab strip under the top bar. */}
      <nav className="shrink-0 border-t border-border bg-background pb-[var(--safe-bottom)] desk:order-1 desk:border-b desk:border-t-0 desk:pb-0">
        <ul className="mx-auto flex max-w-md items-stretch desk:max-w-6xl desk:gap-1 desk:px-3 desk:py-1.5">
          {TABS.map((t) => (
            <li key={t.to} className="flex-1 desk:flex-none">
              <Link to={t.to} activeOptions={{ exact: t.exact }} className="flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[9px] font-semibold uppercase text-muted-foreground desk-hover desk:min-h-9 desk:flex-row desk:gap-2 desk:rounded-lg desk:px-3 desk:py-1.5 desk:text-[12px] desk:normal-case" activeProps={{ className: "text-lab desk:bg-lab/10" }}>
                <t.icon className="h-5 w-5 desk:h-4 desk:w-4" />
                {t.label}
              </Link>
            </li>
          ))}
          <li className="flex-1 desk:ml-auto desk:flex-none">
            <button type="button" onClick={() => setMore(true)} className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 py-2 text-[9px] font-semibold uppercase desk-hover desk:min-h-9 desk:flex-row desk:gap-2 desk:rounded-lg desk:px-3 desk:py-1.5 desk:text-[12px] desk:normal-case ${moreActive ? "text-lab" : "text-muted-foreground"}`}>
              <LayoutGrid className="h-5 w-5 desk:h-4 desk:w-4" />
              Tools
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        {/* On a computer the tools open as a side panel instead of a bottom sheet. */}
        <SheetContent side={desktop ? "right" : "bottom"} className={desktop ? "w-[440px] overflow-y-auto bg-background sm:max-w-[440px]" : "rounded-t-2xl bg-background pb-[max(1.5rem,var(--safe-bottom))]"}>
          <SheetHeader><SheetTitle className="flex items-center gap-2 uppercase"><FlaskConical className="h-4 w-4 text-lab" /> All tools</SheetTitle></SheetHeader>
          <div className={desktop ? "mt-2" : "mt-2 max-h-[70dvh] overflow-y-auto"}>
            <div className="mb-4 grid grid-cols-3 gap-2">
              {MORE.map((m) => (
                <Link key={m.to} to={m.to} onClick={() => setMore(false)} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface-1 px-2 py-2 text-center">
                  <m.icon className="h-4 w-4 text-lab" />
                  <span className="text-[11px] font-semibold leading-tight">{m.label}</span>
                  <span className="text-[9px] leading-tight text-muted-foreground">{m.hint}</span>
                </Link>
              ))}
            </div>
            <ToolGrid onPick={() => setMore(false)} />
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
  return p === "app" ? "BB league" : p === "sleeper" ? "Sleeper" : p === "espn" ? "ESPN" : p === "mfl" ? "MyFantasyLeague" : "Manual team";
}

/** Shown above every Lab screen when the picked league couldn't be loaded. */
function LeagueErrorBanner() {
  const { leagueError, refetch, setLeagueKey } = useLab();
  if (!leagueError) return null;
  return (
    <div role="alert" className="mb-3 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-[12px]">
      <p className="font-semibold text-foreground">Couldn't load your league — showing general advice.</p>
      <p className="mt-0.5 text-muted-foreground">{leagueError}</p>
      <div className="mt-1.5 flex gap-3">
        <button type="button" onClick={refetch} className="font-semibold text-lab">Try again</button>
        <button type="button" onClick={() => setLeagueKey(null)} className="font-semibold text-muted-foreground">Browse without a team</button>
      </div>
    </div>
  );
}

/** Plain page title (no screenshot button) — pages that want one wrap their content in ShareFrame instead. */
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
    <section className={`mb-3 rounded-2xl border border-border bg-surface-1 p-3 [html[data-design=premium]_&]:panel [html[data-design=premium]_&]:p-4 ${className}`}>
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
      <button type="button" onClick={() => setOpen(true)} className="share-hide flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border text-sm font-semibold text-muted-foreground active:bg-surface-2">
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

/**
 * Spinner for Lab screens. When the player list failed to load (and nothing is
 * cached) it turns into an error with Try again, so a screen never spins forever.
 * `standalone` screens (polls, saved trades) don't depend on the player list.
 */
export function Loading({ label = "Crunching the numbers…", standalone = false, error, onRetry }: { label?: string; standalone?: boolean; error?: string | null; onRetry?: () => void }) {
  const lab = useLabMaybe();
  if (error) return <LoadError message={error} onRetry={onRetry} />;
  if (lab && !standalone && lab.poolError && !lab.pool) return <LoadError message={lab.poolError} onRetry={lab.refetch} onBrowse={lab.leagueKey ? () => lab.setLeagueKey(null) : undefined} />;
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-lab" /> {label}
    </div>
  );
}

export function LoadError({ message, onRetry, onBrowse }: { message: string; onRetry?: (() => void) | undefined; onBrowse?: (() => void) | undefined }) {
  return (
    <div role="alert" className="mx-auto flex max-w-sm flex-col items-center gap-2 py-14 text-center">
      <AlertTriangle className="h-7 w-7 text-warning" />
      <p className="font-display text-lg uppercase leading-tight">Couldn't load this</p>
      <p className="text-xs text-muted-foreground">{message || "The Lab's data didn't come back. Check your connection and try again."}</p>
      <div className="mt-2 flex gap-2">
        {onRetry && <button type="button" onClick={onRetry} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-lab px-4 text-sm font-semibold text-lab-foreground"><RefreshCw className="h-4 w-4" /> Try again</button>}
        {onBrowse && <button type="button" onClick={onBrowse} className="h-10 rounded-xl border border-border px-4 text-sm font-semibold">Browse without a team</button>}
      </div>
    </div>
  );
}

/** What each letter grade in the Lab means; one popover used on every screen that shows grades. */
export function GradeLegend({ kind = "value" }: { kind?: "value" | "pickup" | "trade" }) {
  return (
    <Popover>
      <PopoverTrigger aria-label="What the grades mean" className="inline-flex h-6 items-center gap-1 rounded-full px-1.5 text-[10px] font-semibold text-muted-foreground">
        <HelpCircle className="h-3.5 w-3.5" /> Grades
      </PopoverTrigger>
      <PopoverContent className="w-72 text-xs leading-relaxed">
        <p className="mb-1 font-semibold">Three kinds of grade</p>
        <ul className="space-y-1.5 text-muted-foreground">
          <li className={kind === "value" ? "text-foreground" : ""}><b>Value grade</b> (the chip next to a player): rest-of-season worth on a 1–99 scale in your scoring. A+ 93+, A 85+, B+ 72+, B 65+, C 45+, below 30 is a waiver-level player.</li>
          <li className={kind === "pickup" ? "text-foreground" : ""}><b>Pickup grade</b> ("Pickup B"): how he compares with the other players you can actually add at his position right now — not his overall value.</li>
          <li className={kind === "trade" ? "text-foreground" : ""}><b>Trade grade</b>: how the side receiving players does in this deal, from the value gap. B means about even.</li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** Scoring preset chips, used wherever a screen lets you pick a scoring style. */
export function ScoringChips() {
  const { league, preset, setPreset } = useLab();
  if (league) return <p className="text-[11px] text-muted-foreground">{league.name} scoring</p>;
  return <div className="flex gap-1.5 overflow-x-auto">{SCORING_PRESETS.map((s) => <Chip key={s.key} active={preset === s.key} onClick={() => setPreset(s.key)}>{s.label}</Chip>)}</div>;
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
export async function shareLabCard(card: { kicker: string; title: string; lines: { left: string; right?: string }[]; footer?: string; link?: string }, format: "post" | "story" = "post") {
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
  const raw = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!raw) return;
  const { toStory, shareImage } = await import("@/lib/story-card");
  const blob = format === "story" ? await toStory(raw, { kicker: card.kicker, link: card.link ?? "bbsports.app" }) : raw;
  await shareImage(blob, format === "story" ? "bb-lab-story.png" : "bb-lab.png", card.title, card.link);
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

/** Grouped tool cards. `preview` puts a live number or name on each card. */
export function ToolGrid({ onPick, preview }: { onPick?: () => void; preview?: Record<string, string | null | undefined> }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{LAB_WORKSPACES.map((w) => <section key={w.key} className="border-t-2 border-lab/40 pt-3"><Link to={w.to} onClick={onPick} className="flex items-center gap-2 text-sm font-semibold"><w.icon className="h-4 w-4 text-lab" />{w.label}</Link><div className="mt-2 grid grid-cols-2 gap-1">{workspaceTools(w).map((t) => <Link key={t.key} to={t.to} onClick={onPick} className="min-h-10 rounded-md px-2 py-2 text-xs hover:bg-surface-2"><span className="block font-semibold">{t.label}</span>{preview?.[t.key] && <span className="block text-[10px] text-muted-foreground">{preview[t.key]}</span>}</Link>)}</div></section>)}</div>
      <div className="flex flex-wrap gap-2 border-t border-border pt-3">{STANDALONE_TOOLS.map((t) => <Link key={t.key} to={t.to} onClick={onPick} className="flex min-h-10 items-center gap-2 rounded-md bg-surface-2 px-3 text-xs font-semibold"><t.icon className="h-4 w-4 text-lab" />{t.label}</Link>)}</div>
    </div>
  );
}

/** Shared layout for every Lab tool page. */
/** Every Lab tool page: title, blurb, optional filter chips — and the full-screen screenshot button. */
export function ToolPage({ title, blurb, chips, children, share = true }: { title: string; blurb: string; chips?: ReactNode; children: ReactNode; share?: boolean }) {
  return (
    <ShareFrame title={title} sub={blurb} share={share}>
      {chips && <div className="share-static sticky top-0 z-10 -mx-3 mb-3 flex gap-1.5 overflow-x-auto bg-background/95 px-3 py-1.5 backdrop-blur">{chips}</div>}
      {children}
    </ShareFrame>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`h-8 shrink-0 rounded-full border px-3 text-[11px] font-semibold ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>{children}</button>
  );
}

export function PosChips({ value, onChange, options = ["RB", "WR", "TE", "QB"] }: { value: string; onChange: (v: string) => void; options?: string[] }) {
  return <>{options.map((o) => <Chip key={o} active={value === o} onClick={() => onChange(o)}>{o}</Chip>)}</>;
}

/** Big number with a short label. */
export function BigStat({ label, value, tone }: { label: string; value: ReactNode; tone?: "good" | "bad" | "accent" | undefined }) {
  const c = tone === "good" ? "text-success" : tone === "bad" ? "text-destructive" : tone === "accent" ? "text-primary" : "";
  return (
    <div className="min-w-0 rounded-xl bg-surface-2 px-2.5 py-2">
      <span className={`block font-display text-xl leading-none tabular-nums [html[data-design=premium]_&]:text-[28px] ${c}`}>{typeof value === "number" ? <CountUp value={value} decimals={Number.isInteger(value) ? 0 : 1} /> : typeof value === "string" && /^[+-]?\d+(\.\d+)?$/.test(value) ? <CountUp value={Number(value)} decimals={value.includes(".") ? 1 : 0} format={(n) => (value.startsWith("+") && n >= 0 ? "+" : "") + n.toFixed(value.includes(".") ? 1 : 0)} /> : value}</span>
      <span className="mt-1 block truncate text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{children}</div>;
}

/** Ranked row number. */
export function RankNum({ n }: { n: number }) {
  return <span className="w-6 shrink-0 text-center font-display text-sm tabular-nums text-muted-foreground">{n}</span>;
}

/** Optional personal mode: advice stays general unless the user turns this on. */
export function TeamToggle({ what = "your roster" }: { what?: string }) {
  const { league, useMyTeam, setUseMyTeam } = useLab();
  if (!league) {
    return (
      <Link to="/lab/leagues" className="share-hide mb-3 block rounded-xl border border-lab/50 bg-lab/10 px-3 py-2.5 text-[12px]">
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold text-foreground">Showing general advice</span>
          <span className="shrink-0 rounded-full bg-lab px-2.5 py-1 text-[11px] font-bold text-background">Add a league</span>
        </span>
        <span className="mt-1 block text-muted-foreground">Connect your league to tailor this to {what}: your real starters, your waiver wire and how a trade fits your team.</span>
      </Link>
    );
  }
  const team = league.teams.find((t) => t.id === league.myTeamId);
  return (
    <button type="button" role="switch" aria-checked={useMyTeam} onClick={() => setUseMyTeam(!useMyTeam)}
      className={`share-hide mb-3 flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[12px] ${useMyTeam ? "border-lab/50 bg-lab/10" : "border-border bg-surface-1"}`}>
      <span className="min-w-0"><span className="block font-semibold">Use my team</span><span className="block truncate text-muted-foreground">{useMyTeam ? `Tailored to ${team?.name ?? "your team"} in ${league.name}` : `Off — turn on for advice built around ${what}`}</span></span>
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${useMyTeam ? "bg-lab" : "bg-surface-2"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-foreground transition-all ${useMyTeam ? "left-[18px]" : "left-0.5"}`} /></span>
    </button>
  );
}

/** Small labeled pill for context notes (fill-in, IR, schedule). */
export function Note({ tone = "warn", children }: { tone?: "warn" | "good" | "info"; children: ReactNode }) {
  const c = tone === "good" ? "border-success/40 bg-success/10 text-success" : tone === "info" ? "border-lab/40 bg-lab/10 text-lab" : "border-warning/40 bg-warning/10 text-warning";
  return <p className={`mt-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold leading-snug ${c}`}>{children}</p>;
}

/** Tiny bar chart of weekly points; booms green, busts red. */
export function WeekBars({ weeks, line }: { weeks: { w: number; pts: number; kind?: "boom" | "bust" | "ok" }[]; line?: number }) {
  const max = Math.max(1, ...weeks.map((w) => w.pts), line ?? 0);
  return (
    <div className="relative mt-2 flex h-14 items-end gap-1">
      {line !== undefined && <span className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/40" style={{ bottom: `${(line / max) * 100}%` }} />}
      {weeks.map((w) => (
        <div key={w.w} className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
          <span className="text-[8px] tabular-nums text-muted-foreground">{Math.round(w.pts)}</span>
          <span className={`w-full rounded-t ${w.kind === "boom" ? "bg-success" : w.kind === "bust" ? "bg-destructive/70" : "bg-lab/60"}`} style={{ height: `${Math.max(4, (w.pts / max) * 40)}px` }} />
          <span className="text-[8px] text-muted-foreground">{w.w}</span>
        </div>
      ))}
    </div>
  );
}

/** Pickup-specific grade; the disclosure is separate from the player button. */
export function PickupChip({ grade, label = "Pickup" }: { grade: { letter: string; score: number; reasons: string[] }; label?: string }) {
  return <Popover><PopoverTrigger asChild><button type="button" aria-label={`${label} ${grade.letter}: show reasons`} className="shrink-0 rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-bold text-foreground">{label} {grade.letter}</button></PopoverTrigger><PopoverContent className="w-72 text-xs"><p className="mb-2 font-semibold">{label} {grade.letter}</p><ul className="list-disc space-y-1 pl-4 text-muted-foreground">{grade.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></PopoverContent></Popover>;
}
