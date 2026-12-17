import { BRAND_ICON } from "@/lib/brand";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Crown, Loader2, Radio, Send, Users } from "lucide-react";
import { toast } from "sonner";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { SCORING_PRESETS } from "@/lib/lab";
import { CREATOR_MODES, LINEUP_SLOTS, eligibleSlot, modeLabel, submissionSchema, type CreatorMode } from "@/lib/creator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { APP_STORE_URL, isInstalledApp } from "@/lib/app-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlayerPicker, SelectedPlayer } from "@/components/creator/player-picker";
import { LoadingLine } from "@/components/loading";
import { LiveBanner, MyTickets, RecentCalls, saveTicket, useRecentCalls } from "@/components/stream/viewer-status";

export const Route = createFileRoute("/ask")({
  head: () => ({ meta: [{ title: "Ask BB Sports — Fantasy Desk" }, { name: "description", content: "Send your fantasy Start/Sit, trade or lineup for a BB Sports stream review." }, { property: "og:title", content: "Ask BB Sports — Fantasy Desk" }, { property: "og:description", content: "Your players. Your question. We make the call." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "index, follow" }], links: [{ rel: "canonical", href: "https://bbsports.app/ask" }] }),
  component: AskCory,
});
function AskCory() {
  const { user } = useAuth();
  const [installed, setInstalled] = useState(false);
  useEffect(() => { setInstalled(isInstalledApp()); }, []);
  const [mode, setMode] = useState<CreatorMode>("start_sit");
  const [preset, setPreset] = useState("ppr");
  const [a, setA] = useState<string[]>([]), [b, setB] = useState<string[]>([]);
  const [lineup, setLineup] = useState<Record<string, string>>({});
  const [slot, setSlot] = useState("QB"), [side, setSide] = useState(0);
  const [handle, setHandle] = useState(""), [note, setNote] = useState("");
  const [sending, setSending] = useState(false), [ticket, setTicket] = useState<number | null>(null);
  const [saved, setSaved] = useState(0);
  const recent = useRecentCalls();
  const q = useQuery({ queryKey: ["guest-lab", preset], queryFn: () => getGuestLab({ data: { preset } }), staleTime: 60_000 });
  const players = q.data?.pool.players ?? [];
  const slots = [...LINEUP_SLOTS, ...(preset === "sf" ? ["SFLEX"] : [])];
  const chosen = mode === "lineup" ? Object.values(lineup) : [...a, ...b];
  const changeMode = (next: CreatorMode) => { setMode(next); setA([]); setB([]); setLineup({}); setSide(0); setTicket(null); };
  async function submit() {
    const parsed = submissionSchema.safeParse({ handle, mode, preset, sideA: mode === "lineup" ? Object.values(lineup) : a, sideB: mode === "lineup" ? [] : b, slots: mode === "lineup" ? Object.keys(lineup) : [], note, app: installed && Boolean(user) });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check your question."); return; }
    setSending(true);
    try {
      const { data, error } = await supabase.rpc("submit_stream_question", { payload: parsed.data });
      if (error) throw error;
      const result = data as { ticket?: number; id?: string } | null;
      if (typeof result?.ticket !== "number") throw new Error("No ticket returned");
      // Remember it on this device so the page can show your place in line and the call.
      if (typeof result.id === "string") {
        const nameOf = (id: string) => players.find((p) => p.id === id)?.name.split(" ").slice(-1)[0] ?? "?";
        const label = mode === "lineup" ? `Rate my lineup (${Object.keys(lineup).length})` : `${a.map(nameOf).join(" + ")} ${mode === "trade" ? "⇄" : "vs"} ${b.map(nameOf).join(" + ")}`;
        saveTicket({ id: result.id, ticket: result.ticket, handle, at: Date.now(), label });
        setSaved((n) => n + 1);
      }
      setTicket(result.ticket);
    } catch { toast.error("Couldn't send your question. Please try again."); } finally { setSending(false); }
  }
  return <main className="mx-auto min-h-[100dvh] max-w-xl px-4 pb-[max(2rem,var(--safe-bottom))] pt-[max(1rem,var(--safe-top))]">
    <header className="flex items-center justify-between border-b border-border pb-3"><Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Back to BB Sports"><ArrowLeft /></Link></Button><span className="font-display text-xl">BB SPORTS <span className="text-lab">ON AIR</span></span><Radio className="h-5 w-5 text-lab" /></header>
    {ticket !== null ? <section className="py-12 text-center"><Check className="mx-auto h-12 w-12 text-success" /><p className="mt-6 text-xs font-bold uppercase text-lab">Question received</p><h1 className="mt-2 text-5xl">You’re on the board.</h1><p className="mt-6 font-mono text-3xl">Ticket #{ticket}</p><p className="mt-3 text-sm text-muted-foreground">Thanks, {handle}. Keep this page open — it shows your place in line and the call once it’s answered. A submission doesn’t guarantee an answer.</p><div className="text-left"><MyTickets refresh={saved} /></div>{installed && user && <p className="mt-4 flex items-center justify-center gap-2 text-sm text-dynasty"><Crown className="h-4 w-4" /> App priority</p>}<Button className="mt-8" onClick={() => { setTicket(null); setA([]); setB([]); setLineup({}); setNote(""); }}>Send another question<ArrowRight /></Button></section> : <>
    <p className="mt-6 text-xs font-bold uppercase text-lab">BB Sports fantasy desk</p><h1 className="mt-1 text-5xl">Make the call.</h1><p className="mt-2 text-sm text-muted-foreground">Send your toughest decision for a stream review.</p>
    <LiveBanner waiting={recent.data?.waiting ?? null} />
    <MyTickets refresh={saved} />
    <div className="mt-6 grid grid-cols-3 gap-1 border-b border-border pb-3">{CREATOR_MODES.map((m) => <Button key={m} size="sm" variant={mode === m ? "default" : "ghost"} onClick={() => changeMode(m)}>{m === "lineup" ? "My lineup" : modeLabel(m)}</Button>)}</div>
    <div className="mt-4 flex items-center justify-between gap-3"><label className="text-sm font-semibold" htmlFor="ask-scoring">Scoring</label><select id="ask-scoring" value={preset} onChange={(e) => { setPreset(e.target.value); setLineup((l) => { const { SFLEX: _removed, ...rest } = l; return rest; }); }} className="h-10 max-w-48 rounded-md border border-border bg-surface px-3 text-sm">{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
    {mode === "lineup" ? <div className="mt-4 divide-y divide-border">{slots.map((s) => { const p = players.find((x) => x.id === lineup[s]); return <div key={s} className={slot === s ? "border-l-2 border-l-lab pl-2" : "pl-2"}>{p ? <SelectedPlayer player={p} label={s} onRemove={() => setLineup((l) => { const next = { ...l }; delete next[s]; return next; })} /> : <Button variant="ghost" className="h-11 w-full justify-between" onClick={() => setSlot(s)}><span className="font-mono text-xs text-lab">{s}</span><span className="text-sm text-muted-foreground">Add player</span><Users className="h-4 w-4" /></Button>}</div>; })}</div> : <div className="mt-4 grid grid-cols-2 gap-3">{[a,b].map((ids,i) => <div key={i} className={`rounded-md border bg-surface p-3 ${side === i ? "border-lab" : "border-border"}`}><Button variant="ghost" className="h-8 w-full px-0 text-xs uppercase" onClick={() => setSide(i)}>{mode === "trade" ? i === 0 ? "Give" : "Receive" : `Option ${i+1}`}</Button>{ids.map((id) => { const p = players.find((x) => x.id === id); return p ? <SelectedPlayer key={id} player={p} onRemove={() => i === 0 ? setA(a.filter((x) => x !== id)) : setB(b.filter((x) => x !== id))} /> : null; })}{ids.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Choose a player</p>}</div>)}</div>}
    <section className="mt-4"><p className="mb-2 text-xs font-semibold uppercase text-lab">{mode === "lineup" ? `Select ${slot}` : mode === "trade" ? `Add to ${side === 0 ? "give" : "receive"} · up to 4` : `Choose option ${side+1}`}</p>{q.isPending ? <LoadingLine className="py-6 text-sm text-muted-foreground">Loading players…</LoadingLine> : q.isError || !q.data ? <p role="alert" className="text-sm text-destructive">Players are temporarily unavailable.<Button variant="link" onClick={() => void q.refetch()}>Retry</Button></p> : <PlayerPicker players={players} excluded={chosen} position={mode === "lineup" ? (pos) => eligibleSlot(pos,slot) : undefined} onPick={(p) => { if (mode === "lineup") { setLineup({ ...lineup, [slot]: p.id }); const next = slots.find((s) => !lineup[s] && s !== slot); if (next) setSlot(next); } else { const setter = side === 0 ? setA : setB; const cur = side === 0 ? a : b; if (mode === "trade" && cur.length >= 4) { toast.error("Maximum four per side."); return; } setter(mode === "trade" ? [...cur,p.id] : [p.id]); if (mode === "start_sit") setSide(side === 0 ? 1 : 0); } }} />}</section>
    <div className="mt-6 border-t border-border pt-5"><label htmlFor="ask-handle" className="text-sm font-semibold">Your name or @handle</label><Input id="ask-handle" className="mt-2" placeholder="@yourtiktok" maxLength={40} value={handle} onChange={(e) => setHandle(e.target.value)} /><label htmlFor="ask-note" className="mt-4 block text-sm font-semibold">Anything else we should know? <span className="font-normal text-muted-foreground">Optional</span></label><textarea id="ask-note" className="mt-2 min-h-20 w-full rounded-md border border-border bg-surface p-3 text-sm" placeholder="League size, matchup, or why you’re torn…" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} /><p className="mt-1 text-xs text-muted-foreground">Your handle, players and note may appear on stream. Don’t include private information.</p><Button className="mt-4 h-12 w-full" disabled={sending || chosen.length === 0 || !handle.trim()} onClick={() => void submit()}>{sending ? <Loader2 className="animate-spin" /> : <Send />}Send it in</Button></div>
    </>}
    <RecentCalls data={recent.data} players={players} />
    {!installed && <footer className="mt-8 flex items-center gap-3 border-t border-border pt-5"><img loading="lazy" decoding="async" src={BRAND_ICON} alt="BB Sports" className="h-12 w-12 rounded-md" /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">BB Sports and Fantasy</p><p className="text-xs text-muted-foreground">More than a question. Scores, teams, intel.</p></div><Button asChild size="sm" variant="outline"><a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">Get the app</a></Button></footer>}
  </main>;
}