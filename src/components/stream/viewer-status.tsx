/**
 * Ask page extras for viewers: the live banner, "your questions" (place in
 * line → the call and the take, from stream_ticket_status by the ticket's
 * private id saved on this device) and the recent calls from the stream.
 * If the database functions aren't there yet, each part just hides.
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock, Radio, SkipForward } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { LabPlayer } from "@/lib/lab";

const STORE = "bb-ask-tickets-v1";
export interface SavedTicket { id: string; ticket: number; handle: string; at: number; label: string }
export function savedTickets(): SavedTicket[] {
  try { const v = JSON.parse(localStorage.getItem(STORE) ?? "[]") as SavedTicket[]; return Array.isArray(v) ? v.filter((t) => typeof t.id === "string" && Date.now() - t.at < 36 * 3600_000).slice(0, 10) : []; } catch { return []; }
}
export function saveTicket(t: SavedTicket) {
  try { localStorage.setItem(STORE, JSON.stringify([t, ...savedTickets().filter((x) => x.id !== t.id)].slice(0, 10))); } catch { /* private mode */ }
}

type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
const rpc: Rpc = (fn, args) => (supabase as unknown as { rpc: Rpc }).rpc(fn, args);

export function useStreamLive() {
  return useQuery({
    queryKey: ["stream-live-public"],
    queryFn: async () => { const { data } = await supabase.from("site_settings").select("value").eq("key", "public_stream_live").maybeSingle(); return (data?.value ?? null) as { on?: boolean; since?: string | null; title?: string } | null; },
    staleTime: 30_000, refetchInterval: 60_000,
  });
}

export function LiveBanner({ waiting }: { waiting: number | null }) {
  const live = useStreamLive();
  if (!live.data?.on) return null;
  return <div className="mt-4 flex items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5">
    <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-60" /><span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" /></span>
    <div className="min-w-0 flex-1"><p className="text-sm font-bold">Live now{live.data.title ? ` · ${live.data.title}` : ""}</p><p className="text-xs text-muted-foreground">Questions are being answered on stream{waiting !== null ? ` · ${waiting} in line` : ""}.</p></div>
    <Radio className="h-5 w-5 text-destructive" />
  </div>;
}

interface Status { ticket: number; status: "pending" | "answered" | "skipped"; verdict: string | null; note: string; ahead: number | null; waiting: number }
function TicketCard({ t }: { t: SavedTicket }) {
  const q = useQuery({ queryKey: ["ask-ticket", t.id], queryFn: async () => { const { data, error } = await rpc("stream_ticket_status", { ticket_id: t.id }); if (error) throw error; return data as Status | null; }, refetchInterval: (query) => ((query.state.data as Status | null | undefined)?.status === "pending" ? 15_000 : false), retry: false });
  const s = q.data;
  if (q.isError) return <li className="rounded-xl border border-border px-3 py-2.5"><p className="text-sm font-semibold">#{t.ticket} · {t.label}</p><p className="text-xs text-muted-foreground">Sent as {t.handle}</p></li>;
  return <li className={`rounded-xl border px-3 py-2.5 ${s?.status === "answered" ? "border-success/50 bg-success/5" : "border-border"}`}>
    <div className="flex items-center gap-2"><span className="font-mono text-xs text-muted-foreground">#{t.ticket}</span><p className="min-w-0 flex-1 truncate text-sm font-semibold">{t.label}</p>
      {s?.status === "answered" ? <Check className="h-4 w-4 text-success" /> : s?.status === "skipped" ? <SkipForward className="h-4 w-4 text-muted-foreground" /> : <Clock className="h-4 w-4 text-dynasty" />}</div>
    {s?.status === "answered" ? <><p className="mt-1 font-display text-2xl uppercase text-success">{s.verdict}</p>{s.note && <p className="mt-0.5 text-sm">“{s.note}”</p>}</>
      : s?.status === "skipped" ? <p className="mt-1 text-xs text-muted-foreground">Not answered this time — send it again next stream.</p>
      : s ? <p className="mt-1 text-xs text-muted-foreground">{s.ahead === 0 ? "You're up next." : `${s.ahead} ahead of you`} · {s.waiting} in line</p>
      : <p className="mt-1 text-xs text-muted-foreground">Checking your place in line…</p>}
  </li>;
}

export function MyTickets({ refresh }: { refresh: number }) {
  const [list, setList] = useState<SavedTicket[]>([]);
  useEffect(() => { setList(savedTickets()); }, [refresh]);
  if (!list.length) return null;
  return <section className="mt-6"><p className="mb-2 text-xs font-bold uppercase text-lab">Your questions</p><ul className="space-y-2">{list.map((t) => <TicketCard key={t.id} t={t} />)}</ul></section>;
}

interface Recent { waiting: number; calls: { ticket: number; handle: string; mode: string; side_a: string[]; side_b: string[]; verdict: string | null }[] }
export function useRecentCalls() {
  return useQuery({ queryKey: ["ask-recent"], queryFn: async () => { const { data, error } = await rpc("stream_recent_calls"); if (error) throw error; return data as Recent; }, refetchInterval: 30_000, retry: false });
}
export function RecentCalls({ data, players }: { data: Recent | undefined; players: LabPlayer[] }) {
  if (!data?.calls.length) return null;
  const n = (id: string) => players.find((p) => p.id === id)?.name.split(" ").slice(-1)[0] ?? "?";
  return <section className="mt-8 border-t border-border pt-5"><p className="mb-2 text-xs font-bold uppercase text-lab">Recent calls on stream</p><ul className="divide-y divide-border">{data.calls.slice(0, 8).map((c) => <li key={c.ticket} className="flex items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{c.mode === "lineup" ? `${c.side_a.length}-player lineup` : `${c.side_a.map(n).join(" + ")} ${c.mode === "trade" ? "⇄" : "vs"} ${c.side_b.map(n).join(" + ")}`}</p><p className="truncate text-xs text-muted-foreground">{c.handle}</p></div><span className="shrink-0 font-display text-lg uppercase text-dynasty">{c.verdict}</span></li>)}</ul></section>;
}
