import { xLength } from "@/lib/x-post";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, CalendarDays, Check, CheckCheck, Download, PlayCircle, ChevronLeft, ChevronRight, Clock, Copy, ExternalLink, LayoutGrid, Pencil, RefreshCw, Send, SkipForward, Undo2, UserRound, X as Close } from "lucide-react";
import { toast } from "sonner";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { saveImageToPhotos } from "@/lib/median-native";
import { approveCalendarItem, assignCalendarRange, checkXConnection, getCalendarTeam, getContentCalendar, markCalendarPosted, markCalendarScheduled, postCalendarNow, refreshCalendarItem, retryFailedXPosts, submitCalendarItem, updateCalendarItem } from "@/lib/content-calendar.functions";
import { askConfirm } from "@/components/confirm-host";
import { addDays, captionFromFacts, easternDay, isTradeKind, PLAN_PRINCIPLES, PLATFORMS, POSTING_RESEARCH, slotTitle, TRADE_KINDS, type Platform, type SlotKind } from "@/lib/content-plan";
import { isAppKind, isFanKind, SPORT_LABEL } from "@/lib/app-post-kinds";
import { GRAPHIC_LOOKS, templateInfo, type GraphicTemplate } from "./graphic-model";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";
import type { CalendarApi } from "./calendar-api";
import { packFolder, packSchedule, niceClock, sessionWindows, workingSession, type SessionWindow } from "@/lib/posting-sessions";
import { makeZip } from "@/lib/zip";

const GraphicBuilder = lazy(() => import("./graphic-builder"));
const TradePostBuilder = lazy(() => import("./trade-post"));
const AppPostBuilder = lazy(() => import("./app-post"));

type Row = Awaited<ReturnType<typeof getContentCalendar>>["rows"][number];

const STATUS: Record<string, { label: string; tone: string; dot: string }> = {
  planned: { label: "Planned", tone: "text-muted-foreground border-border", dot: "bg-muted-foreground" },
  ready: { label: "Ready to check", tone: "text-lab border-lab/50", dot: "bg-lab" },
  submitted: { label: "Waiting approval", tone: "text-warning border-warning/50", dot: "bg-warning" },
  approved: { label: "Approved", tone: "text-success border-success/50", dot: "bg-success" },
  scheduled: { label: "Scheduled", tone: "text-success border-success/50", dot: "bg-success" },
  posted: { label: "Posted", tone: "text-dynasty border-dynasty/60", dot: "bg-dynasty" },
  skipped: { label: "Skipped", tone: "text-muted-foreground border-border line-through", dot: "bg-border" },
  failed: { label: "Failed", tone: "text-destructive border-destructive/50", dot: "bg-destructive" },
};
const APP_NAME: Record<string, string> = { x: "X", tiktok: "TikTok", instagram: "Instagram" };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const dayDate = (d: string) => new Date(`${d}T12:00:00Z`);
const weekStart = (d: string) => addDays(d, -dayDate(d).getUTCDay());
const label12 = (t: string) => { const [h, m] = t.split(":").map(Number) as [number, number]; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };
const niceDay = (d: string) => { const x = dayDate(d); return `${WEEKDAYS[x.getUTCDay()]} ${MONTHS[x.getUTCMonth()]} ${x.getUTCDate()}`; };
const kindTitle = (k: string, sport = "nfl") => slotTitle(k, sport) || (isTradeKind(k) ? TRADE_KINDS[k].title : templateInfo(k as GraphicTemplate).title);

/** One line describing what's on a post: players, games or feature points. */
function contents(config: unknown, names: Map<string, string>) {
  if (!config || typeof config !== "object") return [];
  const c = config as { kind?: string; rows?: { title: string }[]; games?: { away: string; home: string }[]; bullets?: string[] };
  if (c.kind === "app_post" && (c as { hero?: { name: string; chips: string[] } | null }).hero) { const h = (c as { hero: { name: string; chips: string[] } }).hero; return [h.name, ...h.chips.slice(0, 2)]; }
  if (c.kind === "app_post") return [...(c.rows ?? []).map((r) => r.title), ...(c.games ?? []).map((g) => `${g.away}–${g.home}`), ...(c.bullets ?? []).slice(0, 1)];
  return idsOf(config).map((id) => names.get(id)).filter((n): n is string => Boolean(n));
}

function SportChip({ row }: { row: { sport?: string; lane?: string; kind: string } }) {
  if (row.kind === "app_moment") return <span className="rounded-md bg-destructive/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-destructive">Big moment</span>;
  if (row.lane === "app" || isAppKind(row.kind)) return <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold uppercase text-foreground ring-1 ring-border">App</span>;
  if (row.sport && row.sport !== "nfl") return <span className="rounded-md bg-lab/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-lab">{SPORT_LABEL[row.sport] ?? row.sport}</span>;
  return null;
}
const lookLabel = (k: string) => GRAPHIC_LOOKS.find((l) => l.key === k)?.label ?? k;

function idsOf(config: unknown): string[] {
  if (!config || typeof config !== "object") return [];
  const c = config as { ids?: unknown; a?: unknown; b?: unknown };
  return [c.ids, c.a, c.b].flatMap((v) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []));
}

export function AppBadge({ platform, className = "" }: { platform: string; className?: string }) {
  return <span className={`inline-flex h-6 shrink-0 items-center rounded-md px-2 text-[11px] font-black tracking-wide ${platform === "x" ? "bg-foreground text-background" : platform === "tiktok" ? "bg-surface-2 text-foreground ring-1 ring-lab/60" : "bg-surface-2 text-dynasty ring-1 ring-dynasty/60"} ${className}`}>{platform === "x" ? "𝕏" : APP_NAME[platform]}</span>;
}

