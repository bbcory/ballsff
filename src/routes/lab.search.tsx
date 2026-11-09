import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock, MessageCircleQuestion, Search, X } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, InjuryTag, Loading } from "@/components/lab/lab-ui";
import { searchTools } from "@/components/lab/lab-tools";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ASK_EXAMPLES, buildNameIndex, normName, searchPlayers } from "@/lib/lab-ask";
import * as B from "@/lib/lab-boards";
import type { LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/search")({
  head: () => ({
    meta: [
      { title: "Search — Lab | BB Sports" },
      { name: "description", content: "Find any player, team or Lab tool, or ask a fantasy question." },
      { property: "og:title", content: "Search the Lab" },
      { property: "og:description", content: "Players, teams, tools and instant answers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

const RECENT = "bb-lab-recent";
const QUESTION = /\b(or|vs|for|should|who|start|sit|trade|drop|pick ?up|handcuff|bye|floor|ceiling|worth)\b|\?/;

function SearchPage() {
  const { pool, poolLoading } = useLab();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [open, setOpen] = useState<LabPlayer | null>(null);
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem(RECENT) ?? "[]")); } catch { /* ignore */ } }, []);
  const remember = (s: string) => {
    const next = [s, ...recent.filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 8);
    setRecent(next);
    localStorage.setItem(RECENT, JSON.stringify(next));
  };

  const index = useMemo(() => buildNameIndex((pool?.players ?? []).map((p, i) => ({ id: p.id, name: p.name, rank: i }))), [pool]);
  const byId = useMemo(() => new Map((pool?.players ?? []).map((p) => [p.id, p])), [pool]);
  const players = useMemo(() => searchPlayers(q, index, 8).map((r) => byId.get(r.id)!).filter(Boolean), [q, index, byId]);
  const tools = useMemo(() => searchTools(q), [q]);
  const team = useMemo(() => {
    const t = normName(q).toUpperCase();
    if (t.length < 2 || t.length > 3) return [];
    return (pool?.players ?? []).filter((p) => p.team === t && p.pos !== "K").sort((a, b) => b.value - a.value).slice(0, 6);
  }, [q, pool]);
  const looksLikeQuestion = QUESTION.test(q.toLowerCase()) || q.trim().split(/\s+/).length >= 4;

  const ask = (text: string) => {
    if (!text.trim()) return;
    remember(text.trim());
    void navigate({ to: "/lab/ask", search: { q: text.trim() } });
  };
  const pick = (p: LabPlayer) => { remember(p.name); setOpen(p); };

  if (poolLoading || !pool) return <Loading />;
  const nothing = q.trim().length >= 2 && !players.length && !tools.length && !team.length;

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); if (players.length === 1 && !looksLikeQuestion) pick(players[0]!); else ask(q); }} className="sticky top-0 z-10 -mx-3 bg-background/95 px-3 pb-2 backdrop-blur">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Player, team, tool or question" className="h-14 w-full rounded-2xl border border-primary/40 bg-surface-1 pl-11 pr-10 text-base outline-none focus:border-primary" />
          {q && <button type="button" aria-label="Clear" onClick={() => setQ("")} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>}
        </div>
      </form>

      {!q.trim() && (
        <>
          {recent.length > 0 && (
            <Section title="Recent" right={<button type="button" onClick={() => { setRecent([]); localStorage.removeItem(RECENT); }} className="text-[11px] text-muted-foreground">Clear</button>}>
              {recent.map((r) => <Row key={r} icon={<Clock className="h-4 w-4 text-muted-foreground" />} onClick={() => setQ(r)}>{r}</Row>)}
            </Section>
          )}
          <Section title="Try asking">
            {[...ASK_EXAMPLES, "Bijan handcuff", "Who's on bye week 9?", "Chase floor and ceiling"].map((ex) => <Row key={ex} icon={<MessageCircleQuestion className="h-4 w-4 text-primary" />} onClick={() => ask(ex)}>{ex}</Row>)}
          </Section>
        </>
      )}

      {q.trim() && looksLikeQuestion && (
        <button type="button" onClick={() => ask(q)} className="mb-3 flex w-full items-center gap-3 rounded-2xl bg-primary px-3 py-3 text-left text-primary-foreground">
          <MessageCircleQuestion className="h-5 w-5 shrink-0" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">Ask: “{q.trim()}”</span><ArrowRight className="h-4 w-4" />
        </button>
      )}

      {players.length > 0 && (
        <Section title="Players">
          {players.map((p) => (
            <button key={p.id} type="button" onClick={() => pick(p)} className="flex min-h-14 w-full items-center gap-3 border-b border-border py-2 text-left last:border-0">
              {p.headshot ? <img src={p.headshot} alt="" className="h-10 w-10 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold">{p.pos}</span>}
              <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm font-semibold">{p.name}<InjuryTag injury={p.injury} /></span><span className="block text-[11px] text-muted-foreground">{p.pos} · {p.team || "FA"} · {p.opp ? `vs ${p.opp}` : "bye"}</span></span>
              <span className="text-right"><span className="block font-display text-lg leading-none tabular-nums">{p.week}</span><span className="text-[9px] uppercase text-muted-foreground">this week</span></span>
            </button>
          ))}
        </Section>
      )}

      {team.length > 0 && (
        <Section title={`${normName(q).toUpperCase()} players`}>
          {team.map((p) => <Row key={p.id} icon={<span className="w-7 text-[10px] font-bold text-muted-foreground">{p.pos}</span>} onClick={() => pick(p)} right={<span className="font-display tabular-nums">{p.week}</span>}>{p.name}</Row>)}
        </Section>
      )}

      {tools.length > 0 && (
        <Section title="Tools">
          {tools.map((t) => (
            <Link key={t.key} to={t.to} onClick={() => remember(t.label)} className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary"><t.icon className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{t.label}</span><span className="text-[11px] text-muted-foreground">{t.blurb}</span></span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </Section>
      )}

      {nothing && !looksLikeQuestion && (
        <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No match for “{q.trim()}”. Try a last name (“Nacua”), a team (“DET”), a tool (“handcuffs”) or ask a full question.
        </div>
      )}

      <PlayerCard player={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-3 rounded-2xl border border-border bg-surface-1 px-3 py-2">
      <div className="mb-1 flex items-center justify-between"><h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>{right}</div>
      {children}
    </section>
  );
}

function Row({ icon, children, onClick, right }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; right?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-3 border-b border-border py-1.5 text-left text-sm last:border-0">
      {icon}<span className="min-w-0 flex-1 truncate">{children}</span>{right}
    </button>
  );
}

function PlayerCard({ player: p, onClose }: { player: LabPlayer | null; onClose: () => void }) {
  const { pool } = useLab();
  const intel = useLabIntel().data ?? null;
  const ros = useMemo(() => (pool ? new Map(B.rosRanks(pool.players).map((r) => [r.player.id, r.rank])) : new Map<string, number>()), [pool]);
  const ranks = useMemo(() => B.matchupRanks(intel), [intel]);
  if (!p) return null;
  const r = B.outcomeRange(p);
  const u = B.usageSummary(intel?.usage[p.id]);
  const mr = p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null;
  return (
    <Sheet open={Boolean(p)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto rounded-t-2xl bg-background pb-[max(1.5rem,var(--safe-bottom))]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-3 text-left">
            {p.headshot ? <img src={p.headshot} alt="" className="h-14 w-14 rounded-full bg-surface-2 object-cover" /> : null}
            <span><span className="block font-display text-xl uppercase leading-none">{p.name}</span><span className="text-xs font-normal text-muted-foreground">{p.pos} · {p.team || "FA"} · {p.opp ? `vs ${p.opp}` : "bye"} {p.injury ? `· ${p.injury}` : ""}</span></span>
          </SheetTitle>
        </SheetHeader>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <BigStat label="Floor" value={B.dash(r.floor)} />
          <BigStat label="Projection" value={r.median} tone="accent" />
          <BigStat label="Ceiling" value={B.dash(r.ceiling)} tone="good" />
          <BigStat label="Matchup" value={mr ? `#${mr}` : "—"} />
          <BigStat label={p.pos === "RB" ? "Carry share" : "Target share"} value={B.dash(p.pos === "RB" ? u.carShare : u.tgtShare, "%")} />
          <BigStat label="ROS rank" value={ros.get(p.id) ? `#${ros.get(p.id)}` : "—"} />
        </div>
        <p className="mt-3 text-sm">{B.startReason(p, u, mr)}</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Link to="/lab/trade" search={{ give: undefined, get: p.id }} className="flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">Trade</Link>
          <Link to="/lab/start-sit" search={{ ids: p.id }} className="flex h-11 items-center justify-center rounded-xl border border-border text-sm font-semibold">Start/Sit</Link>
          <Link to="/lab/range" search={{ player: p.id }} className="flex h-11 items-center justify-center rounded-xl border border-border text-sm font-semibold">Range</Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
