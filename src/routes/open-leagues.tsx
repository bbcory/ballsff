import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { askConfirm } from "@/components/confirm-host";
import { useAuth } from "@/lib/auth";
import { joinOpenLeague, openLeaguesQuery } from "@/lib/growth.functions";
import { FANTASY_SPORTS, isFantasySport } from "@/lib/fantasy-sports";

export const Route = createFileRoute("/open-leagues")({
  head: () => ({
    meta: [
      { title: "Open leagues — BB Sports" },
      { name: "description", content: "Fantasy leagues with open teams that anyone can join." },
      { property: "og:title", content: "Open leagues — BB Sports" },
      { property: "og:description", content: "Find a fantasy league with an open team and jump in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OpenLeagues,
});

function OpenLeagues() {
  const { user, ready } = useAuth();
  const q = useQuery({ ...openLeaguesQuery(), enabled: ready && !!user });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const join = async (id: string, name: string) => {
    if (!(await askConfirm({ title: `Join ${name}?`, description: "You'll take one of the open teams. The commissioner can see who joined.", confirmLabel: "Join" }))) return;
    setBusy(id);
    try {
      await joinOpenLeague({ data: { leagueId: id } });
      await qc.invalidateQueries({ queryKey: ["engine", "leagues"] });
      toast.success("You're in.");
      void navigate({ to: "/leagues" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't join."); }
    finally { setBusy(null); }
  };
  const sportName = (s: string) => (isFantasySport(s) ? FANTASY_SPORTS[s].label : s.toUpperCase());
  return (
    <main className="min-h-[100dvh] bg-background px-4 pb-[max(2rem,var(--safe-bottom))] pt-[max(0.75rem,var(--safe-top))]">
      <header className="flex items-center gap-2">
        <Link to="/leagues" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><ArrowLeft className="h-4 w-4" /></Link>
        <h1 className="font-display text-[32px] uppercase leading-none">Open leagues</h1>
      </header>
      <p className="mt-2 text-[13px] text-muted-foreground">Leagues whose commissioner opened them to anyone. Pick one with a spot and you're in.</p>
      {!user && ready && <p className="panel mt-6 px-4 py-8 text-center text-sm text-muted-foreground">Sign in to join a league.</p>}
      {user && !q.isLoading && (q.data ?? []).length === 0 && (
        <p className="panel mt-6 px-4 py-8 text-center text-sm text-muted-foreground">No open leagues right now. Check back soon, or start your own and invite friends.</p>
      )}
      <div className="mt-4 space-y-2">
        {(q.data ?? []).map((l) => (
          <div key={l.id} className="panel p-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{sportName(l.sport)} · {l.format === "dynasty" ? "Dynasty" : l.format === "keeper" ? "Keeper" : l.format === "knockout" ? "Knockout" : "Redraft"} · {l.scoring.toUpperCase()}</p>
                <p className="truncate text-[15px] font-bold">{l.name}</p>
                {l.note && <p className="mt-0.5 text-[12px] text-muted-foreground">{l.note}</p>}
                <p className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{l.openTeams} of {l.teams} open</span>
                  {l.draftAt && <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />Draft {new Date(l.draftAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>}
                </p>
              </div>
              <Button size="sm" disabled={busy !== null} onClick={() => void join(l.id, l.name)}>{busy === l.id ? "Joining…" : "Join"}</Button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