function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS["planned"]!;
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${s.tone}`}><i className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />{s.label}</span>;
}

/** Posts waiting on the admin, soonest first: picks are filled in and nothing has approved, skipped or posted them yet. */
function needsApproval(rows: Row[], now = Date.now()) {
  return rows.filter((r) => ["ready", "submitted"].includes(r.status) && r.error !== "Sending to X…" && Date.parse(r.post_at) >= now - 60 * 60_000).sort((a, b) => a.post_at.localeCompare(b.post_at));
}

export default function ContentCalendar({ openPost, startReview, startSession }: { openPost?: string | undefined; startReview?: boolean | undefined; startSession?: boolean | undefined } = {}) {
  const today = easternDay();
  const [view, setView] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [app, setApp] = useState<Platform | "all">("all");
  const [mine, setMine] = useState(false);
  const [lane, setLane] = useState<"all" | "fantasy" | "app">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [research, setResearch] = useState(false);
  const range = useMemo(() => {
    if (view === "week") { const s = weekStart(anchor); return { from: s, to: addDays(s, 6) }; }
    const x = dayDate(anchor), first = `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-01`;
    const s = weekStart(first);
    return { from: s, to: addDays(s, 41) };
  }, [view, anchor]);
  const load = useServerFn(getContentCalendar);
  const q = useQuery({ queryKey: ["creator", "calendar", range.from, range.to], queryFn: () => load({ data: range }), staleTime: 20_000, refetchInterval: 60_000 });
  // The approval queue always covers today through two days out, whatever week is on screen.
  const queueRange = useMemo(() => ({ from: today, to: addDays(today, 2) }), [today]);
  const qq = useQuery({ queryKey: ["creator", "calendar", "queue", queueRange.from, queueRange.to], queryFn: () => load({ data: queueRange }), staleTime: 20_000, refetchInterval: 60_000 });
  // The next seven days, for "Approve the week" (kept apart from the queue so Review still shows three days).
  const weekRange = useMemo(() => ({ from: today, to: addDays(today, 6) }), [today]);
  const wq = useQuery({ queryKey: ["creator", "calendar", "week-ahead", weekRange.from, weekRange.to], queryFn: () => load({ data: weekRange }), staleTime: 20_000, refetchInterval: 60_000 });
  const queue = qq.data?.admin ? needsApproval(qq.data.rows) : [];
  // Review mode walks the queue in the editor: approve or skip, and the next post opens by itself.
  const [review, setReview] = useState<{ ids: string[]; at: number; auto?: boolean; pack?: boolean } | null>(null);
  // Posting session: TikToks rendered during the run, zipped at the end, then the checklist sheet.
  const packed = useRef<PackedPost[]>([]);
  const [packSheet, setPackSheet] = useState<PackedPost[] | null>(null);
  const sessionCardRef = useRef<HTMLElement | null>(null);
  // Approve all: what happened to each post, for the summary at the end.
  const autoLog = useRef<{ ok: number; failed: { title: string; reason: string }[] }>({ ok: 0, failed: [] });
  function onAutoResult(title: string, reason: string | null) {
    if (reason) autoLog.current.failed.push({ title, reason });
    else autoLog.current.ok++;
  }
  function finishAuto(pack = false) {
    const { ok, failed } = autoLog.current;
    autoLog.current = { ok: 0, failed: [] };
    if (pack) {
      const posts = [...packed.current].sort((a, b) => a.postAt.localeCompare(b.postAt));
      packed.current = [];
      if (posts.length) { void downloadPack(posts); setPackSheet(posts); }
      if (failed.length) toast.error(`${failed.length} post${failed.length === 1 ? "" : "s"} need a look`, { description: failed.slice(0, 3).map((f) => `${f.title}: ${f.reason}`).join("\n"), duration: 12_000 });
      else if (!posts.length) toast.success(`Approved ${ok}`);
      return;
    }
    if (failed.length) toast.error(`Approved ${ok} · ${failed.length} need a look`, { description: failed.slice(0, 3).map((f) => `${f.title}: ${f.reason}`).join("\n"), duration: 12_000 });
    else toast.success(`Approved all ${ok} X post${ok === 1 ? "" : "s"}`);
  }
  // Approve all = every X post planned for today (Eastern) that hasn't gone out yet. X posts publish
  // themselves at their times; TikTok is posted by hand, so it stays in Review.
  const refreshPost = useServerFn(refreshCalendarItem);
  const todayX = (rows: Row[]) => rows.filter((r) => r.platform === "x" && r.day === today && ["planned", "ready", "submitted"].includes(r.status) && Date.parse(r.post_at) >= Date.now() - 60 * 60_000).sort((a, b) => a.post_at.localeCompare(b.post_at));
  const queueX = qq.data?.admin ? todayX(qq.data.rows) : [];
  async function approveAll() {
    const n = queueX.length;
    if (!n) return;
    const ok = await askConfirm({
      title: `Approve all ${n} of today's X post${n === 1 ? "" : "s"}?`,
      description: "Each one is filled in if needed, its graphic is made and it's approved as it stands. Each posts on X at its own time today (right away if its time has passed). Keep this screen open until it finishes.",
      confirmLabel: "Approve today's X",
    });
    if (!ok) return;
    autoLog.current = { ok: 0, failed: [] };
    // Posts not filled in yet get their players/data now, so nothing planned for today is left behind.
    const unfilled = queueX.filter((r) => r.status === "planned");
    if (unfilled.length) {
      const t = toast.loading(`Filling in ${unfilled.length} post${unfilled.length === 1 ? "" : "s"}…`);
      for (const r of unfilled) await refreshPost({ data: { id: r.id } }).catch(() => null);
      toast.dismiss(t);
    }
    const fresh = unfilled.length ? (await qq.refetch()).data?.rows ?? qq.data?.rows ?? [] : qq.data?.rows ?? [];
    const ready = todayX(fresh);
    for (const r of ready.filter((x) => x.status === "planned")) autoLog.current.failed.push({ title: r.title, reason: r.error ?? "Couldn't fill it in. Open it and pick what goes on it." });
    const ids = ready.filter((x) => x.status !== "planned").map((x) => x.id);
    if (!ids.length) { finishAuto(); return; }
    setReview({ ids, at: 0, auto: true });
  }
  // Approve the week (Dec 10, 2026, Cory: "I hit the button once and it handles it for that week,
  // I always forget"): every X post for today and the next six days is filled in, its graphic is
  // made on this phone, and it is approved to post at its own time. Posts about a single day's
  // games or pulls (last night, tonight, live, top pulls, the sport result posts) can't be made
  // days early, so only today's are included; the rest still need that day's tap or are skipped.
  const dayOf = (kind: string) => isFanKind(kind) || (isAppKind(kind) && kind !== "app_feature" && kind !== "app_games");
  const weekX = (rows: Row[]) => rows.filter((r) => r.platform === "x" && r.day >= today && r.day <= addDays(today, 6) && ["planned", "ready", "submitted"].includes(r.status) && Date.parse(r.post_at) >= Date.now() - 60 * 60_000 && (r.day === today || !dayOf(r.kind))).sort((a, b) => a.post_at.localeCompare(b.post_at));
  const queueWeek = wq.data?.admin ? weekX(wq.data.rows) : [];
  const laterDayOf = wq.data?.admin ? wq.data.rows.filter((r) => r.platform === "x" && r.day > today && r.day <= addDays(today, 6) && ["planned", "ready", "submitted"].includes(r.status) && dayOf(r.kind)).length : 0;
  async function approveWeek() {
    const n = queueWeek.length;
    if (!n) return;
    const ok = await askConfirm({
      title: `Approve ${n} X post${n === 1 ? "" : "s"} for the next 7 days?`,
      description: `Each one is filled in with today's numbers, its graphic is made and it's approved as it stands. Each posts on X by itself at its own day and time.${laterDayOf ? ` ${laterDayOf} post${laterDayOf === 1 ? "" : "s"} about a single day's games can't be made early and ${laterDayOf === 1 ? "is" : "are"} left out.` : ""} This takes a few minutes: keep this screen open until it finishes.`,
      confirmLabel: "Approve the week",
    });
    if (!ok) return;
    autoLog.current = { ok: 0, failed: [] };
    const unfilled = queueWeek.filter((r) => r.status === "planned");
    if (unfilled.length) {
      const t = toast.loading(`Filling in ${unfilled.length} post${unfilled.length === 1 ? "" : "s"}…`);
      for (const r of unfilled) await refreshPost({ data: { id: r.id } }).catch(() => null);
      toast.dismiss(t);
    }
    const fresh = unfilled.length ? (await wq.refetch()).data?.rows ?? wq.data?.rows ?? [] : wq.data?.rows ?? [];
    const ready = weekX(fresh);
    for (const r of ready.filter((x) => x.status === "planned")) autoLog.current.failed.push({ title: `${r.day.slice(5)} ${r.title}`, reason: r.error ?? "Couldn't fill it in. Open it and pick what goes on it." });
    const ids = ready.filter((x) => x.status !== "planned").map((x) => x.id);
    if (!ids.length) { finishAuto(); return; }
    setReview({ ids, at: 0, auto: true });
  }
  const sessionInfo = useMemo(() => qq.data ? sessionTodo(qq.data.rows, qq.data.me ?? null) : null, [qq.data]);
  async function runSession(extra: boolean) {
    if (!sessionInfo) return;
    const rows = extra ? [...sessionInfo.todo, ...sessionInfo.nextTodo] : sessionInfo.todo;
    if (!rows.length) { toast.success("Nothing left to do this session"); return; }
    const t = rows.filter((r) => r.platform !== "x").length, x = rows.length - t;
    const ok = await askConfirm({
      title: "Start the posting session?",
      description: `${[t ? `${t} TikTok${t === 1 ? "" : "s"} are approved and saved into one zip` : "", x ? `${x} X post${x === 1 ? "" : "s"} are approved to post themselves` : ""].filter(Boolean).join(", ")}. Keep this screen open until it finishes, then schedule the TikToks in TikTok Studio from the checklist.`,
      confirmLabel: "Start",
    });
    if (!ok) return;
    autoLog.current = { ok: 0, failed: [] };
    packed.current = [];
    setReview({ ids: rows.map((r) => r.id), at: 0, auto: true, pack: true });
  }
  const linked = useRef(false);
  useEffect(() => {
    if (linked.current || !qq.data) return;
    if (startSession && qq.data.admin) { linked.current = true; setTimeout(() => sessionCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 200); return; }
    if (startReview && qq.data.admin) { linked.current = true; const ids = needsApproval(qq.data.rows).map((r) => r.id); if (ids.length) setReview({ ids, at: 0 }); else toast.success("Nothing waiting on you right now"); return; }
    if (openPost) {
      linked.current = true;
      const r = [...qq.data.rows, ...(q.data?.rows ?? [])].find((x) => x.id === openPost);
      if (r) { setAnchor(r.day); setSelected(r.day); }
      // A post waiting on the admin opens straight in the editor, with the rest of the queue behind it.
      if (qq.data.admin && r && ["ready", "submitted"].includes(r.status)) { setReview({ ids: [r.id, ...needsApproval(qq.data.rows).map((x) => x.id).filter((id) => id !== r.id)], at: 0 }); return; }
      setOpen(openPost);
    }
  }, [qq.data, q.data, openPost, startReview, startSession]);
  const reviewRow = review ? [...(qq.data?.rows ?? []), ...(wq.data?.rows ?? []), ...(q.data?.rows ?? [])].find((r) => r.id === review.ids[review.at]) ?? null : null;
  function nextInReview() {
    if (!review) return;
    const at = review.at + 1;
    if (at >= review.ids.length) { setReview(null); if (review.auto) finishAuto(Boolean(review.pack)); else toast.success("All caught up"); return; }
    setReview({ ...review, at });
  }
  const lab = useServerFn(getGuestLab);
  const pool = useQuery({ queryKey: ["guest-lab", "ppr"], queryFn: () => lab({ data: { preset: "ppr" } }), staleTime: 300_000 });
  const names = useMemo(() => new Map((pool.data?.pool.players ?? []).map((p) => [p.id, p.name])), [pool.data]);
  const rows = (q.data?.rows ?? []).filter((r) => (app === "all" || r.platform === app) && (!mine || r.assignee === q.data?.me) && (lane === "all" || (lane === "app" ? r.lane === "app" : r.lane !== "app")));
  const byDay = useMemo(() => { const m = new Map<string, Row[]>(); for (const r of rows) (m.get(r.day) ?? m.set(r.day, []).get(r.day)!).push(r); return m; }, [rows]);
  const days = view === "week" ? Array.from({ length: 7 }, (_, i) => addDays(range.from, i)) : Array.from({ length: 42 }, (_, i) => addDays(range.from, i));
  const active = (q.data?.rows ?? []).find((r) => r.id === open) ?? (qq.data?.rows ?? []).find((r) => r.id === open) ?? null;
  const next = (q.data?.rows ?? []).filter((r) => Date.parse(r.post_at) >= Date.now() && !["posted", "skipped"].includes(r.status)).sort((a, b) => a.post_at.localeCompare(b.post_at))[0];
  const weekRows = (q.data?.rows ?? []).filter((r) => r.day >= weekStart(selected) && r.day <= addDays(weekStart(selected), 6));
  const counts = Object.fromEntries(Object.keys(STATUS).map((k) => [k, weekRows.filter((r) => r.status === k).length]));
  function shift(n: number) {
    if (view === "week") { setAnchor(addDays(anchor, 7 * n)); setSelected(addDays(selected, 7 * n)); return; }
    const x = dayDate(anchor); x.setUTCMonth(x.getUTCMonth() + n, 1); setAnchor(x.toISOString().slice(0, 10));
  }
  const heading = view === "week" ? `${niceDay(range.from)} – ${niceDay(range.to)}` : `${MONTHS[dayDate(anchor).getUTCMonth()]} ${dayDate(anchor).getUTCFullYear()}`;

  return <div className="space-y-5">
    {/* Dec 16, 2026: the Post Agent replaced this calendar; its timers now run the agent, so nothing here posts. */}
    <a href="/admin/posts" className="block rounded-lg border border-primary/50 bg-surface-2 p-3 text-sm">
      <b>Replaced by the Post Agent.</b> Nothing on this calendar posts anymore. X and TikTok posts are now written, rendered and posted automatically. <span className="font-semibold text-primary underline">Open the Post Agent</span>
    </a>
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-dynasty">Publishing desk</p><h2 className="mt-1 text-3xl sm:text-4xl">Content calendar</h2><p className="mt-1 text-sm text-muted-foreground">Every post, on every app, at the best time. Tap a post to build, approve or post it.</p></div>
      <Button variant="outline" onClick={() => setResearch(true)}><BookOpen className="h-4 w-4" />Why these times</Button>
    </header>

    {qq.data?.admin && sessionInfo && <SessionCard info={sessionInfo} cardRef={sessionCardRef} busy={Boolean(review)} onStart={(extra) => void runSession(extra)} />}

    {(queue.length > 0 || queueX.length > 0) && <div className="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-warning/50 bg-surface p-3 sm:p-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-warning/15 font-display text-2xl text-warning">{Math.max(queue.length, queueX.length)}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{queueX.length > 0 ? `${queueX.length} X post${queueX.length === 1 ? "" : "s"} today waiting for approval` : queue.length === 1 ? "1 post needs your approval" : `${queue.length} posts need your approval`}</span><span className="mt-0.5 block text-xs text-muted-foreground">{queueX.length > 0 ? `One tap approves all of today's X posts; each goes out at its own time.${queue.some((r) => r.platform !== "x") ? " TikTok posts stay in Review." : ""}` : `Next: ${queue[0]!.title} · ${niceDay(queue[0]!.day)} ${label12(queue[0]!.post_time)} ET.`}</span></span>
      <span className="flex w-full shrink-0 gap-2 sm:w-auto">
        {queue.length > 0 && <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setReview({ ids: queue.map((r) => r.id), at: 0 })}><Check className="h-4 w-4" />Review</Button>}
        {queueX.length > 0 && <Button className="flex-1 sm:flex-none" onClick={() => void approveAll()}><CheckCheck className="h-4 w-4" />Approve today's X ({queueX.length})</Button>}
        {queueWeek.length > queueX.length && <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => void approveWeek()}><CheckCheck className="h-4 w-4" />Approve the week ({queueWeek.length})</Button>}
      </span>
    </div>}

    {next && <button type="button" onClick={() => setOpen(next.id)} className="cal-next flex w-full items-center gap-3 rounded-2xl border border-dynasty/40 p-3 text-left sm:p-4">
      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2"><Clock className="h-4 w-4 text-dynasty" /><span className="mt-0.5 text-[10px] font-bold text-dynasty">NEXT</span></span>
      <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><AppBadge platform={next.platform} /><span className="truncate font-semibold">{next.title}</span></span><span className="mt-1 block text-xs text-muted-foreground">{niceDay(next.day)} · {label12(next.post_time)} ET · {countdown(next.post_at)}</span></span>
      <StatusPill status={next.status} />
    </button>}

    {q.data?.admin && <XStatus data={q.data} rows={[...(qq.data?.rows ?? []), ...(q.data?.rows ?? [])]} />}

    <div className="cal-toolbar sticky top-[60px] z-20 -mx-1 flex flex-wrap items-center gap-2 rounded-2xl border border-border p-2">
      <div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label="Previous" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button><Button size="sm" variant="ghost" onClick={() => { setAnchor(today); setSelected(today); }}>Today</Button><Button size="icon" variant="ghost" aria-label="Next" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button></div>
      <p className="min-w-0 flex-1 truncate font-display text-lg">{heading}</p>
      <div className="flex rounded-lg bg-surface p-0.5" role="group" aria-label="Calendar view">{(["week", "month"] as const).map((v) => <Button key={v} size="sm" variant={view === v ? "secondary" : "ghost"} aria-pressed={view === v} onClick={() => setView(v)}>{v === "week" ? <CalendarDays className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}{v === "week" ? "Week" : "Month"}</Button>)}</div>
      <div className="flex rounded-lg bg-surface p-0.5" role="group" aria-label="App">{(["all", ...PLATFORMS.filter((p) => p.enabled).map((p) => p.key)] as const).map((p) => <Button key={p} size="sm" variant={app === p ? "secondary" : "ghost"} aria-pressed={app === p} onClick={() => setApp(p)}>{p === "all" ? "All" : APP_NAME[p]}</Button>)}</div>
      <div className="flex rounded-lg bg-surface p-0.5" role="group" aria-label="Post type">{(["all", "fantasy", "app"] as const).map((l) => <Button key={l} size="sm" variant={lane === l ? "secondary" : "ghost"} aria-pressed={lane === l} onClick={() => setLane(l)}>{l === "all" ? "Everything" : l === "fantasy" ? "Fantasy" : "App"}</Button>)}</div>
      <Button size="sm" variant={mine ? "secondary" : "outline"} aria-pressed={mine} onClick={() => setMine(!mine)}><UserRound className="h-4 w-4" />My jobs</Button>
    </div>

    {q.isPending && <LoadingLine className="py-8 text-muted-foreground">Loading the calendar…</LoadingLine>}
    {q.isError && <div role="alert" className="rounded-2xl border border-destructive/40 bg-surface p-4 text-sm"><p className="font-semibold text-destructive">The calendar didn't load.</p><p className="mt-1 text-muted-foreground">{q.error instanceof Error ? q.error.message : "Something went wrong."}</p><Button className="mt-3" variant="outline" size="sm" onClick={() => void q.refetch()}>Try again</Button></div>}

    {q.data && view === "week" && <>
      <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Days">{days.map((d) => {
        const list = byDay.get(d) ?? [], done = list.filter((r) => r.status === "posted").length, isToday = d === today;
        return <button key={d} role="tab" aria-selected={selected === d} type="button" onClick={() => setSelected(d)} className={`cal-day rounded-xl border px-1 py-2 text-center transition ${selected === d ? "border-dynasty bg-surface-2" : "border-border bg-surface"}`}>
          <span className={`block text-[10px] font-bold uppercase ${isToday ? "text-dynasty" : "text-muted-foreground"}`}>{WEEKDAYS[dayDate(d).getUTCDay()]}</span>
          <span className="block font-display text-2xl leading-tight">{dayDate(d).getUTCDate()}</span>
          <span className="mt-1 flex justify-center gap-0.5">{list.slice(0, 8).map((r) => <i key={r.id} className={`h-1.5 w-1.5 rounded-full ${STATUS[r.status]?.dot ?? "bg-border"}`} />)}</span>
          <span className="mt-1 block text-[10px] text-muted-foreground">{list.length ? `${done}/${list.length}` : "—"}</span>
        </button>;
      })}</div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label={`Posts for ${niceDay(selected)}`}>
          <h3 className="mb-2 flex items-center justify-between text-sm font-bold"><span>{niceDay(selected)}{selected === today ? " · Today" : ""}</span><span className="text-xs font-normal text-muted-foreground">{(byDay.get(selected) ?? []).length} posts · times are Eastern</span></h3>
          <ol className="cal-timeline space-y-2">{(byDay.get(selected) ?? []).map((r) => <li key={r.id}><PostCard row={r} names={names} people={q.data.names} onOpen={() => setOpen(r.id)} /></li>)}</ol>
          {!(byDay.get(selected) ?? []).length && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{mine ? "No jobs for you this day." : "Nothing planned this day."}</p>}
        </section>
        <aside className="space-y-3">
          <section className="rounded-2xl border border-border bg-surface p-4"><p className="text-[10px] font-bold uppercase text-dynasty">This week</p><div className="mt-2 grid grid-cols-2 gap-2">{(["ready", "submitted", "approved", "posted", "failed", "skipped"] as const).map((k) => <div key={k} className="rounded-xl bg-surface-2 p-2"><p className="font-display text-2xl">{counts[k] ?? 0}</p><StatusPill status={k} /></div>)}</div></section>
          {q.data.admin && <BulkAssign from={weekStart(selected)} to={addDays(weekStart(selected), 6)} />}
        </aside>
      </div>
    </>}

    {q.data && view === "month" && <div className="cal-month overflow-hidden rounded-2xl border border-border">
      <div className="grid grid-cols-7 border-b border-border bg-surface">{WEEKDAYS.map((w) => <p key={w} className="py-2 text-center text-[10px] font-bold uppercase text-muted-foreground">{w}</p>)}</div>
      <div className="grid grid-cols-7">{days.map((d) => {
        const list = byDay.get(d) ?? [], inMonth = dayDate(d).getUTCMonth() === dayDate(anchor).getUTCMonth();
        const per = (p: string) => list.filter((r) => r.platform === p);
        return <button key={d} type="button" onClick={() => { setView("week"); setAnchor(d); setSelected(d); }} className={`min-h-[86px] border-b border-r border-border p-1.5 text-left align-top transition hover:bg-surface-2 sm:min-h-[104px] ${inMonth ? "" : "opacity-40"} ${d === today ? "bg-surface-2" : ""}`}>
          <span className={`text-xs font-bold ${d === today ? "text-dynasty" : ""}`}>{dayDate(d).getUTCDate()}</span>
          <span className="mt-1 block space-y-1">{PLATFORMS.filter((p) => p.enabled).map((p) => per(p.key).length ? <span key={p.key} className="flex items-center gap-1"><AppBadge platform={p.key} className="h-4 px-1 text-[9px]" /><span className="flex flex-wrap gap-0.5">{per(p.key).map((r) => <i key={r.id} className={`h-1.5 w-1.5 rounded-full ${STATUS[r.status]?.dot ?? "bg-border"}`} />)}</span></span> : null)}</span>
        </button>;
      })}</div>
    </div>}

    <div className="flex flex-wrap gap-2 text-[10px]">{Object.keys(STATUS).map((k) => <StatusPill key={k} status={k} />)}</div>

    <PostSheet row={review ? null : active} names={names} data={q.data ?? qq.data} onClose={() => setOpen(null)} />
    {review && reviewRow && (q.data ?? qq.data) && <ReviewEditor key={reviewRow.id} row={reviewRow} me={(q.data ?? qq.data)?.me ?? null} xConnected={Boolean((q.data ?? qq.data)?.xConnected)} position={{ at: review.at + 1, total: review.ids.length }} auto={Boolean(review.auto)} pack={Boolean(review.pack)} onPacked={(p) => packed.current.push(p)} onAutoResult={onAutoResult} onNext={nextInReview} onClose={() => { if (review.auto) finishAuto(Boolean(review.pack)); setReview(null); }} />}
    {packSheet && <PackSheet posts={packSheet} onClose={() => setPackSheet(null)} onDownload={() => void downloadPack(packSheet)} />}
    <ResearchSheet open={research} onClose={() => setResearch(false)} />
  </div>;
}

