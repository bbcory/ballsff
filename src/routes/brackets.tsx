import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { bracketEventsQuery } from "@/lib/brackets.functions";
import { EventRow, type BracketItem as Item } from "@/components/brackets/event-row";

export const Route = createFileRoute("/brackets")({
  head: () => ({
    meta: [
      { title: "Brackets — BB Sports" },
      { name: "description", content: "Bracket challenges for every postseason — NFL, NBA, NHL, MLB, the College Football Playoff and March Madness — plus bowl pick'em." },
      { property: "og:title", content: "Brackets — BB Sports" },
      { property: "og:description", content: "Fill out a bracket before the playoffs start and climb the leaderboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BracketsHub,
});

function BracketsHub() {
  const { user, ready } = useAuth();
  const q = useQuery({ ...bracketEventsQuery(), enabled: ready && !!user });
  const list = q.data ?? [];
  const open = list.filter((e) => e.status === "open");
  const live = list.filter((e) => e.status === "locked");
  const done = list.filter((e) => e.status === "final");
  return (
    <main className="min-h-[100dvh] bg-background px-4 pb-[max(2rem,var(--safe-bottom))] pt-[max(0.75rem,var(--safe-top))]">
      <header className="flex items-center gap-2">
        <Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }} aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><ArrowLeft className="h-4 w-4" /></Link>
        <h1 className="font-display text-[34px] uppercase leading-none">Brackets</h1>
      </header>
      <p className="mt-2 text-[13px] text-muted-foreground">Fill one out before the postseason starts. Picks lock at the first game, every right pick scores, and later rounds count more.</p>
      {!user && ready && <p className="panel mt-6 px-4 py-8 text-center text-sm text-muted-foreground">Sign in to play.</p>}
      {user && !q.isLoading && list.length === 0 && (
        <p className="panel mt-6 px-4 py-8 text-center text-sm text-muted-foreground">No brackets are open right now. The next one opens when a postseason field is set — bowl pick'em in December, March Madness on Selection Sunday.</p>
      )}
      <Section title="Open now" items={open} />
      <Section title="Under way" items={live} />
      <Section title="Finished" items={done} />
    </main>
  );
}

function Section({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-6">
      <h2 className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">{title}</h2>
      <div className="mt-2 space-y-2">
        {items.map((e) => <EventRow key={e.slug} e={e} />)}
      </div>
    </section>
  );
}

