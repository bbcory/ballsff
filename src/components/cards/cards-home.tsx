/**
 * Cards → Home (Cards 3.0 section preview). What's waiting for you today in one
 * screen: the free pack, a live Moment drop, your Showcase, and the things that
 * need you (trade offers, your rank). Reads the same queries the other Cards
 * screens use; it adds no data of its own.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronRight, Gem, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import type { PackArtSpec } from "@/lib/card-art";
import { tierIndex } from "@/lib/cards";
import { dropsQuery, myLockerQuery } from "@/lib/cards-queries";
import { tradeBadgeQuery } from "@/lib/card-trades-queries";
import { packBadgeQuery } from "@/lib/packs-queries";
import { PlayerCardArt, specFromCard } from "./card-art-view";
import { PackArt } from "./set-card-art";
import { LaunchClaimBanner } from "@/components/launch/launch-popup";

export function CardsHome() {
  const { user } = useAuth();
  const on = Boolean(user);
  const badge = useQuery({ ...packBadgeQuery(), enabled: on });
  const locker = useQuery({ ...myLockerQuery(), enabled: on });
  const trades = useQuery({ ...tradeBadgeQuery(), enabled: on });
  const drops = useQuery(dropsQuery());

  if (!user) {
    return (
      <div className="rounded-2xl border border-border bg-surface-2 p-5 text-center">
        <p className="font-display text-2xl uppercase">Collect players</p>
        <p className="mt-1 text-sm text-muted-foreground">A free pack every day. Cards level up from real games.</p>
        <Button asChild className="mt-3"><Link to="/login">Sign in</Link></Button>
      </div>
    );
  }

  const set = badge.data?.set ?? null;
  const ready = Boolean(badge.data?.ready);
  const pack: PackArtSpec | null = set ? { design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, tagline: set.tagline, sport: "nfl", kind: "nfl_off" } : null;
  const live = drops.data?.live ?? [];
  const cards = locker.data?.cards ?? [];
  const pinned = (locker.data?.settings.showcase ?? []).map((id) => cards.find((c) => c.id === id)).filter((c): c is (typeof cards)[number] => Boolean(c));
  const shelf = (pinned.length ? pinned : [...cards].sort((a, b) => tierIndex(b.tier) - tierIndex(a.tier) || b.xp - a.xp)).slice(0, 3);
  const incoming = trades.data?.incoming ?? 0;
  const color = set?.color ?? "var(--primary)";

  return (
    <div className="space-y-3">
      <LaunchClaimBanner />
      {/* Today's pack, on the table. */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(70% 80% at 50% 0%, color-mix(in oklab, ${color} 26%, transparent), transparent 70%)` }} />
        <div className="relative flex items-center gap-3 p-3">
          <div className="w-[104px] shrink-0 -rotate-6">
            {pack ? <PackArt spec={pack} width={104} interactive={false} /> : <div className="aspect-[10/16] w-full rounded-lg bg-surface-2" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color }}>{set ? `Set ${String(set.number).padStart(2, "0")} · ${set.name}` : "Packs"}</p>
            <p className="font-display text-3xl uppercase leading-none">{set ? (ready ? "Free pack ready" : "Free pack opened") : "No set is live"}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">{set ? (ready ? "Three Set Cards and a Multiplier, on the house." : "Come back tomorrow for the next one. More packs are in the store.") : "Packs return with the next set."}</p>
            <Button asChild className="mt-2.5 w-full"><Link to="/cards" search={{ view: "packs", u: undefined }}>{ready ? "Rip today's pack" : "Go to packs"}</Link></Button>
          </div>
        </div>
      </section>

      {live.length > 0 && (
        <Link to="/cards" search={{ view: "drops", u: undefined }} className="flex items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-3">
          <Gem className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Moment drop · live</span>
            <span className="block font-display text-xl uppercase leading-none">{live.length === 1 ? "A Moment is open to claim" : `${live.length} Moments are open to claim`}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}

      <section className="rounded-2xl border border-border bg-surface-1 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{pinned.length ? "Your Showcase" : "Your best cards"}</h2>
          <Link to="/cards" search={{ view: "locker", u: undefined }} className="flex items-center text-[11px] font-semibold uppercase tracking-wide text-primary">Collection <ChevronRight className="h-3.5 w-3.5" /></Link>
        </div>
        {shelf.length ? (
          <div className="mt-2 grid grid-cols-3 gap-2.5">
            {shelf.map((c) => (
              <Link key={c.id} to="/cards" search={{ view: "locker", u: undefined }} className="block">
                <PlayerCardArt spec={specFromCard(c)} width={120} interactive={false} />
                <p className="mt-1 truncate text-center text-[11px] font-semibold">{c.name}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-2 rounded-xl bg-surface-2 p-3 text-center">
            <p className="text-sm text-muted-foreground">No Player Cards yet. Your first one is free.</p>
            <Button asChild variant="secondary" className="mt-2"><Link to="/cards" search={{ view: "players", u: undefined }}>Pick a player</Link></Button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Link to="/cards" search={{ view: "trades", u: undefined }} className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface-1 p-3">
          <ArrowLeftRight className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block font-display text-xl uppercase leading-none">{incoming > 0 ? `${incoming} offer${incoming === 1 ? "" : "s"}` : "Trades"}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{incoming > 0 ? "Waiting on you" : "Trade Set Cards and Moments"}</span>
          </span>
        </Link>
        <Link to="/cards" search={{ view: "rankings", u: undefined }} className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface-1 p-3">
          <Trophy className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block font-display text-xl uppercase leading-none">Rankings</span>
            <span className="block truncate text-[11px] text-muted-foreground">Best binders in the app</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
