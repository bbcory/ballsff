import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, RotateCcw, Search, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { getInjuryDesk, searchInjuryDesk, setInjuryCall } from "@/lib/injury-calls.functions";
import type { DeskPlayer } from "@/lib/injury-calls";
import { AdminShell, timeAgo } from "@/components/admin/admin-shell";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/injuries")({
  head: () => ({
    meta: [
      { title: "Injury desk — BB Sports Admin" },
      { name: "description", content: "Set a player's status yourself. Your call is the final word for the week." },
      { property: "og:title", content: "Injury desk — BB Sports Admin" },
      { property: "og:description", content: "Set a player's status yourself. Your call is the final word for the week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InjuryDeskPage,
});

type Kind = "active" | "q" | "d" | "out" | "ir";
type Choice = "Active" | "Questionable" | "Doubtful" | "Out";

/** The stored tag comes in several spellings (Q, Questionable, O, Out, IR, PUP, Sus...). */
function kindOf(status: string): Kind {
  const s = status.trim().toLowerCase();
  if (!s || s === "active" || s === "healthy") return "active";
  if (s === "q" || s === "questionable") return "q";
  if (s === "d" || s === "doubtful") return "d";
  if (s === "o" || s === "out" || s === "inactive") return "out";
  return "ir";
}
const KIND_LABEL: Record<Kind, string> = { active: "Active", q: "Questionable", d: "Doubtful", out: "Out", ir: "IR / long term" };
const KIND_CHIP: Record<Kind, string> = {
  active: "bg-success/15 text-success",
  q: "bg-warning/15 text-warning",
  d: "bg-warning/25 text-warning",
  out: "bg-destructive/15 text-destructive",
  ir: "bg-surface-2 text-muted-foreground",
};
const CHOICES: Array<{ code: Choice; kind: Kind; short: string }> = [
  { code: "Active", kind: "active", short: "Active" },
  { code: "Questionable", kind: "q", short: "Quest." },
  { code: "Doubtful", kind: "d", short: "Doubtful" },
  { code: "Out", kind: "out", short: "Out" },
];
const CHOICE_ON: Record<Kind, string> = {
  active: "border-success bg-success/20 text-success",
  q: "border-warning bg-warning/20 text-warning",
  d: "border-warning bg-warning/30 text-warning",
  out: "border-destructive bg-destructive/20 text-destructive",
  ir: "",
};

function StatusChip({ status }: { status: string }) {
  const kind = kindOf(status);
  const label = kind === "ir" ? status.toUpperCase() : KIND_LABEL[kind];
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${KIND_CHIP[kind]}`}>{label}</span>;
}

function InjuryDeskPage() {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const deskFn = useServerFn(getInjuryDesk);
  const searchFn = useServerFn(searchInjuryDesk);
  const setFn = useServerFn(setInjuryCall);
  const desk = useQuery({ queryKey: ["admin", "injury-desk"], queryFn: () => deskFn(), enabled: ready && isSiteAdmin, staleTime: 20_000 });

  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const found = useQuery({ queryKey: ["admin", "injury-desk", "search", term], queryFn: () => searchFn({ data: { q: term } }), enabled: ready && isSiteAdmin && term.length >= 2, staleTime: 15_000 });

  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState(40);

  const listed = desk.data?.listed ?? [];
  const counts = useMemo(() => {
    const c: Record<Kind, number> = { active: 0, q: 0, d: 0, out: 0, ir: 0 };
    for (const p of listed) c[kindOf(p.status)] += 1;
    return c;
  }, [listed]);
  const visible = filter === "all" ? listed : listed.filter((p) => kindOf(p.status) === filter);

  async function choose(p: DeskPlayer, code: Choice | "auto") {
    setBusy(p.id);
    try {
      await setFn({ data: { playerId: p.id, code } });
      toast.success(code === "auto" ? `${p.name} is back on automatic updates.` : `${p.name} set to ${code}. Projections update within a couple of minutes.`);
      setOpen(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["admin", "injury-desk"] })]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't save. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const row = (p: DeskPlayer, key: string) => (
    <PlayerRow key={key} p={p} open={open === key} busy={busy === p.id} onToggle={() => setOpen(open === key ? null : key)} onChoose={(c) => choose(p, c)} />
  );

  return (
    <AdminShell title="Injury desk" description="Set a player's status yourself. Your call is the final word for this week.">
      <div className="sticky top-0 z-10 -mx-1 bg-background/95 px-1 py-2 backdrop-blur">
        <label className="flex items-center gap-2 rounded-2xl border border-border bg-surface-1 px-3 py-2.5 focus-within:border-primary">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find any player (Gibbs, Swift...)" inputMode="search" autoCorrect="off" autoCapitalize="none" spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" aria-label="Find a player" />
          {q ? <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"><X className="h-4 w-4" /></button> : null}
        </label>
      </div>

      {term.length >= 2 ? (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface-1">
          <p className="border-b border-border px-3 py-2 text-[11px] font-bold uppercase text-muted-foreground">Search results</p>
          {found.isLoading ? <LoadingLine className="px-3 py-4 text-sm text-muted-foreground">Searching…</LoadingLine> : null}
          {found.data && found.data.length === 0 ? <p className="px-3 py-4 text-sm text-muted-foreground">No player found for "{term}".</p> : null}
          {(found.data ?? []).map((p) => row(p, `s:${p.id}`))}
        </section>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-primary/50 bg-primary/5">
        <div className="flex items-center gap-2 border-b border-primary/30 px-3 py-2">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
          <p className="text-[11px] font-bold uppercase text-primary">Your calls · Week {desk.data?.week ?? ""}</p>
          <span className="ml-auto text-[11px] text-muted-foreground">{desk.data?.called.length ?? 0}</span>
        </div>
        {desk.data && desk.data.called.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">No calls yet. Everything is updating on its own. Search a player or tap one below to set his status.</p>
        ) : null}
        {(desk.data?.called ?? []).map((p) => row(p, `c:${p.id}`))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div className="border-b border-border px-3 py-2">
          <p className="text-[11px] font-bold uppercase text-muted-foreground">On the injury list now</p>
          <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
            {(["all", "q", "d", "out", "ir"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => { setFilter(k); setShown(40); }}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${filter === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>
                {k === "all" ? `All ${listed.length}` : `${KIND_LABEL[k]} ${counts[k]}`}
              </button>
            ))}
          </div>
        </div>
        {desk.isLoading ? <LoadingLine className="px-3 py-4 text-sm text-muted-foreground">Loading the list…</LoadingLine> : null}
        {desk.error ? <p className="px-3 py-4 text-sm text-destructive">{desk.error.message}</p> : null}
        {desk.data && visible.length === 0 ? <p className="px-3 py-4 text-sm text-muted-foreground">Nobody in this group right now.</p> : null}
        {visible.slice(0, shown).map((p) => row(p, `l:${p.id}`))}
        {visible.length > shown ? (
          <button type="button" onClick={() => setShown(shown + 60)} className="flex w-full items-center justify-center gap-1 border-t border-border px-3 py-3 text-xs font-bold text-primary active:bg-surface-2">
            Show more ({visible.length - shown} left) <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </section>

      <p className="px-1 text-[11px] leading-snug text-muted-foreground">
        A call holds until this week's games are over, then the player goes back to automatic updates. Players you haven't touched keep updating from the injury report and the news like always. Most-rostered players are listed first.
      </p>
    </AdminShell>
  );
}

function PlayerRow({ p, open, busy, onToggle, onChoose }: { p: DeskPlayer; open: boolean; busy: boolean; onToggle: () => void; onChoose: (c: Choice | "auto") => void }) {
  const current = kindOf(p.status);
  return (
    <div className="border-b border-border/60 last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-surface-2">
        <PlayerAvatar headshot={p.headshot} name={p.name} position={p.position} proTeam={p.team} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{p.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {[p.position, p.team].filter(Boolean).join(" · ")}
            {p.call ? <span className="text-primary"> · your call {timeAgo(p.call.at)}</span> : null}
          </span>
        </span>
        <StatusChip status={p.status} />
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div className="space-y-2 bg-surface-2/50 px-3 pb-3 pt-1">
          <div className="grid grid-cols-4 gap-1.5">
            {CHOICES.map((c) => {
              const on = current === c.kind;
              return (
                <button key={c.code} type="button" disabled={busy} onClick={() => onChoose(c.code)}
                  className={`flex min-h-11 items-center justify-center gap-1 rounded-xl border px-1 text-xs font-bold disabled:opacity-50 ${on ? CHOICE_ON[c.kind] : "border-border bg-background text-foreground active:bg-surface-2"}`}>
                  {on && p.call ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}{c.short}
                </button>
              );
            })}
          </div>
          {p.call ? (
            <button type="button" disabled={busy} onClick={() => onChoose("auto")} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2 text-xs font-semibold text-muted-foreground active:bg-surface-2 disabled:opacity-50">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Remove my call (back to automatic)
            </button>
          ) : (
            <p className="text-[11px] text-muted-foreground">{busy ? "Saving…" : "Tap a status. It applies right away and nothing can change it this week but you."}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