function countdown(iso: string) {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  return h < 24 ? `in ${h} h ${mins % 60} min` : `in ${Math.round(h / 24)} days`;
}

function PostCard({ row, names, people, onOpen }: { row: Row; names: Map<string, string>; people: Record<string, string>; onOpen: () => void }) {
  const who = row.assignee ? people[row.assignee] ?? "Creator" : null;
  const players = contents(row.config, names);
  return <button type="button" onClick={onOpen} className={`cal-card group flex w-full gap-3 rounded-2xl border p-3 text-left transition hover:border-dynasty/60 ${row.status === "skipped" ? "opacity-50" : ""} ${row.status === "posted" ? "border-dynasty/30" : "border-border"}`}>
    <span className="w-16 shrink-0 pt-0.5"><span className="block font-display text-lg leading-none">{label12(row.post_time).replace(/ (AM|PM)/, "")}</span><span className="text-[10px] font-bold text-muted-foreground">{row.post_time >= "12:00" ? "PM" : "AM"} ET</span></span>
    <span className="min-w-0 flex-1">
      <span className="flex flex-wrap items-center gap-1.5"><AppBadge platform={row.platform} /><span className="font-semibold">{row.title || kindTitle(row.kind, row.sport)}</span>{isTradeKind(row.kind) && <span className="rounded-md bg-dynasty/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-dynasty">Trade calc</span>}<SportChip row={row} /></span>
      <span className="mt-1 block truncate text-xs text-muted-foreground">{players.length ? players.join(" · ") : row.status === "planned" ? "Filled in automatically about a day before" : row.error ?? "Nothing picked yet"}</span>
      <span className="mt-1.5 flex flex-wrap items-center gap-1.5"><StatusPill status={row.status} /><span className="text-[10px] text-muted-foreground">{lookLabel(row.look)} look</span>{who && <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[10px]"><UserRound className="h-3 w-3" />{who}</span>}</span>
    </span>
    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:text-dynasty" />
  </button>;
}

function BulkAssign({ from, to }: { from: string; to: string }) {
  const team = useServerFn(getCalendarTeam), assign = useServerFn(assignCalendarRange), qc = useQueryClient();
  const t = useQuery({ queryKey: ["creator", "calendar-team"], queryFn: () => team(), staleTime: 300_000 });
  const [platform, setPlatform] = useState<"all" | Platform>("tiktok"), [who, setWho] = useState(""), [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await assign({ data: { from, to, platform, assignee: who || null } }); await qc.invalidateQueries({ queryKey: ["creator", "calendar"] }); toast.success(who ? "Jobs assigned" : "Jobs cleared"); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't assign"); } finally { setBusy(false); }
  }
  return <section className="rounded-2xl border border-border bg-surface p-4 space-y-2"><p className="text-[10px] font-bold uppercase text-dynasty">Assign this week</p>
    <select aria-label="App to assign" value={platform} onChange={(e) => setPlatform(e.target.value as typeof platform)} className="h-10 w-full rounded-md border border-border bg-background px-2 text-sm"><option value="all">Every post</option>{PLATFORMS.filter((p) => p.enabled).map((p) => <option key={p.key} value={p.key}>{p.label} posts</option>)}</select>
    <select aria-label="Person" value={who} onChange={(e) => setWho(e.target.value)} className="h-10 w-full rounded-md border border-border bg-background px-2 text-sm"><option value="">Nobody (clear)</option>{(t.data ?? []).map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name || m.username} · {m.studio_role}</option>)}</select>
    <Button className="w-full" disabled={busy} onClick={() => void go()}><UserRound className="h-4 w-4" />{busy ? "Assigning…" : "Assign"}</Button>
    <p className="text-[11px] text-muted-foreground">Posted and skipped posts keep their person. Each person gets one push about it.</p>
  </section>;
}

