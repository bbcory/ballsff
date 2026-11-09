import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Gift, Sparkles, Trophy } from "lucide-react";

import { BbYearStory } from "@/components/finale/bb-year-story";
import { AwardArt } from "@/components/finale/award-art";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { bbYearQuery, myFinalesQuery } from "@/lib/season-finale.functions";

export const Route = createFileRoute("/wrapped")({
  validateSearch: (s: Record<string, unknown>): { view?: "year" | undefined } => ({ view: s["view"] === "year" ? "year" : undefined }),
  head: () => ({
    meta: [
      { title: "Wrapped — BB Sports" },
      { name: "description", content: "Your fantasy seasons and your year on BB Sports, wrapped up and ready to share." },
      { property: "og:title", content: "Wrapped — BB Sports" },
      { property: "og:description", content: "Your season and your year, wrapped up and ready to share." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WrappedHub,
});

function WrappedHub() {
  const { view } = Route.useSearch();
  const { user, ready, profile, isSiteAdmin } = useAuth();
  const { leagues } = useActiveLeague();
  const finales = useQuery({ ...myFinalesQuery(), enabled: ready && !!user });
  const year = useQuery({ ...bbYearQuery(), enabled: ready && !!user });
  const name = profile?.display_name || profile?.username || "You";

  if (view === "year" && year.data?.open && year.data.data) return <BbYearStory year={year.data.data} name={name} preview={year.data.preview} />;

  const done = new Set((finales.data ?? []).map((f) => f.leagueId));
  const waiting = leagues.filter((l) => !done.has(l.id) && !l.isKnockout && !l.isTest);

  return (
    <main className="min-h-[100dvh] bg-background px-4 pb-[max(2rem,var(--safe-bottom))] pt-[max(0.75rem,var(--safe-top))]">
      <header className="flex items-center gap-2">
        <Link to="/" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><ArrowLeft className="h-4 w-4" /></Link>
        <h1 className="font-display text-[34px] uppercase leading-none">Wrapped</h1>
      </header>

      {!user && ready && <p className="panel mt-6 px-4 py-8 text-center text-sm text-muted-foreground">Sign in to see your Wrapped.</p>}

      {user && (
        <>
          <section className="mt-5">
            {year.data?.open ? (
              <Link to="/wrapped" search={{ view: "year" }} className="relative block overflow-hidden rounded-2xl border border-primary/40 bg-surface px-4 py-5">
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,var(--color-primary)_0%,transparent_60%)] opacity-20" />
                <p className="relative text-[11px] font-extrabold uppercase tracking-[0.25em] text-primary">{year.data.preview ? "Admin preview" : "Now open"}</p>
                <p className="relative mt-1 font-display text-[34px] uppercase leading-[0.95]">Your {year.data.year}<br />on BB Sports</p>
                <p className="relative mt-2 flex items-center gap-1 text-[13px] font-semibold">Points, packs, games you went to and more <ChevronRight className="h-4 w-4" /></p>
              </Link>
            ) : (
              <div className="rounded-2xl border border-border bg-surface px-4 py-5">
                <Gift className="h-6 w-6 text-primary" />
                <p className="mt-2 text-[15px] font-bold">Your {year.data?.year ?? new Date().getFullYear()} on BB Sports</p>
                <p className="mt-1 text-[13px] text-muted-foreground">Opens December 1: your points, packs, best pull, games you went to and Live Picks for the year.</p>
              </div>
            )}
          </section>

          <section className="mt-6">
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">Season Wrapped</h2>
            {(finales.data ?? []).length === 0 && !finales.isLoading && (
              <p className="mt-2 text-[13px] text-muted-foreground">Each league's Wrapped and Awards Night open the moment its championship is decided.</p>
            )}
            <div className="mt-2 space-y-2">
              {(finales.data ?? []).map((f) => (
                <div key={`${f.leagueId}-${f.season}`} className="panel px-3 py-3">
                  <div className="flex items-center gap-2">
                    {f.champion ? <AwardArt awardKey="champion" tier="champion" size={34} /> : <Trophy className="h-5 w-5 text-muted-foreground" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold">{f.leagueName}</p>
                      <p className="text-[11px] text-muted-foreground">{f.season} season{f.champion ? " · You won it all" : ""}</p>
                    </div>
                    {(!f.wrappedSeen || !f.awardsSeen) && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">NEW</span>}
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <Link to="/wrapped/$leagueId" params={{ leagueId: f.leagueId }} className="flex h-10 items-center justify-center gap-1 rounded-lg bg-primary text-[13px] font-bold text-primary-foreground"><Sparkles className="h-4 w-4" />Your Wrapped</Link>
                    <Link to="/awards-night/$leagueId" params={{ leagueId: f.leagueId }} className="flex h-10 items-center justify-center gap-1 rounded-lg border border-border text-[13px] font-semibold"><Trophy className="h-4 w-4" />Awards Night</Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {waiting.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">Still playing</h2>
              <div className="mt-2 divide-y divide-border rounded-xl border border-border">
                {waiting.map((l) => (
                  <div key={l.id} className="flex items-center gap-2 px-3 py-2.5">
                    <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">{l.name}</p>
                    {isSiteAdmin ? (
                      <Link to="/wrapped/$leagueId" params={{ leagueId: l.id }} className="text-[12px] font-semibold text-primary">Preview</Link>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">Opens at the title game</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
