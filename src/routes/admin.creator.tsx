import { useAdminIntent } from "@/lib/admin-intent";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CreatorWorkspace, type StudioTab } from "@/components/creator/workspace";
import { BrandLogo } from "@/components/brand-logo";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Crown, Database, History, Link as LinkIcon, Radio, SkipForward, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { getCreatorAccess, getCreatorQueue, reviewCreatorQuestion } from "@/lib/creator.functions";
import { modeLabel, type CreatorMode } from "@/lib/creator";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { SCORING_PRESETS, type LabPlayer } from "@/lib/lab";
import { explainStartSit } from "@/lib/start-sit-reasoning";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { starterConfig, type GraphicConfig } from "@/components/creator/graphic-model";
import type { IntelSelection } from "@/components/creator/intel-database";
import { BroadcastPlayer, CreatorStage } from "@/components/creator/stage";
import { LoadingLine } from "@/components/loading";
const IntelDatabase = lazy(() => import("@/components/creator/intel-database"));
const ContentStudio = lazy(() => import("@/components/creator/content-studio"));
const RankingsDesk = lazy(() => import("@/components/creator/rankings-desk"));
const CenterOverview = lazy(() => import("@/components/creator/center-overview"));
const StreamConsole = lazy(() => import("@/components/stream/stream-console"));
const ContentCalendar = lazy(() => import("@/components/creator/content-calendar"));