function PostSheet({ row, names, data, onClose }: { row: Row | null; names: Map<string, string>; data: Awaited<ReturnType<typeof getContentCalendar>> | undefined; onClose: () => void }) {
  const qc = useQueryClient();
  const update = useServerFn(updateCalendarItem), refresh = useServerFn(refreshCalendarItem), team = useServerFn(getCalendarTeam), markPosted = useServerFn(markCalendarPosted), postNow = useServerFn(postCalendarNow);
  const t = useQuery({ queryKey: ["creator", "calendar-team"], queryFn: () => team(), enabled: Boolean(row && data?.admin), staleTime: 300_000 });
  const [caption, setCaption] = useState(""), [notes, setNotes] = useState(""), [time, setTime] = useState(""), [url, setUrl] = useState(""), [busy, setBusy] = useState(false), [editing, setEditing] = useState(false);
  useEffect(() => { setCaption(row?.caption ?? ""); setNotes(row?.notes ?? ""); setTime(row?.post_time ?? ""); setUrl(""); setEditing(false); }, [row?.id, row?.caption, row?.notes, row?.post_time]);
  if (!row || !data) return null;
  const admin = data.admin, mine = row.assignee === data.me, canEdit = admin || mine;
  const players = contents(row.config, names);
  const limit = row.platform === "x" ? 280 : 2200;
  const done = () => qc.invalidateQueries({ queryKey: ["creator", "calendar"] });
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); await done(); toast.success(ok); } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); } finally { setBusy(false); }
  }
  const save = () => run(() => update({ data: { id: row.id, caption, notes, ...(admin && time !== row.post_time ? { postTime: time } : {}) } }), "Saved");
  return <>
    <Sheet open={Boolean(row) && !editing} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent className="creator-hub cal-sheet z-[140] w-full overflow-y-auto overscroll-contain sm:max-w-lg">
        <SheetHeader className="text-left"><SheetTitle className="flex flex-wrap items-center gap-2"><AppBadge platform={row.platform} />{row.title || kindTitle(row.kind, row.sport)}<SportChip row={row} /></SheetTitle><SheetDescription>{niceDay(row.day)} · {label12(row.post_time)} ET · {lookLabel(row.look)} look</SheetDescription></SheetHeader>
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2"><StatusPill status={row.status} />{row.post_url && <a href={row.post_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-lab underline">Open post<ExternalLink className="h-3 w-3" /></a>}</div>
          {row.error && <p className="rounded-xl border border-warning/40 bg-surface p-3 text-sm">{row.error}</p>}
          <p className="rounded-xl bg-surface p-3 text-xs text-muted-foreground"><b className="text-foreground">Why this slot: </b>{row.why}</p>
          <section><p className="text-[10px] font-bold uppercase text-muted-foreground">{row.lane === "app" ? "On the graphic" : "Players"}</p><p className="mt-1 text-sm">{players.length ? players.join(" · ") : row.status === "planned" ? "Filled in automatically about a day before it posts." : "Nothing yet — add it in the editor."}</p></section>

          <div className="grid grid-cols-2 gap-2">
            {canEdit && row.status !== "posted" && <Button className="col-span-2" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />{admin ? "Open editor & approve" : "Open editor"}</Button>}
            {canEdit && !["posted", "approved"].includes(row.status) && <Button variant="outline" disabled={busy} onClick={() => void run(() => refresh({ data: { id: row.id } }), "Fresh picks loaded")}><RefreshCw className="h-4 w-4" />New picks</Button>}
            <Button variant="outline" onClick={() => void navigator.clipboard.writeText(caption).then(() => toast.success("Caption copied"), () => toast.error("Couldn't copy"))}><Copy className="h-4 w-4" />Copy caption</Button>
            {admin && row.platform === "x" && ["approved", "failed"].includes(row.status) && <Button variant="outline" disabled={busy || !data.xConnected} onClick={() => void run(() => postNow({ data: { id: row.id } }), "Posted to X")}><Send className="h-4 w-4" />Post now</Button>}
            {admin && !["posted"].includes(row.status) && (row.status === "skipped" ? <Button variant="ghost" disabled={busy} onClick={() => void run(() => update({ data: { id: row.id, status: "ready" } }), "Back on the calendar")}><Undo2 className="h-4 w-4" />Unskip</Button> : <Button variant="ghost" disabled={busy} onClick={() => void run(() => update({ data: { id: row.id, status: "skipped" } }), "Skipped")}><SkipForward className="h-4 w-4" />Skip</Button>)}
          </div>

          {row.platform !== "x" && (admin || (mine && row.status === "approved")) && row.status !== "posted" && <section className="space-y-2 rounded-xl border border-border p-3">
            <p className="text-sm font-semibold">Posted it on {APP_NAME[row.platform]}?</p>
            <input aria-label="Link to the post (optional)" placeholder="Paste the post link (optional)" value={url} onChange={(e) => setUrl(e.target.value)} className="h-10 w-full rounded-md border border-border bg-background px-2 text-sm" />
            <Button className="w-full" disabled={busy} onClick={() => void run(() => markPosted({ data: { id: row.id, url: url.trim() || null } }), "Marked posted")}><Check className="h-4 w-4" />Mark posted</Button>
          </section>}
          {row.platform !== "x" && mine && !admin && !["approved", "posted"].includes(row.status) && <p className="text-xs text-muted-foreground">Build it in the editor and submit it. Once the admin approves, post it on {APP_NAME[row.platform]} and mark it posted here.</p>}

          <label className="block space-y-1"><span className="flex justify-between text-[10px] font-bold uppercase text-muted-foreground"><span>{row.platform === "x" ? "Post text" : "Caption"}</span><span className={capLen(caption, row.platform) > limit ? "text-destructive" : ""}>{capLen(caption, row.platform)}/{limit}</span></span><textarea aria-label="Caption" value={caption} disabled={!canEdit || row.status === "posted"} onChange={(e) => setCaption(e.target.value)} className="min-h-32 w-full rounded-md border border-border bg-background p-3 text-sm" /></label>
          <label className="block space-y-1"><span className="text-[10px] font-bold uppercase text-muted-foreground">Notes for the team</span><textarea aria-label="Notes" value={notes} maxLength={500} disabled={!canEdit} onChange={(e) => setNotes(e.target.value)} className="min-h-16 w-full rounded-md border border-border bg-background p-3 text-sm" /></label>
          {admin && <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground">Time (ET)<input type="time" aria-label="Post time" step={row.platform === "x" ? 60 : 300} value={time} onChange={(e) => setTime(e.target.value)} className="h-10 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground" /></label>
            <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground">Assigned to<select aria-label="Assign to" value={row.assignee ?? ""} onChange={(e) => void run(() => update({ data: { id: row.id, assignee: e.target.value || null } }), e.target.value ? "Assigned" : "Unassigned")} className="h-10 w-full rounded-md border border-border bg-background px-2 text-sm normal-case text-foreground"><option value="">Nobody</option>{(t.data ?? []).map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name || m.username}</option>)}</select></label>
          </div>}
          {!admin && row.assignee && <p className="text-xs text-muted-foreground">Assigned to {data.names[row.assignee] ?? "a creator"}.</p>}
          {canEdit && row.status !== "posted" && <Button variant="secondary" className="w-full" disabled={busy || capLen(caption, row.platform) > limit} onClick={() => void save()}>Save changes</Button>}
        </div>
      </SheetContent>
    </Sheet>
    {editing && <CalendarEditor row={row} admin={admin} mine={mine} me={data.me ?? null} caption={caption} onCaption={setCaption} xConnected={data.xConnected} onClose={() => setEditing(false)} onDone={() => { setEditing(false); void done(); }} />}
  </>;
}

