import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronRight, Clock, Search, Sparkles, Tv, Users } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, SPORT_LONG_NAMES, type SportKey } from "@/lib/sports-config";
import { boldRuns, loadSportGuide, type GuideSection, type SportGuide } from "@/lib/sport-guides";
import { LiveShell } from "@/components/live/live-shell";
import { GuideVisualView } from "@/components/live/guide-visuals";

const guideQuery = (sport: SportKey) => ({
  queryKey: ["sport-guide", sport] as const,
  queryFn: () => loadSportGuide(sport),
  staleTime: Infinity,
});

export const Route = createFileRoute("/live/guide/$sport")({
  loader: ({ context, params }) => {
    const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
    return context.queryClient.ensureQueryData(guideQuery(sport));
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} | ${APP_NAME}` : `How it works | ${APP_NAME}`;
    const description = loaderData?.tagline ?? "The rules of the game, explained like a friend would.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: GuidePage,
});

function Para({ text }: { text: string }) {
  return (
    <p className="text-[14px] leading-relaxed">
      {boldRuns(text).map((r, i) => (r.bold ? <strong key={i} className="font-semibold">{r.text}</strong> : <span key={i}>{r.text}</span>))}
    </p>
  );
}

function SectionView({ s, n }: { s: GuideSection; n: number }) {
  return (
    <section id={s.id} className="scroll-mt-20 border-b border-border py-5 last:border-0">
      <h2 className="mb-2 flex items-baseline gap-2 font-display text-xl uppercase tracking-tight">
        <span className="text-sm text-primary tabular-nums">{String(n).padStart(2, "0")}</span>
        {s.title}
      </h2>
      <div className="space-y-2.5">
        {s.body.map((p, i) => <Para key={i} text={p} />)}
      </div>
      {s.visual && <GuideVisualView visual={s.visual} />}
      {s.players?.length ? (
        <div className="mt-3 space-y-2">
          {s.players.map((p) => (
            <div key={p.name} className="flex gap-2.5 rounded-xl border border-primary/30 bg-primary/5 p-3">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-[13px] leading-snug">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-primary">Think of</span>
                <b>{p.name}</b> — {p.note}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      {s.inApp && (
        <p className="mt-3 flex gap-2 rounded-xl bg-surface-2 p-3 text-[12px] leading-snug">
          <Tv className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <span><span className="font-bold">In BB Sports:</span> {s.inApp}</span>
        </p>
      )}
    </section>
  );
}

function Glossary({ items }: { items: SportGuide["glossary"] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? items.filter((g) => g.term.toLowerCase().includes(t) || g.plain.toLowerCase().includes(t)) : items;
  }, [items, q]);
  return (
    <section id="glossary" className="scroll-mt-20 py-5">
      <h2 className="mb-2 font-display text-xl uppercase tracking-tight">Words you'll hear</h2>
      {items.length > 6 && (
        <label className="mb-2 flex h-10 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Look up a word" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
      )}
      <dl className="divide-y divide-border rounded-xl border border-border">
        {shown.map((g) => (
          <div key={g.term} className="px-3 py-2">
            <dt className="text-[13px] font-semibold">{g.term}</dt>
            <dd className="text-[13px] text-muted-foreground">{g.plain}</dd>
          </div>
        ))}
        {shown.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Nothing matches "{q}".</p>}
      </dl>
    </section>
  );
}

function GuidePage() {
  const params = Route.useParams();
  const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
  const guide = useQuery(guideQuery(sport));
  const g = guide.data;
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <LiveShell title={`How ${SPORT_LONG_NAMES[sport]} works`} back backSearch={{ sport }}>
      {!g ? (
        <div className="space-y-3 p-4">
          <div className="h-8 w-2/3 animate-pulse rounded bg-surface-2" />
          <div className="h-32 animate-pulse rounded-xl bg-surface-2" />
          <div className="h-48 animate-pulse rounded-xl bg-surface-2" />
        </div>
      ) : (
        <article className="mx-auto max-w-2xl px-4 pb-10">
          <header className="pt-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary"><BookOpen className="h-3.5 w-3.5" /> Sport guide</p>
            <h1 className="mt-1 font-display text-3xl uppercase leading-none tracking-tight">{g.title}</h1>
            <p className="mt-2 text-[15px] text-muted-foreground">{g.tagline}</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="h-3 w-3" /> About {g.minutes} min read</p>
          </header>

          <section className="mt-4 rounded-2xl border border-primary/40 bg-primary/5 p-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary"><Sparkles className="h-3.5 w-3.5" /> The 30-second version</h2>
            <ul className="space-y-1.5">
              {g.quick.map((q, i) => (
                <li key={i} className="flex gap-2 text-[14px] leading-snug">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{boldRuns(q).map((r, j) => (r.bold ? <strong key={j}>{r.text}</strong> : <span key={j}>{r.text}</span>))}</span>
                </li>
              ))}
            </ul>
          </section>

          <nav aria-label="Sections" className="no-scrollbar -mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4">
            {g.sections.map((s) => (
              <button key={s.id} type="button" onClick={() => jump(s.id)} className="h-8 shrink-0 whitespace-nowrap rounded-full border border-border bg-surface-2 px-3 text-[12px] font-semibold">
                {s.title}
              </button>
            ))}
            <button type="button" onClick={() => jump("glossary")} className="h-8 shrink-0 whitespace-nowrap rounded-full border border-border bg-surface-2 px-3 text-[12px] font-semibold">Words</button>
            <button type="button" onClick={() => jump("on-screen")} className="h-8 shrink-0 whitespace-nowrap rounded-full border border-border bg-surface-2 px-3 text-[12px] font-semibold">Our screens</button>
          </nav>

          <div className="mt-2">
            {g.sections.map((s, i) => <SectionView key={s.id} s={s} n={i + 1} />)}
          </div>

          <Glossary items={g.glossary} />

          <section id="on-screen" className="scroll-mt-20 py-5">
            <h2 className="mb-2 font-display text-xl uppercase tracking-tight">Reading our Live screens</h2>
            <dl className="divide-y divide-border rounded-xl border border-border">
              {g.onScreen.map((o) => (
                <div key={o.label} className="flex gap-3 px-3 py-2">
                  <dt className="w-24 shrink-0 font-mono text-[12px] font-bold">{o.label}</dt>
                  <dd className="text-[13px] text-muted-foreground">{o.plain}</dd>
                </div>
              ))}
            </dl>
          </section>

          <Link to="/live" search={{ sport, tab: "scores", date: undefined }} className="mt-2 flex h-12 items-center justify-center gap-1 rounded-xl bg-primary text-sm font-bold text-primary-foreground active:opacity-80">
            See {SPORT_LONG_NAMES[sport]} games <ChevronRight className="h-4 w-4" />
          </Link>
        </article>
      )}
    </LiveShell>
  );
}