export const Route = createFileRoute("/admin/creator")({ head: () => ({ meta: [{ title: "Creator Center — BB Sports" }, { name:"description",content:"BB Sports’ private creator workspace for personal rankings, editorial review, player research and broadcast graphics." }, { property:"og:title",content:"Creator Center — BB Sports" }, { property:"og:description",content:"Personal analyst rankings, editorial approvals and premium content tools." }, { property:"og:type",content:"website" }, { name:"twitter:card",content:"summary" }, { name:"robots",content:"noindex, nofollow" }] }), component: CreatorRoute });
function CreatorRoute() {
  const { ready, user } = useAuth();
  const access = useQuery({ queryKey: ["creator-access", user?.id], queryFn: () => getCreatorAccess(), enabled: ready && Boolean(user), staleTime: 0, refetchInterval: 60_000 });
  if (!ready || (user && access.isPending)) return <LoadingLine className="p-6 text-muted-foreground">Opening Studio…</LoadingLine>;
  if (access.isError) return <main className="p-6"><h1 className="text-3xl">Creator Studio</h1><p>Couldn’t check access.</p><Button onClick={() => void access.refetch()}>Retry</Button></main>;
  if (!access.data) return <main className="mx-auto max-w-md p-6"><h1 className="text-3xl">Creator Studio</h1><p className="mt-3 text-muted-foreground">This workspace is private to the creator team. Ask a site administrator for access.</p><Button asChild className="mt-5"><Link to="/login">Sign in</Link></Button></main>;
  return <Studio />;
}
const STUDIO_TABS: StudioTab[] = ["calendar", "home", "rankings", "review", "queue", "content", "intel", "history", "library"];
function Studio() {
  const [tab,setTab] = useState<StudioTab>("home");
  // Push links open straight on the calendar: ?tab=calendar, plus &post=<id> (one post) or &review=1 (the approval queue), or &session=1 (the posting session card).
  const [deepLink, setDeepLink] = useState<{ post: string | undefined; review: boolean; session: boolean } | null>(null);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    // The stream reminder opens the live question desk.
    if (sp.get("tab") === "queue") { setTab("queue"); window.history.replaceState(window.history.state, "", window.location.pathname); return; }
    if (sp.get("tab") !== "calendar") return;
    setTab("calendar");
    setDeepLink({ post: sp.get("post") ?? undefined, review: sp.get("review") === "1", session: sp.get("session") === "1" });
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);
  const { isSiteAdmin } = useAuth();
  const [contentPlayer, setContentPlayer] = useState<IntelSelection | undefined>();
  const [draft, setDraft] = useState<GraphicConfig | undefined>();
  const [request, setRequest] = useState<string | undefined>();
  function sendToContent(selection: IntelSelection) { setDraft(undefined); setRequest(undefined); setContentPlayer(selection); setTab("content"); }
  function sendDraft(config: GraphicConfig) { setContentPlayer(undefined); setRequest(undefined); setDraft(config); setTab("content"); }
  // Moving tabs by hand drops a finished "Make a post" request so it doesn't run again.
  const go = (t: StudioTab) => { setRequest(undefined); setTab(t); };
  // Admin search: open a Studio tab.
  useAdminIntent("creator-tab:", (t) => { if (STUDIO_TABS.includes(t as StudioTab)) go(t as StudioTab); });
  function sendRequest(text: string) { setContentPlayer(undefined); setDraft(undefined); setRequest(text); setTab("content"); }
  return <CreatorWorkspace tab={tab} onTab={go}>{tab === "calendar" ? <Suspense fallback={<LoadingLine>Opening the calendar…</LoadingLine>}><ContentCalendar openPost={deepLink?.post} startReview={deepLink?.review} startSession={deepLink?.session} /></Suspense> : tab === "home" ? <Suspense fallback={<LoadingLine>Opening your desk…</LoadingLine>}><CenterOverview onTab={go} onQuick={(template) => sendDraft(starterConfig(template))} onMake={sendRequest}/></Suspense> : tab === "rankings" || tab === "review" ? <Suspense fallback={<LoadingLine>Opening rankings…</LoadingLine>}><RankingsDesk review={tab==='review'}/></Suspense> : tab === "content" || tab === "library" ? <Suspense fallback={<LoadingLine className="py-8 text-muted-foreground">Opening content studio…</LoadingLine>}><ContentStudio key={`${tab}:${contentPlayer?.id ?? ""}:${draft?.ids.join(",") ?? ""}:${draft?.template ?? ""}:${request ?? ""}`} initial={contentPlayer} initialDraft={draft} initialRequest={tab === "content" ? request : undefined} onResearch={() => setTab("intel")} onLibrary={() => setTab("library")} library={tab === "library"} onReviews={() => { if(isSiteAdmin)setTab("history"); }} /></Suspense> : tab === "intel" ? <Suspense fallback={<LoadingLine className="py-8 text-muted-foreground">Opening intel research…</LoadingLine>}><IntelDatabase onContent={sendToContent} onDraft={sendDraft} /></Suspense> : isSiteAdmin ? tab === "queue" ? <Suspense fallback={<LoadingLine className="py-8 text-muted-foreground">Opening the live desk…</LoadingLine>}><StreamConsole /></Suspense> : <><Button className="mb-4" variant="outline" onClick={() => setTab("queue")}>Back to the live desk</Button><StreamDesk history onContent={sendToContent} /></> : null}</CreatorWorkspace>;
}
function StreamDesk({ history, onContent }: { history:boolean; onContent:(selection:IntelSelection) => void }) {
  const [lookup, setLookup] = useState<IntelSelection | null>(null);
  const client=useQueryClient();
  const [filter,setFilter]=useState<CreatorMode|"all">("all"), [activeId,setActiveId]=useState<string|null>(null);
  const [verdict,setVerdict]=useState<string|null>(null), [note,setNote]=useState(""), [model,setModel]=useState(false), [busy,setBusy]=useState(false);
  const q=useQuery({ queryKey:["admin","creator-queue",history],queryFn:() => getCreatorQueue({ data:{ history } }),staleTime:10_000,refetchInterval:60_000 });
  useEffect(() => {
    const channel=supabase.channel(`creator-queue-${Math.random().toString(36).slice(2)}`).on("postgres_changes",{ event:"*",schema:"public",table:"stream_submissions" },() => void client.invalidateQueries({ queryKey:["admin","creator-queue"] })).subscribe();
    return () => { void supabase.removeChannel(channel); };
  },[client]);
  const rows=(q.data ?? []).filter((s) => filter==="all" || s.mode===filter);
  const active=rows.find((s) => s.id===activeId) ?? rows[0];
  const snapshot=useQuery({ queryKey:["guest-lab",active?.preset ?? "ppr"],queryFn:() => getGuestLab({ data:{ preset:active?.preset ?? "ppr" } }),enabled:Boolean(active),staleTime:60_000 });
  const players=snapshot.data?.pool.players ?? [];
  const groups=[active?.side_a ?? [],active?.side_b ?? []].map((ids) => ids.map((id) => players.find((p) => p.id===id)).filter((p):p is LabPlayer => Boolean(p)));
  const a=groups[0] ?? [],b=groups[1] ?? [];
  useEffect(() => { setVerdict(active?.verdict ?? null); setNote(active?.creator_note ?? ""); setModel(false); },[active?.id,active?.verdict,active?.creator_note]);
  async function finish(status:"answered"|"skipped"|"pending") {
    if (!active || busy) return;
    if (status==="answered" && !verdict) { toast.error("Choose a side or lineup grade first."); return; }
    setBusy(true);
    try { await reviewCreatorQuestion({ data:{ id:active.id,status,verdict:status==="pending" ? null:verdict,note } }); await client.invalidateQueries({ queryKey:["admin","creator-queue"] }); setActiveId(null); toast.success(status==="pending" ? "Returned to queue":"Review saved"); } catch { toast.error("Couldn't save review."); } finally { setBusy(false); }
  }
  useEffect(() => {
    const key=(e:KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea,select") || history || lookup || !active) return; if (e.key==="1" && active.mode!=="lineup") choose("A"); if (e.key==="2" && active.mode!=="lineup") choose("B"); if ((e.key==="ArrowRight" || e.key==="Enter")) { e.preventDefault(); void finish("answered"); } };
    window.addEventListener("keydown",key); return () => window.removeEventListener("keydown",key);
  });
  const reason=active?.mode==="start_sit" && a[0] && b[0] ? explainStartSit([a[0],b[0]],snapshot.data?.intel ?? null):null;
  function choose(side:"A"|"B") { if (!active || history) return; const group=side==="A" ? a:b; const names=group.map((p) => p.name).join(" + "); setVerdict(active.mode==="trade" ? `${names} WINS` : `START ${names}`); }
  const valueA=a.reduce((s,p) => s+p.value,0),valueB=b.reduce((s,p) => s+p.value,0);
  return <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]"><aside className="creator-tools"><p className="mb-2 text-[10px] font-bold uppercase text-dynasty">Incoming feed</p><div className="flex items-center justify-between"><h2 className="text-xl">{history ? "Past reviews":"On the board"}</h2><span className="font-mono text-sm text-lab">{rows.length}{rows.length===100 ? "+":""}</span></div><select aria-label="Submission type" className="mt-3 h-10 w-full rounded-md border border-border bg-surface px-2 text-sm" value={filter} onChange={(e) => { setFilter(e.target.value as CreatorMode|"all"); setActiveId(null); }}><option value="all">All questions</option>{(["start_sit","trade","lineup"] as const).map((m) => <option key={m} value={m}>{modeLabel(m)}</option>)}</select><div className="mt-3 max-h-[60dvh] divide-y divide-border overflow-y-auto">{q.isPending && <LoadingLine className="py-8 text-muted-foreground">Loading queue…</LoadingLine>}{q.isError && <p role="alert" className="py-5 text-destructive">Queue unavailable.<Button variant="link" onClick={() => void q.refetch()}>Retry</Button></p>}{rows.map((s) => <Button key={s.id} variant="ghost" onClick={() => setActiveId(s.id)} className={`h-auto w-full justify-start rounded-none px-3 py-4 text-left ${s.id===active?.id ? "border-l-2 border-l-lab bg-surface":""}`}><div className="min-w-0 w-full"><div className="flex items-center justify-between gap-2"><span className="truncate font-semibold">{s.viewer_handle}</span>{s.is_app_user && <Crown className="h-4 w-4 shrink-0 text-dynasty" />}</div><p className="mt-1 text-xs text-muted-foreground">#{s.ticket} · {modeLabel(s.mode)} · {s.preset.toUpperCase()}</p>{s.verdict && <p className="mt-1 text-xs text-success">{s.verdict}</p>}</div></Button>)}</div>{!q.isPending && !q.isError && rows.length===0 && <div className="border-b border-border py-10"><Radio className="h-8 w-8 text-lab" /><h3 className="mt-4 text-2xl">{history ? "No reviews yet":"The desk is ready."}</h3><p className="mt-2 text-sm text-muted-foreground">{history ? "Answered and skipped questions appear here.":"Share bbsports.app/ask to start receiving questions."}</p><Button asChild variant="outline" className="mt-4"><Link to="/ask">Open submission page</Link></Button></div>}</aside><section className="min-w-0"><Button variant="outline" className="mb-4" onClick={() => setLookup({ id:a[0]?.id ?? "", preset:active?.preset ?? "ppr" })}><Database className="h-4 w-4" />Search player & team intel</Button>{active ? <><CreatorStage title={active.mode==="lineup" ? "Rate this lineup" : active.mode==="trade" ? "Who wins this trade?":"Who gets the start?"} kicker={`${active.viewer_handle} · ${SCORING_PRESETS.find((p) => p.key===active.preset)?.label ?? active.preset} · #${active.ticket}`} caption={active.note} verdict={verdict} revealKey={active.id} controls={<><div className="flex flex-wrap gap-2">{active.mode === "lineup" && !history && ["A+","A","B","C","D","F"].map((g) => <Button key={g} size="sm" variant={verdict === `LINEUP ${g}` ? "default" : "outline"} onClick={() => setVerdict(`LINEUP ${g}`)}>{g}</Button>)}<Button size="sm" variant={model ? "default" : "outline"} onClick={() => setModel(!model)}>BB evidence</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void finish("answered")}><Check className="h-4 w-4" />Save & next</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void finish("skipped")}><SkipForward className="h-4 w-4" />Skip</Button></div><select aria-label="Presentation question" value={active.id} onChange={(e) => setActiveId(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm">{rows.map((r) => <option key={r.id} value={r.id}>#{r.ticket} · {r.viewer_handle} · {modeLabel(r.mode)}</option>)}</select></>} footer={`Week ${snapshot.data?.pool.week ?? "—"} · Public preset snapshot · ${snapshot.data?.builtAt ? new Date(snapshot.data.builtAt).toLocaleString():"Loading"} · the admin verdict is independent`}>
    {snapshot.isError && <p role="alert" className="py-5 text-destructive">Player data unavailable.</p>}{snapshot.isPending && <LoadingLine className="py-8 text-muted-foreground">Loading player cards…</LoadingLine>}{a.map((p,i) => <div key={p.id}><BroadcastPlayer player={p} metric={active.mode==="trade" ? "value":"week"} label={active.mode==="lineup" ? active.slots[i]:"Contender"} onChoose={!history && active.mode!=="lineup" ? () => choose("A") : undefined} selected={Boolean(verdict && (verdict===`START ${a.map((p) => p.name).join(" + ")}` || verdict===`${a.map((p) => p.name).join(" + ")} WINS` || verdict==="START A" || verdict==="SIDE A WINS"))} /><Button data-noexport="true" size="sm" variant="ghost" onClick={() => setLookup({ id:p.id,preset:active.preset })}><Database className="h-4 w-4" />Inspect {p.name}</Button></div>)}{b.length>0 && <p className="my-3 text-center font-display text-xl text-lab">VS</p>}{b.map((p) => <div key={p.id}><BroadcastPlayer player={p} metric={active.mode==="trade" ? "value":"week"} label="Contender" onChoose={!history ? () => choose("B") : undefined} selected={Boolean(verdict && (verdict===`START ${b.map((p) => p.name).join(" + ")}` || verdict===`${b.map((p) => p.name).join(" + ")} WINS` || verdict==="START B" || verdict==="SIDE B WINS"))} /><Button data-noexport="true" size="sm" variant="ghost" onClick={() => setLookup({ id:p.id,preset:active.preset })}><Database className="h-4 w-4" />Inspect {p.name}</Button></div>)}{active.mode==="lineup" && <p className="mt-4 text-sm text-muted-foreground">{a.length} selected starters · {a.reduce((s,p) => s+p.week,0).toFixed(1)} projected points</p>}{model && <div className="mt-4 border-l-2 border-lab pl-3"><p className="text-xs font-bold uppercase text-lab">BB model · separate from the admin verdict</p><p className="mt-2 text-sm">{reason?.summary ?? (active.mode==="trade" ? `Combined player value: A ${valueA.toFixed(1)} · B ${valueB.toFixed(1)}. Roster fit and custom scoring can change the decision.`:"Lineup totals reflect only submitted starters, not title odds.")}</p>{reason?.evidence.slice(0,3).map((e,i) => <p key={i} className="mt-2 text-xs text-muted-foreground">{e.text}</p>)}{reason?.caveat && <p className="mt-2 text-xs text-muted-foreground">{reason.caveat}</p>}</div>}</CreatorStage><div className="mx-auto mt-5 max-w-[540px] space-y-3">{active.mode==="lineup" && !history && <div className="flex flex-wrap gap-2">{["A+","A","B","C","D","F"].map((g) => <Button key={g} variant={verdict===`LINEUP ${g}` ? "default":"outline"} onClick={() => setVerdict(`LINEUP ${g}`)}>{g}</Button>)}</div>}<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={model} onChange={(e) => setModel(e.target.checked)} />Reveal BB model evidence</label><textarea aria-label="Creator review notes" placeholder="Your take…" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20 w-full rounded-md border border-border bg-surface p-3 text-sm" /><div className="flex flex-wrap gap-2">{history ? <Button variant="outline" disabled={busy} onClick={() => void finish("pending")}>Return to queue</Button> : <><Button disabled={busy || !verdict} onClick={() => void finish("answered")}><Check className="h-4 w-4" />Save & next</Button><Button variant="outline" disabled={busy} onClick={() => void finish("skipped")}><SkipForward className="h-4 w-4" />Skip</Button></>}</div></div></> : <div className="flex min-h-96 items-center justify-center border-y border-border bg-surface/40"><div className="text-center"><BrandLogo className="mx-auto h-32 w-32" /><h2 className="mt-5 text-4xl">Your next great take.</h2><p className="mt-3 text-sm text-muted-foreground">{history ? "Choose a saved review.":"Waiting for the next question."}</p></div></div>}</section><Sheet open={Boolean(lookup)} onOpenChange={(open) => { if (!open) setLookup(null); }}><SheetContent className="z-[140] w-full max-w-full overflow-y-auto sm:max-w-5xl"><SheetHeader className="mb-5"><SheetTitle>Creator intel desk</SheetTitle><SheetDescription>Your live review stays in place.</SheetDescription></SheetHeader>{lookup && <Suspense fallback={<LoadingLine>Opening intel…</LoadingLine>}><IntelDatabase initial={lookup} onContent={(selection) => { setLookup(null); onContent(selection); }} /></Suspense>}</SheetContent></Sheet></div>;
}