/** The approval queue: the editor for one post at a time, with its own caption state. */
function ReviewEditor({ row, me, xConnected, position, auto, pack, onPacked, onAutoResult, onNext, onClose }: { row: Row; me: string | null; xConnected: boolean; position: { at: number; total: number }; auto: boolean; pack: boolean; onPacked: (p: PackedPost) => void; onAutoResult: (title: string, reason: string | null) => void; onNext: () => void; onClose: () => void }) {
  const qc = useQueryClient();
  const [caption, setCaption] = useState(row.caption ?? "");
  return <CalendarEditor row={row} admin mine={row.assignee === me} me={me} caption={caption} onCaption={setCaption} xConnected={xConnected} position={position} auto={auto} pack={pack} onPacked={onPacked} onAutoResult={onAutoResult} onClose={onClose} onDone={() => { void qc.invalidateQueries({ queryKey: ["creator", "calendar"] }); onNext(); }} />;
}

/** Full-screen editor: the normal builder with the calendar's approve / submit bar on top. */
function CalendarEditor({ row, admin, mine, me, caption, onCaption, xConnected, position, auto = false, pack = false, onPacked, onAutoResult, onClose, onDone }: { row: Row; admin: boolean; mine: boolean; me: string | null; caption: string; onCaption: (s: string) => void; xConnected: boolean; position?: { at: number; total: number } | undefined; auto?: boolean; pack?: boolean; onPacked?: (p: PackedPost) => void; onAutoResult?: (title: string, reason: string | null) => void; onClose: () => void; onDone: () => void }) {
  const api = useRef<CalendarApi | null>(null);
  const approve = useServerFn(approveCalendarItem), submit = useServerFn(submitCalendarItem), update = useServerFn(updateCalendarItem);
  // TikTok posts the admin posts himself: approving also saves the graphic to Photos and copies the caption.
  const handPost = row.platform !== "x" && admin && (!row.assignee || row.assignee === me);
  const [busy, setBusy] = useState(false);
  const limit = row.platform === "x" ? 280 : 2200;
  const trade = isTradeKind(row.kind), appPost = isAppKind(row.kind) || isFanKind(row.kind);
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = prev; }; }, []);
  // The caption follows the post: when the players or headline change, it's rewritten from what the post now shows.
  // A caption typed by hand is kept (the button below rewrites it on request).
  const captionRef = useRef(caption);
  captionRef.current = caption;
  const shownKey = useRef<string | null>(null);
  const autoText = useRef<string | null>(null);
  const [handTyped, setHandTyped] = useState(false);
  const [stale, setStale] = useState(false);
  const fromPost = () => {
    const f = api.current?.facts;
    return f ? captionFromFacts(row.kind as SlotKind, row.platform, row.sport ?? "nfl", f) : null;
  };
  useEffect(() => {
    const t = setInterval(() => {
      const f = api.current?.facts;
      if (!f) return;
      const key = JSON.stringify(f);
      // First look: the saved caption stays as it is.
      if (shownKey.current === null) { shownKey.current = key; return; }
      if (key === shownKey.current) return;
      shownKey.current = key;
      const next = fromPost();
      if (!next || next === captionRef.current) return;
      if (handTyped) { setStale(true); return; }
      autoText.current = next;
      onCaption(next);
      setStale(false);
      toast.message("Caption updated to match the post");
    }, 700);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handTyped, row.id]);
  const matchPost = () => {
    const next = fromPost();
    if (!next) { toast.error("The post is still loading."); return; }
    autoText.current = next;
    onCaption(next);
    setHandTyped(false);
    setStale(false);
  };
  async function image(): Promise<{ image: string; mime: "image/png" | "image/jpeg" } | null> {
    const blob = await api.current?.render();
    if (!blob) return null;
    let out = blob, mime: "image/png" | "image/jpeg" = "image/png";
    if (blob.size > 4.5 * 1024 * 1024) {
      const bmp = await createImageBitmap(blob); const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; c.getContext("2d")?.drawImage(bmp, 0, 0); bmp.close();
      const jpg = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92)); if (!jpg) return null; out = jpg; mime = "image/jpeg";
    }
    const b64 = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => { const s = String(fr.result); res(s.slice(s.indexOf(",") + 1)); }; fr.onerror = () => rej(fr.error); fr.readAsDataURL(out); });
    return { image: b64, mime };
  }
  async function skip() {
    setBusy(true);
    try { await update({ data: { id: row.id, status: "skipped" } }); toast.success("Skipped"); onDone(); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't skip"); } finally { setBusy(false); }
  }
  async function saveForTikTok() {
    const blob = await api.current?.render();
    if (!blob) return false;
    try { if (await saveImageToPhotos(blob)) return true; } catch { /* fall back below */ }
    const file = new File([blob], `bb-sports-${row.id.slice(0, 8)}.png`, { type: blob.type || "image/png" });
    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try { await navigator.share({ files: [file] }); return true; } catch { /* cancelled or unsupported */ }
    }
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); URL.revokeObjectURL(url);
    return true;
  }
  /** Posting session: render every slide, approve if needed, hand the slides to the pack. */
  async function packIt() {
    const fail = (reason: string) => { onAutoResult?.(row.title, reason); onDone(); };
    const a = api.current;
    if (!a) { fail("The editor is still loading."); return; }
    if (capLen(caption, row.platform) > limit) { fail(`Keep the caption to ${limit} characters.`); return; }
    setBusy(true);
    try {
      // The builder fits the layout to the size before each render (more compact layouts, never fewer players).
      const slides = a.renderSlides ? await a.renderSlides() : await a.render().then((b) => (b ? [b] : null));
      if (!slides?.length) { fail("The graphic didn't render. Open it and approve it by hand."); return; }
      const finalConfig = api.current?.config ?? a.config;
      await approve({ data: { id: row.id, caption, config: finalConfig, image: null, mime: "image/png" } });
      onPacked?.({ id: row.id, day: row.day, time: row.post_time, postAt: row.post_at, title: row.title, caption, slides });
      onAutoResult?.(row.title, null);
      onDone();
    } catch (e) { fail(e instanceof Error ? e.message : "Couldn't save"); } finally { setBusy(false); }
  }
  async function go(kind: "approve" | "submit", unattended = false) {
    // Approve all: a problem is logged and the run moves on to the next post.
    const fail = (reason: string) => {
      if (unattended) { onAutoResult?.(row.title, reason); onDone(); } else toast.error(reason);
    };
    if (!api.current) { fail("The editor is still loading."); return; }
    if (capLen(caption, row.platform) > limit) { fail(`Keep it to ${limit} characters.`); return; }
    // Copy first, while the tap still counts as the user's: iPhones block clipboard writes after a wait.
    const copied = kind === "approve" && handPost && !unattended ? navigator.clipboard?.writeText(caption).then(() => true, () => false) : null;
    setBusy(true);
    try {
      const config = api.current.config;
      if (kind === "submit") { await submit({ data: { id: row.id, caption, config } }); toast.success("Sent to the admin for approval"); onDone(); return; }
      const img = row.platform === "x" ? await image() : null;
      if (row.platform === "x" && !img) { fail("The graphic didn't render."); return; }
      const res = await approve({ data: { id: row.id, caption, config, image: img?.image ?? null, mime: img?.mime ?? "image/png" } });
      if (unattended) { onAutoResult?.(row.title, null); onDone(); return; }
      if (row.platform !== "x" && handPost) {
        const saved = await saveForTikTok().catch(() => false);
        const didCopy = copied ? await copied : false;
        toast.success(`Approved${saved ? " · graphic saved" : ""}${didCopy ? " · caption copied" : ""}`, { description: `Post it on ${APP_NAME[row.platform]} at ${label12(row.post_time)} ET, then tap Mark posted.` });
      } else toast.success(res.posted ? "Posted to X" : row.platform === "x" ? (xConnected ? `Approved — posts itself at ${label12(row.post_time)} ET` : "Approved — it posts once X is connected") : "Approved");
      onDone();
    } catch (e) { fail(e instanceof Error ? e.message : "Couldn't save"); } finally { setBusy(false); }
  }
  // Approve all: wait until the post has loaded its players/data and stopped
  // changing for a moment, then approve it as it stands. Gives up after 30 s.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!auto || autoStarted.current) return;
    const began = Date.now();
    let lastKey = "", stableSince = 0;
    const t = setInterval(() => {
      if (autoStarted.current) return;
      const a = api.current;
      const f = a?.facts;
      const loaded = Boolean(a && f && ((f.names?.length ?? 0) > 0 || (f.lines?.length ?? 0) > 0 || Boolean(f.line)));
      const key = loaded ? JSON.stringify([f, a?.config]) : "";
      if (key && key === lastKey) { if (!stableSince) stableSince = Date.now(); } else { lastKey = key; stableSince = 0; }
      if (loaded && stableSince && Date.now() - stableSince >= 1500) {
        autoStarted.current = true;
        clearInterval(t);
        if (pack && row.platform !== "x") void packIt(); else void go("approve", true);
      } else if (Date.now() - began > 30_000) {
        autoStarted.current = true;
        clearInterval(t);
        onAutoResult?.(row.title, "It didn't finish loading. Open it and approve it by hand.");
        onDone();
      }
    }, 300);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, row.id]);
  const initial = row.config as never;
  return <div className="creator-hub fixed inset-0 z-[150] overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label="Post editor">
    <div className="cal-editor-bar sticky top-0 z-[60] border-b border-border px-3 pb-3 pt-[max(0.75rem,var(--safe-top))] sm:px-6">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2">
        <Button size="icon" variant="ghost" aria-label="Close editor" onClick={onClose}><Close className="h-5 w-5" /></Button>
        <AppBadge platform={row.platform} /><p className="min-w-0 flex-1 truncate font-semibold">{position && <span className="mr-1.5 rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-bold text-dynasty">{position.at} of {position.total}</span>}{row.title} <span className="font-normal text-muted-foreground">· {niceDay(row.day)} {label12(row.post_time)} ET</span></p>
        {auto ? <><span className="inline-flex items-center gap-1.5 rounded-lg bg-dynasty/15 px-3 py-2 text-sm font-bold text-dynasty"><CheckCheck className="h-4 w-4 animate-pulse" />{pack ? "Posting session…" : "Approving all X…"}</span><Button variant="outline" onClick={onClose}>Stop</Button></> : null}
        {!auto && admin && position && <Button variant="ghost" disabled={busy} onClick={() => void skip()}><SkipForward className="h-4 w-4" />Skip</Button>}
        {auto ? null : admin ? <Button disabled={busy} onClick={() => void go("approve")}><Check className="h-4 w-4" />{busy ? "Saving…" : row.platform === "x" ? (position && position.at < position.total ? "Approve & next" : "Approve & schedule") : handPost ? (position && position.at < position.total ? "Approve, save & next" : "Approve & save") : position && position.at < position.total ? "Approve & next" : "Approve"}</Button> : mine ? <Button disabled={busy} onClick={() => void go("submit")}><Send className="h-4 w-4" />{busy ? "Sending…" : "Submit for approval"}</Button> : null}
      </div>
      <div className="mx-auto mt-2 max-w-[1440px]"><label className="block"><span className="flex justify-between text-[10px] font-bold uppercase text-muted-foreground"><span>{row.platform === "x" ? "Post text (goes out with the graphic)" : "TikTok caption (copy it when you post)"}</span><span className={capLen(caption, row.platform) > limit ? "text-destructive" : ""}>{capLen(caption, row.platform)}/{limit}</span></span><textarea aria-label="Post text" value={caption} onChange={(e) => { onCaption(e.target.value); setHandTyped(e.target.value !== autoText.current); }} rows={2} className="mt-1 w-full rounded-md border border-border bg-surface p-2 text-sm" /></label>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px]"><span className={stale ? "text-destructive" : "text-muted-foreground"}>{stale ? "The post changed after you edited the caption. It may not match anymore." : handTyped ? "Your own caption. It won't change by itself." : "Follows the post: change the players or headline and it rewrites itself."}</span><Button size="sm" variant="ghost" className="h-7 shrink-0 px-2 text-[11px]" onClick={matchPost}><RefreshCw className="h-3 w-3" />Match the post</Button></div></div>
    </div>
    <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6"><Suspense fallback={<LoadingLine className="py-8 text-muted-foreground">Opening the editor…</LoadingLine>}>
      {appPost ? <AppPostBuilder initial={initial ?? undefined} calendarApi={api} /> : trade ? <TradePostBuilder initial={initial ?? undefined} calendarApi={api} /> : <GraphicBuilder savedConfig={initial ?? undefined} calendarApi={api} />}
    </Suspense></div>
  </div>;
}

function ResearchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
    <SheetContent className="creator-hub cal-sheet z-[140] w-full overflow-y-auto overscroll-contain sm:max-w-xl">
      <SheetHeader className="text-left"><SheetTitle>Why these times</SheetTitle><SheetDescription>The schedule comes from 2026 posting research plus the fantasy week. Times are Eastern.</SheetDescription></SheetHeader>
      <div className="mt-4 space-y-5">
        <section><p className="text-[10px] font-bold uppercase text-dynasty">How the plan works</p><ul className="mt-2 space-y-2">{PLAN_PRINCIPLES.map((p) => <li key={p} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-dynasty" />{p}</li>)}</ul></section>
        <section><p className="text-[10px] font-bold uppercase text-dynasty">The research</p><div className="mt-2 space-y-2">{POSTING_RESEARCH.map((r) => <a key={r.title} href={r.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-border bg-surface p-3 transition hover:border-dynasty/60"><p className="flex items-center justify-between gap-2 text-sm font-semibold">{r.title}<ExternalLink className="h-3.5 w-3.5 text-muted-foreground" /></p><p className="mt-1 text-xs text-muted-foreground">{r.finding}</p><p className="mt-1 text-[10px] font-bold uppercase text-lab">{r.source}</p></a>)}</div></section>
        <section><p className="text-[10px] font-bold uppercase text-dynasty">The mix</p><div className="mt-2 grid grid-cols-1 gap-1.5 text-sm">{[["NFL fantasy", "At least 3 posts a day per app from September to mid-January, including a trade calculator post every day"], ["Other sports", "Basketball fantasy most evenings in season, hockey on Wednesdays, college football on Saturday mornings, baseball from April to September"], ["Live scores", "Last night's best finishes on X every morning; tonight's must-watch games on TikTok Saturdays"], ["Cards", "Today's rarest pulls on TikTok Sundays and Tuesdays and X on Saturday nights"], ["New features", "A What's New spotlight on TikTok Thursdays and on X Tuesdays"], ["Games", "A BB Sports Games post on X Friday mornings (the daily puzzles just reset) and TikTok Mondays and Fridays: today's real Grid, Mystery Player clues, a Higher or Lower matchup or a Can-you-go-82-0 challenge, in a sport that's in season"], ["Big moments", "Any sport, any night: a huge individual game becomes a ready post within 10 minutes. Each sport has its own rules written the way fans read a box score: raw milestones (50 points, a hat trick, three homers), all-round lines (a 5x5, a monster triple-double, a 20-20), combinations that beat any one number (four touchdowns on 110 yards, two homers and five RBI, a goal and two assists), defensive takeovers, and any BB Score of 92+. You get a push; approve and it goes out on X 25 minutes after it's found (X only, no TikTok). Six a day at most."]].map(([d, t]) => <p key={d} className="flex gap-3 rounded-lg bg-surface px-3 py-2"><b className="w-24 shrink-0 text-dynasty">{d}</b><span className="text-muted-foreground">{t}</span></p>)}</div></section>
        <section><p className="text-[10px] font-bold uppercase text-dynasty">The fantasy week</p><div className="mt-2 grid grid-cols-1 gap-1.5 text-sm">{[["Mon", "Recaps: booms, duds, panic meter; first trade debate"], ["Tue", "Waiver day: priorities, tiers, risers, trade idea"], ["Wed", "Trade day: buy low, sell high, fair-or-fleece, trade trap"], ["Thu", "Start/sit opens: tiers, smash spots, start/sit before TNF"], ["Fri", "Sit 'em, my plays, playoff targets"], ["Sat", "Weekend start/sit, trade debates"], ["Sun", "Final calls before 1 PM, top performers at night"]].map(([d, t]) => <p key={d} className="flex gap-3 rounded-lg bg-surface px-3 py-2"><b className="w-9 shrink-0 text-dynasty">{d}</b><span className="text-muted-foreground">{t}</span></p>)}</div></section>
        <p className="text-xs text-muted-foreground">Research gives a starting point, not a rule. After a month, compare your own best-performing slots in each app's analytics and move times that underperform.</p>
      </div>
    </SheetContent>
  </Sheet>;
}

type CalendarData = Awaited<ReturnType<typeof getContentCalendar>>;

const agoText = (iso: string | null) => {
  if (!iso) return "never";
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return min < 1 ? "just now" : min < 60 ? `${min} min ago` : min < 48 * 60 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} days ago`;
};

/**
 * Site admin: one always-visible line on whether X auto-posting works, with
 * the reason when it doesn't, a no-post connection check, and a retry for
 * failed posts.
 */
function XStatus({ data, rows }: { data: CalendarData; rows: Row[] }) {
  const qc = useQueryClient();
  const check = useServerFn(checkXConnection), retry = useServerFn(retryFailedXPosts);
  const [busy, setBusy] = useState<"check" | "retry" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const seen = new Set<string>();
  const xRows = rows.filter((r) => r.platform === "x" && !seen.has(r.id) && seen.add(r.id));
  const failed = xRows.filter((r) => r.status === "failed").sort((a, b) => b.post_at.localeCompare(a.post_at));
  const waiting = xRows.filter((r) => r.status === "approved" && Date.parse(r.post_at) <= Date.now() - 5 * 60_000);
  const lastPosted = xRows.filter((r) => r.status === "posted" && r.posted_at).sort((a, b) => (b.posted_at ?? "").localeCompare(a.posted_at ?? ""))[0];
  const p = data.publisher;
  const quiet = !p?.lastRun || Date.now() - Date.parse(p.lastRun) > 10 * 60_000;
  const runFailed = Boolean(p?.lastResult && p.lastResult !== "ok");
  const problem = !data.xConnected ? "X isn't connected" : failed.length ? `${failed.length} X post${failed.length === 1 ? "" : "s"} failed` : runFailed ? "The last posting run failed" : waiting.length ? `${waiting.length} approved post${waiting.length === 1 ? " is" : "s are"} late` : null;

  async function doCheck() {
    setBusy("check");
    try { const r = await check(); setResult({ ok: r.ok, message: r.message }); } catch (e) { setResult({ ok: false, message: e instanceof Error ? e.message : "Couldn't check X." }); } finally { setBusy(null); }
  }
  async function doRetry() {
    setBusy("retry");
    try {
      const r = await retry();
      await qc.invalidateQueries({ queryKey: ["creator", "calendar"] });
      const parts = [r.posted ? `${r.posted} posted` : "", r.failed ? `${r.failed} failed again` : "", r.needsApproval ? `${r.needsApproval} need approving again` : ""].filter(Boolean);
      (r.failed ? toast.error : toast.success)(parts.join(" · ") || "Nothing to retry");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't retry"); } finally { setBusy(null); }
  }

  return <section className={`rounded-2xl border bg-surface p-3 sm:p-4 ${problem ? "border-destructive/50" : "border-border"}`} aria-label="X auto-posting">
    <div className="flex flex-wrap items-center gap-2">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${problem ? "bg-destructive" : "bg-success"}`} aria-hidden />
      <p className="min-w-0 flex-1 font-semibold">X auto-posting: {problem ?? "working"}</p>
      <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void doCheck()}><RefreshCw className={`h-3.5 w-3.5 ${busy === "check" ? "animate-spin" : ""}`} />Check X</Button>
      {failed.length > 0 && <Button size="sm" disabled={busy !== null} onClick={() => void doRetry()}><Send className="h-3.5 w-3.5" />{busy === "retry" ? "Sending…" : `Retry ${failed.length}`}</Button>}
    </div>
    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
      <li>Keys: {data.xConnected ? "saved" : "missing — add X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN and X_ACCESS_SECRET in Lovable Cloud secrets"}</li>
      <li>Poster last ran {agoText(p?.lastRun ?? null)}{runFailed ? ` — failed: ${p?.lastResult}` : ""}{quiet ? " · the live-scores job also sends due posts every minute" : ""}</li>
      <li>Last post on X: {lastPosted ? `${agoText(lastPosted.posted_at)} (${lastPosted.title})` : "none in this view"}</li>
      {failed[0] && <li className="text-destructive">Latest failure — {failed[0].title}: {failed[0].error ?? "no reason saved"}</li>}
    </ul>
    {result && <p className={`mt-2 rounded-lg px-2.5 py-2 text-xs font-semibold ${result.ok ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>{result.message}</p>}
  </section>;
}

/** X counts links as 23 and emoji as 2; other platforms count plain characters. */
function capLen(text: string, platform: string) {
  return platform === "x" ? xLength(text) : text.length;
}

/* ------------------------------------------------------ posting sessions */

interface PackedPost { id: string; day: string; time: string; postAt: string; title: string; caption: string; slides: Blob[] }

/** What the current (or next) posting session holds for the admin: his TikToks to schedule and X posts to approve. */
function sessionTodo(rows: Row[], me: string | null, now = Date.now()) {
  const work = workingSession(now, easternDay(now));
  if (!work) return null;
  const next = sessionWindows(work.session.day, 3).find((s) => s.startsAt === work.session.endsAt) ?? null;
  const inWin = (r: Row, s: SessionWindow) => r.post_at >= s.startsAt && r.post_at < s.endsAt && Date.parse(r.post_at) > now + 15 * 60_000;
  const mineTikTok = (r: Row) => r.platform !== "x" && r.kind !== "app_moment" && (!r.assignee || r.assignee === me);
  const todoIn = (s: SessionWindow) => rows.filter((r) => inWin(r, s) && ((mineTikTok(r) && ["ready", "submitted", "approved"].includes(r.status)) || (r.platform === "x" && ["ready", "submitted"].includes(r.status)))).sort((a, b) => a.post_at.localeCompare(b.post_at));
  const todo = todoIn(work.session);
  const scheduled = rows.filter((r) => inWin(r, work.session) && r.status === "scheduled").length;
  const planned = rows.filter((r) => inWin(r, work.session) && mineTikTok(r) && r.status === "planned").length;
  return { session: work.session, current: work.current, todo, scheduled, planned, next, nextTodo: next ? todoIn(next) : [] };
}

function SessionCard({ info, cardRef, busy, onStart }: { info: NonNullable<ReturnType<typeof sessionTodo>>; cardRef: MutableRefObject<HTMLElement | null>; busy: boolean; onStart: (extra: boolean) => void }) {
  const t = info.todo.filter((r) => r.platform !== "x").length, x = info.todo.length - t;
  const nt = info.nextTodo.filter((r) => r.platform !== "x").length;
  const starts = new Date(info.session.startsAt).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" });
  const first = info.todo.find((r) => r.platform !== "x");
  const done = !info.todo.length;
  return <section ref={cardRef} aria-label="Posting session" className={`rounded-2xl border bg-surface p-3 sm:p-4 ${done ? "border-success/40" : "border-dynasty/50"}`}>
    <div className="flex flex-wrap items-center gap-3">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${done ? "bg-success/15 text-success" : "bg-dynasty/15 text-dynasty"}`}>{done ? <Check className="h-6 w-6" /> : <PlayCircle className="h-6 w-6" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-dynasty">{info.current ? "Posting session now" : `Next posting session · ${starts} ET`}</span>
        <span className="mt-0.5 block font-semibold">{done ? (info.scheduled ? `All set: ${info.scheduled} TikTok${info.scheduled === 1 ? "" : "s"} scheduled` : "Nothing to do this session") : [t ? `${t} TikTok${t === 1 ? "" : "s"} to schedule` : "", x ? `${x} X to approve` : ""].filter(Boolean).join(" · ")}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{info.session.label}{first ? ` · first TikTok at ${niceClock(first.post_time)}` : ""}{info.scheduled && !done ? ` · ${info.scheduled} already scheduled` : ""}{info.planned ? ` · ${info.planned} still being picked` : ""}</span>
      </span>
      <span className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto">
        {!done && <Button className="flex-1 sm:flex-none" disabled={busy} onClick={() => onStart(false)}><PlayCircle className="h-4 w-4" />Start session</Button>}
        {info.nextTodo.length > 0 && <Button variant="outline" className="flex-1 sm:flex-none" disabled={busy} onClick={() => onStart(true)}>{done ? `Get ahead: next session (${nt} TikTok${nt === 1 ? "" : "s"})` : "Include next session"}</Button>}
      </span>
    </div>
    {!done && <p className="mt-2 text-xs text-muted-foreground">One tap approves everything, saves every TikTok's slides into one zip (a folder per post, named by its time, with the caption inside), then shows a checklist for TikTok Studio. Approved X posts go out by themselves.</p>}
  </section>;
}

async function downloadPack(posts: PackedPost[]) {
  try {
    const enc = new TextEncoder();
    const entries: { name: string; data: Uint8Array }[] = [{ name: "SCHEDULE.txt", data: enc.encode(packSchedule(posts.map((p) => ({ day: p.day, time: p.time, title: p.title, caption: p.caption, slides: p.slides.length })))) }];
    for (const [i, p] of posts.entries()) {
      const folder = packFolder(i + 1, p.day, p.time, p.title);
      for (const [j, b] of p.slides.entries()) entries.push({ name: `${folder}/${String(j + 1).padStart(2, "0")}.png`, data: new Uint8Array(await b.arrayBuffer()) });
      entries.push({ name: `${folder}/caption.txt`, data: enc.encode(p.caption) });
    }
    const zip = new Blob([makeZip(entries).buffer as ArrayBuffer], { type: "application/zip" });
    const name = `bb-sports-tiktok-${posts[0]!.day}.zip`;
    const url = URL.createObjectURL(zip); const a = document.createElement("a"); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast.success(`Downloaded ${posts.length} TikTok${posts.length === 1 ? "" : "s"} in one zip`, { description: "Open the zip, then schedule each folder in TikTok Studio." });
  } catch (e) { console.error("TikTok pack failed", e); toast.error("Couldn't build the zip. Tap Download again."); }
}

/** After the run: the TikTok Studio checklist. Copy each caption, tick it off, mark them scheduled. */
function PackSheet({ posts, onClose, onDownload }: { posts: PackedPost[]; onClose: () => void; onDownload: () => void }) {
  const qc = useQueryClient();
  const mark = useServerFn(markCalendarScheduled);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  async function copy(p: PackedPost) {
    try { await navigator.clipboard.writeText(p.caption); toast.success("Caption copied"); } catch { toast.error("Couldn't copy. It's also in caption.txt in the post's folder."); }
  }
  async function markAll() {
    setBusy(true);
    try {
      const ids = done.size ? [...done] : posts.map((p) => p.id);
      const res = await mark({ data: { ids, undo: false } });
      toast.success(`${res.count} marked scheduled`, { description: "They switch to Posted at their times." });
      await qc.invalidateQueries({ queryKey: ["creator", "calendar"] });
      onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save"); } finally { setBusy(false); }
  }
  return <Sheet open onOpenChange={(v) => { if (!v) onClose(); }}>
    <SheetContent className="creator-hub cal-sheet z-[140] w-full overflow-y-auto overscroll-contain sm:max-w-lg">
      <SheetHeader className="text-left"><SheetTitle>Schedule in TikTok Studio</SheetTitle><SheetDescription>For each post: Upload, pick the images in its folder (in order), paste the caption, turn on Schedule, set the time below, Schedule. Tick it off as you go.</SheetDescription></SheetHeader>
      <ol className="mt-4 space-y-2">{posts.map((p, i) => {
        const on = done.has(p.id);
        return <li key={p.id} className={`flex items-center gap-3 rounded-xl border p-3 ${on ? "border-success/50 bg-success/5" : "border-border bg-surface"}`}>
          <button type="button" aria-pressed={on} aria-label={on ? "Scheduled" : "Mark this one scheduled"} onClick={() => setDone((d) => { const n = new Set(d); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${on ? "border-success bg-success text-success-foreground" : "border-border"}`}>{on ? <Check className="h-4 w-4" /> : <span className="text-xs font-bold text-muted-foreground">{i + 1}</span>}</button>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{niceDay(p.day)} · {niceClock(p.time)} ET</span><span className="block truncate text-xs text-muted-foreground">{p.title} · {p.slides.length} image{p.slides.length === 1 ? "" : "s"}</span></span>
          <Button size="sm" variant="outline" onClick={() => void copy(p)}><Copy className="h-3.5 w-3.5" />Caption</Button>
        </li>;
      })}</ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="flex-1" disabled={busy} onClick={() => void markAll()}><CheckCheck className="h-4 w-4" />{done.size && done.size < posts.length ? `Mark ${done.size} scheduled` : "Mark all scheduled"}</Button>
        <Button variant="outline" onClick={onDownload}><Download className="h-4 w-4" />Download again</Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Skipping one? Tick only the ones you scheduled; the rest stay approved in the calendar.</p>
    </SheetContent>
  </Sheet>;
}
