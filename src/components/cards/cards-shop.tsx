import { TopPulls } from "./top-pulls";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, Coins, Flame, Gift, HelpCircle, Loader2, Search, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cardIntroQuery, cardsHomeQuery, dropsQuery, myClaimsQuery } from "@/lib/cards-queries";
import { buyPlayerCard } from "@/lib/cards.functions";
import { CARD_PRICE, CARD_SPORT_LABEL, cardSeason, isCardSport, type CardSport } from "@/lib/cards";
import { searchScores } from "@/lib/scores-search.functions";
import { PlayerCardArt } from "./card-art-view";
import { DropCard } from "./drop-card";
import { openCardsIntro } from "./cards-intro";
import { PackReadyStrip } from "./pack-ready-strip";
import { useConfirm } from "./confirm-sheet";
import { LoadingLine } from "@/components/loading";
import { haptic } from "@/lib/haptics";
import { useNewCardCelebration } from "@/components/cards/card-celebrations";

export function CollectRow({ sport, athleteId, name, team, position, detail, owned, free, balance, image, jersey = "" }: {
  image?: string | undefined;
  jersey?: string;
  sport: CardSport;
  athleteId: string;
  name: string;
  team: string;
  position: string;
  detail: string;
  owned: boolean;
  free: boolean;
  balance: number;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const price = CARD_PRICE[sport];
  const [confirmNode, confirm] = useConfirm();
  const [bought, setBought] = useState(false);
  useNewCardCelebration(sport, athleteId, bought);
  const buy = useMutation({
    mutationFn: () => buyPlayerCard({ data: { sport, athleteId } }),
    onSuccess: (r) => {
      setBought(true);
      haptic("success"); toast.success(r.free ? `Your free card: ${name}, mint #${r.mint}.` : `${name} is yours — mint #${r.mint}.`);
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
      void qc.invalidateQueries({ queryKey: ["bank"] });
      void qc.invalidateQueries({ queryKey: ["launch"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <li className="flex items-center gap-3 py-2">
      <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: athleteId }} search={{ date: undefined }} className="w-12 shrink-0">
        {image ? (
          <img decoding="async" src={image} alt="" loading="lazy" className="h-12 w-12 rounded-full border border-border bg-surface-2 object-cover object-top" />
        ) : (
          <PlayerCardArt width={48} interactive={false} spec={{ sport, name, position, team, jersey, tier: "base", progress: 0, xp: 0, mint: 1, minted: 1, season: cardSeason(sport, new Date()), games: 0, bestScore: 0, moments: [] }} />
        )}
      </Link>
      <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: athleteId }} search={{ date: undefined }} className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold">{name}</p>
        <p className="truncate text-[11px] text-muted-foreground">{[CARD_SPORT_LABEL[sport], position, team].filter(Boolean).join(" · ")}{detail ? ` · ${detail}` : ""}</p>
      </Link>
      {owned ? (
        <span className="flex h-8 shrink-0 items-center gap-1 rounded-md bg-muted px-2.5 text-[11px] font-semibold text-muted-foreground"><Check className="h-3.5 w-3.5" /> Owned</span>
      ) : !user ? null : (
        <Button
          type="button"
          size="sm"
          className="h-8 shrink-0"
          disabled={buy.isPending || (!free && balance < price)}
          onClick={async () => {
            const ok = await confirm({
              title: free ? `Collect ${name} free?` : `Collect ${name}?`,
              body: free ? "This uses one of your free Player Cards. It starts earning BB Points from his next game." : `${price.toLocaleString()} BB Points. It starts earning BB Points from his next game.`,
              confirm: free ? "Collect free" : `Collect · ${price.toLocaleString()}`,
            });
            if (ok) buy.mutate();
          }}
        >
          {free ? <><Gift className="h-3.5 w-3.5" /> Free</> : <><Coins className="h-3.5 w-3.5" /> {price}</>}
        </Button>
      )}
      {confirmNode}
    </li>
  );
}

function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Find any NFL or NBA player and collect him without leaving the Shop. */
export function CardPlayerSearch({ free, balance, owns }: { free: boolean; balance: number; owns: Set<string> }) {
  const [term, setTerm] = useState("");
  const q = useDebounced(term.trim());
  const search = useQuery({
    queryKey: ["cards", "search", q],
    queryFn: () => searchScores({ data: { q } }),
    enabled: q.length >= 2,
    staleTime: 5 * 60_000,
  });
  const hits = (search.data?.hits ?? []).filter((h) => h.kind === "player" && isCardSport(h.sport));
  return (
    <section className="space-y-2">
      <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
        <Search className="h-4 w-4 shrink-0" />
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search any NFL or NBA player"
          aria-label="Search players to collect"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
        {term && <button type="button" aria-label="Clear search" onClick={() => setTerm("")} className="rounded p-1"><X className="h-4 w-4" /></button>}
      </label>
      {q.length >= 2 && (
        search.isLoading ? (
          <p className="flex items-center gap-2 px-1 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…</p>
        ) : hits.length === 0 ? (
          <p className="px-1 text-[12px] text-muted-foreground">No NFL or NBA players match "{q}".</p>
        ) : (
          <ul className="divide-y divide-border/60 rounded-xl border border-border bg-surface-2/50 px-3">
            {hits.slice(0, 10).map((h) => (
              <CollectRow key={`${h.sport}:${h.id}`} sport={h.sport as CardSport} athleteId={h.id} name={h.name} team="" position=""
                detail={h.subtitle} image={h.image || undefined} owned={owns.has(`${h.sport}:${h.id}`)} free={free} balance={balance} />
            ))}
          </ul>
        )
      )}
    </section>
  );
}

/** Shop → Cards: free first card, hot players from recent games, most collected. */
/** Header for the Players tab inside Cards. */
function PlayersIntro({ free, freeCards }: { free: boolean; freeCards: number }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
      <div className="flex items-center gap-3">
        <div className="relative h-24 w-24 shrink-0">
          <div className="absolute left-0 top-1 w-14 -rotate-6"><PlayerCardArt width={56} interactive={false} spec={{ sport: "nfl", name: "Your Player", position: "WR", team: "", jersey: "1", tier: "diamond", progress: 0.6, xp: 0, mint: 27, minted: 300, season: "2026", games: 0, bestScore: 0, moments: [], teamColor: "#fb4f14" }} /></div>
          <div className="absolute right-0 top-0 w-14 rotate-6"><PlayerCardArt width={56} interactive={false} spec={{ sport: "nba", name: "Any Player", position: "SF", team: "", jersey: "23", tier: "goat", progress: 1, xp: 0, mint: 4, minted: 900, season: "2026", games: 0, bestScore: 0, moments: [], teamColor: "#552583" }} /></div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl uppercase leading-none">Get a player</p>
          <p className="mt-1 text-[12px] leading-snug text-muted-foreground">His Player Card is yours forever, with your mint number. It earns BB Points from every game he plays and earns more as it levels up. {CARD_PRICE.nfl} NFL · {CARD_PRICE.nba} NBA.</p>
          {free && <p className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-primary"><Gift className="h-3.5 w-3.5" /> {freeCards > 1 ? `${freeCards} free cards left — pick anyone` : "1 free card left — pick anyone"}</p>}
        </div>
      </div>
    </section>
  );
}

export function CardsShop({ balance, inCards = false }: { balance: number; inCards?: boolean }) {
  const { user } = useAuth();
  const home = useQuery(cardsHomeQuery());
  const claims = useQuery({ ...myClaimsQuery(), enabled: Boolean(user) });
  const intro = useQuery({ ...cardIntroQuery(), enabled: Boolean(user) });
  const owns = new Set<string>(claims.data?.owns ?? []);
  const free = intro.data?.freeAvailable ?? false;
  const data = home.data;

  return (
    <div className="space-y-4">
      <PackReadyStrip />
      {inCards ? <PlayersIntro free={Boolean(user && free)} freeCards={intro.data?.freeCards ?? (free ? 1 : 0)} /> : (
      <section className="overflow-hidden rounded-2xl border border-primary/40 bg-surface-2 p-3">
        <div className="flex items-center gap-3">
          <div className="relative h-24 w-24 shrink-0">
            <div className="absolute left-0 top-1 w-14 -rotate-6"><PlayerCardArt width={56} interactive={false} spec={{ sport: "nfl", name: "Your Player", position: "WR", team: "", jersey: "1", tier: "gold", progress: 0.6, xp: 0, mint: 27, minted: 300, season: "2026", games: 0, bestScore: 0, moments: [] }} /></div>
            <div className="absolute right-0 top-0 w-14 rotate-6"><PlayerCardArt width={56} interactive={false} spec={{ sport: "nba", name: "Any Player", position: "SF", team: "", jersey: "23", tier: "goat", progress: 1, xp: 0, mint: 4, minted: 900, season: "2026", games: 0, bestScore: 0, moments: [] }} /></div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl uppercase leading-none">Player Cards</p>
            <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
              Collect any player. His card levels up from his real games and every Set Card of him you pull from packs. {CARD_PRICE.nfl} pts NFL · {CARD_PRICE.nba} pts NBA.
            </p>
            {user && free && <p className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-primary"><Gift className="h-3.5 w-3.5" /> You have a free card to use</p>}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button asChild size="sm"><Link to="/cards" search={{ view: "packs", u: undefined }}>Open packs</Link></Button>
          <Button asChild variant="secondary" size="sm"><Link to="/cards" search={{ view: "locker", u: undefined }}>My Locker</Link></Button>
          <Button type="button" variant="secondary" size="sm" onClick={openCardsIntro}><HelpCircle className="h-3.5 w-3.5" /> How</Button>
        </div>
      </section>
      )}

      <CardPlayerSearch free={free} balance={balance} owns={owns} />

      {home.isLoading && <LoadingLine className="py-6 text-center text-sm text-muted-foreground">Loading players…</LoadingLine>}

      {(data?.hot?.length ?? 0) > 0 && data && (
        <section>
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><Flame className="h-3.5 w-3.5 text-primary" /> Hot from the last few days</h2>
          <ul className="divide-y divide-border/60">
            {data.hot.slice(0, 12).map((p) => (
              <CollectRow key={`${p.sport}:${p.athleteId}`} sport={p.sport} athleteId={p.athleteId} name={p.name} team={p.team} position={p.position}
                jersey={p.jersey} detail={`BB ${p.bbScore.toFixed(1)}`} owned={owns.has(`${p.sport}:${p.athleteId}`)} free={free} balance={balance} />
            ))}
          </ul>
        </section>
      )}

      <TopPulls compact />

      {(data?.top?.length ?? 0) > 0 && data && (
        <section>
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><TrendingUp className="h-3.5 w-3.5 text-primary" /> Top players</h2>
          <ul className="divide-y divide-border/60">
            {data.top.map((p) => (
              <CollectRow key={`${p.sport}:${p.athleteId}`} sport={p.sport} athleteId={p.athleteId} name={p.name} team={p.team} position={p.position}
                jersey={p.jersey} detail={p.detail} owned={owns.has(`${p.sport}:${p.athleteId}`)} free={free} balance={balance} />
            ))}
          </ul>
        </section>
      )}

      {(data?.recent?.length ?? 0) > 0 && data && (
        <section>
          <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Just minted</h2>
          <div className="-mx-3 mt-1 flex gap-2 overflow-x-auto px-3 pb-1 text-[11px]">
            {data.recent.map((r, i) => (
              <Link key={`${r.sport}:${r.athleteId}:${i}`} to="/live/player/$sport/$playerId" params={{ sport: r.sport, playerId: r.athleteId }} search={{ date: undefined }}
                className="shrink-0 rounded-full border border-border bg-surface-2 px-2.5 py-1">
                <strong>{r.name}</strong> <span className="text-muted-foreground">#{r.mint}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Shop → Moments: open drops. */
export function MomentsShop() {
  const q = useQuery(dropsQuery());
  const live = q.data?.live ?? [];
  return (
    <div className="space-y-3">
      <p className="rounded-xl bg-surface-2 p-3 text-[12px] leading-relaxed text-muted-foreground">
        Moment Cards drop after the biggest games of the night. 5 copies, one per person, 24 hours. Card owners get the first hour.
      </p>
      {q.isLoading && <LoadingLine className="py-6 text-center text-sm text-muted-foreground">Loading drops…</LoadingLine>}
      {!q.isLoading && live.length === 0 && <p className="rounded-xl border border-border p-5 text-center text-sm text-muted-foreground">No drops open right now.</p>}
      {live.map((d) => <DropCard key={d.id} drop={d} />)}
      <Button asChild variant="secondary" className="w-full"><Link to="/cards" search={{ view: "drops", u: undefined }}>All drops</Link></Button>
    </div>
  );
}
