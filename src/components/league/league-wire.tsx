/**
 * League wire: recent adds, drops and claims in this league. A strip at the top of the
 * Players screen (latest few) and a full sheet (filters: Pickups / Drops / Everything).
 * Push notifications for each pickup open /players?wire=1, which opens the sheet.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Radio, UserMinus, UserPlus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { leagueTransactionsQuery } from "@/lib/engine-queries";
import { useOpenPlayer } from "@/lib/player-sheet";

type Row = NonNullable<ReturnType<typeof useWire>["data"]>["rows"][number];
const WIRE_KINDS = new Set(["add", "drop", "add_drop", "waiver"]);

function useWire(leagueId: string | null) {
  return useQuery({ ...leagueTransactionsQuery(leagueId), refetchInterval: 60_000 });
}

export function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d` : new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function Face({ p, tone }: { p: { name: string; position: string; headshot: string | null } | null; tone: "add" | "drop" }) {
  return (
    <span className={`relative h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 bg-surface-2 ${tone === "add" ? "border-success/60" : "border-destructive/50"}`}>
      {p?.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-[9px] font-bold text-muted-foreground">{p?.position ?? "?"}</span>}
    </span>
  );
}

/** Latest 6 pickups, sideways. Hidden until the league has any. */
export function LeagueWireStrip({ leagueId, teamNames, onOpen }: { leagueId: string | null; teamNames: Map<string, string>; onOpen: () => void }) {
  const q = useWire(leagueId);
  const rows = (q.data?.rows ?? []).filter((r) => WIRE_KINDS.has(r.kind) && (r.added || r.dropped)).slice(0, 6);
  if (!rows.length) return null;
  return (
    <section className="mt-2 rounded-2xl border border-border bg-surface-1 px-3 pb-2.5 pt-2.5">
      <button type="button" onClick={onOpen} className="flex w-full items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide"><Radio className="h-3.5 w-3.5 text-primary" /> League wire</h2>
        <span className="flex items-center text-[11px] font-semibold text-primary">All moves <ChevronRight className="h-3.5 w-3.5" /></span>
      </button>
      <div data-no-pull data-no-tab-swipe className="-mx-3 mt-2 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
        {rows.map((r) => {
          const p = r.added ?? r.dropped;
          return (
            <button key={r.id} type="button" onClick={onOpen} className="flex w-[150px] shrink-0 items-center gap-2 rounded-xl bg-surface-2/70 px-2 py-1.5 text-left">
              <Face p={p} tone={r.added ? "add" : "drop"} />
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-semibold leading-tight">{p?.name}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{r.added ? (r.via === "waiver" ? "Claimed" : "Added") : "Dropped"} · {teamNames.get(r.teamId ?? "") ?? "Team"}</span>
                <span className="block text-[10px] text-muted-foreground">{ago(r.createdAt)} ago</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const FILTERS = [
  { key: "adds", label: "Pickups" },
  { key: "drops", label: "Drops" },
  { key: "all", label: "Everything" },
] as const;

export function LeagueWireSheet({ leagueId, teamNames, open, onOpenChange }: { leagueId: string | null; teamNames: Map<string, string>; open: boolean; onOpenChange: (o: boolean) => void }) {
  const q = useWire(open ? leagueId : null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("adds");
  const openPlayer = useOpenPlayer();
  const rows = (q.data?.rows ?? []).filter((r) => (filter === "all" ? true : filter === "adds" ? Boolean(r.added) : Boolean(r.dropped)));
  const line = (r: Row) => {
    const team = teamNames.get(r.teamId ?? "") ?? "A team";
    return (
      <li key={r.id} className="rounded-xl bg-surface-2/60 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-bold uppercase text-muted-foreground">{team}</span>
          <span className="shrink-0 text-[10px] text-muted-foreground">{ago(r.createdAt)}{ago(r.createdAt) === "now" ? "" : " ago"}</span>
        </div>
        {r.added || r.dropped ? (
          <div className="mt-1 space-y-1">
            {r.added && (
              <button type="button" onClick={() => openPlayer(r.added!.id)} className="flex w-full items-center gap-2 text-left">
                <Face p={r.added} tone="add" />
                <UserPlus className="h-3.5 w-3.5 shrink-0 text-success" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.added.name} <span className="font-normal text-muted-foreground">{r.added.position}{r.added.nflTeam ? ` · ${r.added.nflTeam}` : ""}</span></span>
                <span className="shrink-0 text-[10px] font-bold uppercase text-success">{r.via === "waiver" ? "Claim" : r.via === "commissioner" ? "Commish" : "Add"}</span>
              </button>
            )}
            {r.dropped && (
              <button type="button" onClick={() => openPlayer(r.dropped!.id)} className="flex w-full items-center gap-2 text-left">
                <Face p={r.dropped} tone="drop" />
                <UserMinus className="h-3.5 w-3.5 shrink-0 text-destructive" />
                <span className="min-w-0 flex-1 truncate text-sm">{r.dropped.name} <span className="text-muted-foreground">{r.dropped.position}{r.dropped.nflTeam ? ` · ${r.dropped.nflTeam}` : ""}</span></span>
                <span className="shrink-0 text-[10px] font-bold uppercase text-destructive">Drop</span>
              </button>
            )}
          </div>
        ) : (
          <p className="mt-0.5 text-sm">{r.summary}</p>
        )}
      </li>
    );
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex max-h-[88vh] flex-col rounded-t-2xl px-4 pb-[calc(var(--safe-bottom)+0.75rem)]">
        <SheetHeader className="px-0 text-left">
          <SheetTitle>League wire</SheetTitle>
          <SheetDescription>Every add, drop and waiver claim in your league, newest first.</SheetDescription>
        </SheetHeader>
        <div className="flex gap-1.5">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" onClick={() => setFilter(f.key)} className={`h-8 rounded-full px-3.5 text-[12px] font-bold ${filter === f.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{f.label}</button>
          ))}
        </div>
        <ul className="-mx-1 mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-1 pb-2">
          {q.isLoading ? <li className="py-8 text-center text-sm text-muted-foreground">Loading moves…</li> : rows.length ? rows.map(line) : <li className="py-8 text-center text-sm text-muted-foreground">No moves like that yet.</li>}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
