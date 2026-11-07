import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Sparkles } from "lucide-react";
import { cardShowcaseQuery, myLockerQuery } from "@/lib/cards-queries";
import type { LockerCard } from "@/lib/cards.functions";
import { MATERIALS } from "@/lib/card-materials";
import { TIER_LABEL, tierIndex } from "@/lib/cards";
import { PlayerCardArt, specFromCard } from "./card-art-view";

/**
 * The showcase shelf: up to 3 Player Cards a member pinned (or their best),
 * the top one live and lit, the other two leaning in behind it. Links to the
 * Locker. Shown on a member's page and on your own profile.
 */
export function CardShowcase({ userId, mine = false }: { userId: string; mine?: boolean }) {
  const theirs = useQuery({ ...cardShowcaseQuery(userId), enabled: !mine });
  const locker = useQuery({ ...myLockerQuery(), enabled: mine });
  const data = mine
    ? locker.data
      ? (() => {
          const cards = locker.data.cards as LockerCard[];
          const picked = locker.data.settings.showcase.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as LockerCard[];
          const rest = [...cards].sort((a, b) => b.xp - a.xp).filter((c) => !picked.includes(c));
          return { cards: [...picked, ...rest].slice(0, 3), total: cards.length, moments: locker.data.moments.length };
        })()
      : undefined
    : theirs.data;
  if (!data || data.cards.length === 0) {
    if (!mine) return null;
    return (
      <section className="panel p-4">
        <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Showcase</div>
        <p className="text-xs text-muted-foreground">Pin up to three Player Cards from your Locker and they'll sit here, lit and tiltable, for everyone who opens your profile.</p>
        <Link to="/cards" search={{ view: "locker", u: undefined }} className="mt-2 inline-flex items-center gap-0.5 text-xs font-semibold text-primary">Open my Locker <ChevronRight className="h-3.5 w-3.5" /></Link>
      </section>
    );
  }
  const [hero, ...rest] = data.cards;
  const top = data.cards.reduce((a, b) => (tierIndex(b.tier) > tierIndex(a.tier) ? b : a));
  const glow = MATERIALS[top.tier].glow;
  return (
    <section className="panel overflow-hidden p-4">
      <Link to="/cards" search={{ view: "locker", u: mine ? undefined : userId }} className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Showcase</span>
        <span className="flex items-center gap-0.5 text-xs text-muted-foreground">{data.total} cards · top {TIER_LABEL[top.tier]} <ChevronRight className="h-3.5 w-3.5" /></span>
      </Link>
      <div className="relative mx-auto flex h-[300px] max-w-[360px] items-end justify-center">
        <div aria-hidden className="pointer-events-none absolute inset-x-8 bottom-0 h-24 rounded-full opacity-40 blur-3xl" style={{ background: glow }} />
        {rest[0] && <div className="absolute bottom-2 left-0 w-[128px] origin-bottom -rotate-[9deg] opacity-90"><PlayerCardArt spec={specFromCard(rest[0])} width={128} interactive={false} /></div>}
        {rest[1] && <div className="absolute bottom-2 right-0 w-[128px] origin-bottom rotate-[9deg] opacity-90"><PlayerCardArt spec={specFromCard(rest[1])} width={128} interactive={false} /></div>}
        {hero && <div className="relative z-10 w-[190px]"><PlayerCardArt spec={specFromCard(hero)} width={190} interactive /></div>}
        <div aria-hidden className="pointer-events-none absolute inset-x-4 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-transparent via-foreground/30 to-transparent" />
      </div>
      {mine && <p className="mt-2 text-center text-[11px] text-muted-foreground">Pin or unpin cards from any card's sheet in your Locker.</p>}
    </section>
  );
}
