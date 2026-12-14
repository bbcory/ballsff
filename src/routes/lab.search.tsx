import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock, MessageCircleQuestion, Search, X } from "lucide-react";

import { useLab } from "@/components/lab/lab-context";
import { InjuryTag, LAB_MORE, Loading } from "@/components/lab/lab-ui";
import { searchTools } from "@/components/lab/lab-tools";
import { LAB_WORKSPACES, workspaceTools } from "@/components/lab/lab-workspaces";
import { useBallerOn } from "@/components/baller/use-baller-on";
import { ASK_EXAMPLES, buildNameIndex, normName, searchPlayers } from "@/lib/lab-ask";
import type { LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/search")({
  head: () => ({
    meta: [
      { title: "Find — Lab | BB Sports" },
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

  const baller = useBallerOn();
  // Questions go to Big Baller (the Lab's front door); the old instant answers only when he's switched off.
  const ask = (text: string) => {
    if (!text.trim()) return;
    remember(text.trim());
    if (baller) void navigate({ to: "/baller", search: { q: text.trim(), go: "1" } });
    else void navigate({ to: "/lab/ask", search: { q: text.trim() } });
  };
  // A player opens his full Lab page (every number in one place).
  const pick = (p: LabPlayer) => { remember(p.name); void navigate({ to: "/lab/player/$id", params: { id: p.id } }); };

  if (poolLoading || !pool) return <Loading />;
  const nothing = q.trim().length >= 2 && !players.length && !tools.length && !team.length;

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); if (players.length === 1 && !looksLikeQuestion) pick(players[0]!); else ask(q); }} className="sticky top-0 z-10 -mx-3 bg-background/95 px-3 pb-2 backdrop-blur">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-lab" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Player, team, tool or question" className="h-12 w-full rounded-[10px] border border-border bg-surface-1 pl-11 pr-10 text-base outline-none focus:border-primary" />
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
          <Section title="Every tool, by decision">
            <div className="grid gap-x-4 gap-y-3 py-1 sm:grid-cols-2">
              {LAB_WORKSPACES.map((w) => (
                <div key={w.key}>
                  <p className="mb-1 flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-lab"><w.icon className="h-3.5 w-3.5" />{w.label}</p>
                  <div className="flex flex-wrap gap-1">
                    {workspaceTools(w).map((t) => <Link key={t.key} to={t.to as never} onClick={() => remember(t.label)} className="flex min-h-9 items-center rounded-md border border-border px-2.5 text-[12px] font-semibold">{t.label}</Link>)}
                  </div>
                </div>
              ))}
            </div>
          </Section>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {LAB_MORE.map((m) => (
              <Link key={m.to} to={m.to as never} className="desk-panel flex min-h-12 items-center gap-2 px-3">
                <m.icon className="h-4 w-4 shrink-0 text-lab" />
                <span className="min-w-0"><span className="block text-[13px] font-semibold">{m.label}</span><span className="block truncate text-[10.5px] text-muted-foreground">{m.hint}</span></span>
              </Link>
            ))}
          </div>
          <Section title={baller ? "Ask Big Baller" : "Try asking"}>
            {[...ASK_EXAMPLES.slice(0, 3), "Who's on bye week 9?"].map((ex) => <Row key={ex} icon={<MessageCircleQuestion className="h-4 w-4 text-lab" />} onClick={() => ask(ex)}>{ex}</Row>)}
          </Section>
        </>
      )}

      {q.trim() && looksLikeQuestion && (
        <button type="button" onClick={() => ask(q)} className="desk-panel mb-3 flex w-full items-center gap-3 border-l-[3px] border-l-lab px-3 py-3 text-left">
          <MessageCircleQuestion className="h-5 w-5 shrink-0 text-lab" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{baller ? "Ask Big Baller" : "Ask"}: “{q.trim()}”</span><ArrowRight className="h-4 w-4 text-muted-foreground" />
        </button>
      )}

      {players.length > 0 && (
        <Section title="Players">
          {players.map((p) => (
            <button key={p.id} type="button" onClick={() => pick(p)} className="flex min-h-14 w-full items-center gap-3 border-b border-border py-2 text-left last:border-0">
              {p.headshot ? <img loading="lazy" decoding="async" src={p.headshot} alt="" className="h-10 w-10 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold">{p.pos}</span>}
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

    </div>
  );
}

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="desk-panel mb-3 px-3 py-2">
      <div className="desk-head mb-1"><h2 className="desk-kicker">{title}</h2><span className="desk-rule" aria-hidden="true" />{right}</div>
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
