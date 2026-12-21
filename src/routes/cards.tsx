import { useMemo, useState } from "react";
import { rememberHere } from "@/lib/growth";
import { binderQuery, packStoreQuery } from "@/lib/packs-queries";
import { hasSavedSignIn } from "@/lib/profile-cache";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, HelpCircle } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { CardsShell } from "@/components/cards/cards-shell";
import { CARD_VIEWS, type CardView } from "@/components/cards/card-views";
import { CardsShop } from "@/components/cards/cards-shop";
import { Button } from "@/components/ui/button";
import { PlayerCardArt, MomentArt, specFromCard, specFromMoment } from "@/components/cards/card-art-view";
import { CardSheet, MomentSheet, SaveImageButton } from "@/components/cards/card-sheet";
import { DropCard } from "@/components/cards/drop-card";
import { openCardsIntro } from "@/components/cards/cards-intro";
import { CardPlayerSearch } from "@/components/cards/cards-shop";
import { myPointsQuery } from "@/components/points-pill";
import { dropsQuery, myLockerQuery, publicLockerQuery } from "@/lib/cards-queries";
import { setLockerSettings, type LockerCard, type OwnedMoment } from "@/lib/cards.functions";
import { lockerImage } from "@/lib/card-art";
import { CARD_SPORT_LABEL, TIER_LABEL, tierIndex, type CardSport } from "@/lib/cards";
import { LoadingLine } from "@/components/loading";
import { useLevelUpWatch } from "@/components/cards/card-celebrations";
import { PacksStore } from "@/components/cards/packs-store";
import { Binder } from "@/components/cards/binder";
import { BinderRankings } from "@/components/cards/binder-rankings";
import { TradeCenter } from "@/components/cards/trades/trade-center";
import { CardsHome } from "@/components/cards/cards-home";
import { Eyebrow, LedPanel } from "@/components/cards/stage-ui";
import { MultChip, PlayerHero, openCardPayGuide } from "@/components/cards/player-hub";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIEWS = CARD_VIEWS;
type View = CardView;

export const Route = createFileRoute("/cards")({
  validateSearch: (search: { view?: string; u?: string }) => ({
    view: (VIEWS as readonly string[]).includes(String(search["view"])) ? (search["view"] as View) : ("packs" as const),
    u: typeof search["u"] === "string" && UUID.test(search["u"]) ? (search["u"] as string) : undefined,
  }),
  // Start the opened view's main read when the link is touched (signed-in views only when a sign-in is saved).
  loaderDeps: ({ search }) => ({ view: search.view, u: search.u }),
  loader: ({ context, deps }) => {
    // A preload only warms data; it must never be able to break the screen (Dec 14, 2026).
    try {
      if (typeof window === "undefined") return;
      const qc = context.queryClient;
      if (deps.u) { void qc.prefetchQuery(publicLockerQuery(deps.u)); return; }
      if (deps.view === "drops" || deps.view === "home") void qc.prefetchQuery(dropsQuery());
      if (!hasSavedSignIn()) return;
      if (deps.view === "packs") void qc.prefetchQuery(packStoreQuery());
      else if (deps.view === "binder") void qc.prefetchQuery(binderQuery());
      else if (deps.view === "locker" || deps.view === "players" || deps.view === "home") void qc.prefetchQuery(myLockerQuery());
    } catch {
      /* the screen loads its own data as usual */
    }
  },
  head: () => ({
    meta: [
      { title: `Cards · Packs, Binder and Trades | ${APP_NAME}` },
      { name: "description", content: "Open a free pack every day. Set Cards from real games level up your Player Cards." },
      { property: "og:title", content: `Player Cards | ${APP_NAME}` },
      { property: "og:description", content: "A free pack every day: 3 Set Cards from real games and a Multiplier. A new set every two weeks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CardsPage,
});

type SortKey = "tier" | "newest" | "mint";

function sortCards(cards: LockerCard[], sort: SortKey) {
  const out = [...cards];
  if (sort === "tier") out.sort((a, b) => tierIndex(b.tier) - tierIndex(a.tier) || b.xp - a.xp);
  else if (sort === "mint") out.sort((a, b) => a.mint - b.mint);
  else out.sort((a, b) => Date.parse(b.acquiredAt) - Date.parse(a.acquiredAt));
  return out;
}

function CardsPage() {
  const { view, u } = Route.useSearch();
  const { user } = useAuth();
  const viewingOther = Boolean(u && u !== user?.id);

  return (
    <CardsShell view={viewingOther ? null : view} tabs={!viewingOther} title={viewingOther ? "Locker" : "Cards"}>
      {viewingOther ? (
        <>
          <OtherSwitch userId={u!} view={view === "binder" ? "binder" : "locker"} />
          {view === "binder" ? <Binder userId={u!} /> : <PublicLocker userId={u!} />}
        </>
      ) : view === "home" ? <CardsHome /> : view === "drops" ? <Drops /> : view === "packs" ? <PacksStore /> : view === "binder" ? <Binder /> : view === "trades" ? <TradeCenter /> : view === "rankings" ? <BinderRankings /> : view === "players" ? <PlayersView /> : <MyLocker />}
    </CardsShell>
  );
}

/** Someone else's Cards: switch between their Locker and Binder. */
function OtherSwitch({ userId, view }: { userId: string; view: "locker" | "binder" }) {
  const tab = (v: "locker" | "binder", label: string) => (
    <Link to="/cards" search={{ view: v, u: userId }} replace className={`h-8 flex-1 rounded-full text-center text-[12px] font-bold uppercase leading-8 tracking-wide ${view === v ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{label}</Link>
  );
  return (
    <div className="mb-3 flex items-center gap-1.5">
      {tab("locker", "Locker")}
      {tab("binder", "Binder")}
      <Link to="/cards" search={{ view: "rankings", u: undefined }} className="h-8 rounded-full bg-surface-2 px-3 text-[12px] font-bold uppercase leading-8 text-muted-foreground">Rankings</Link>
    </div>
  );
}

/** Players: find anyone and collect his Player Card, without leaving Cards. */
function PlayersView() {
  const { user } = useAuth();
  const points = useQuery({ ...myPointsQuery(), enabled: Boolean(user) });
  return <CardsShop balance={points.data?.balance ?? 0} inCards />;
}

function LockerGrid({ cards, onOpen }: { cards: LockerCard[]; onOpen: (c: LockerCard) => void }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 desk:grid-cols-5 desk:gap-4">
      {cards.map((c) => (
        <button key={c.id} type="button" onClick={() => onOpen(c)} className="text-left">
          <PlayerCardArt spec={{ ...specFromCard(c), setCards: c.collection.cards }} width={200} interactive={false} />
          <p className="mt-2 truncate text-center text-[13px] font-bold">{c.name}</p>
          <p className="flex items-center justify-center gap-1 truncate text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {TIER_LABEL[c.tier]} <MultChip tier={c.tier} className="px-1.5 py-0 text-[9px]" />
            {c.lastPay ? <span className="text-primary">+{c.lastPay.amount}</span> : null}
          </p>
        </button>
      ))}
    </div>
  );
}

function MomentsRow({ moments, onOpen }: { moments: OwnedMoment[]; onOpen: (m: OwnedMoment) => void }) {
  if (!moments.length) return null;
  return (
    <section>
      <Eyebrow className="mb-2">Moment Cards · {moments.length}</Eyebrow>
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1">
        {moments.map((m) => (
          <button key={m.id} type="button" onClick={() => onOpen(m)} className="w-64 shrink-0 snap-start text-left">
            <MomentArt spec={specFromMoment(m, m.copyNo)} width={256} interactive={false} />
          </button>
        ))}
      </div>
    </section>
  );
}

function Filters({ sport, setSport, sort, setSort }: { sport: CardSport | "all"; setSport: (s: CardSport | "all") => void; sort: SortKey; setSort: (s: SortKey) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      {(["all", "nfl", "nba"] as const).map((s) => (
        <button key={s} type="button" onClick={() => setSport(s)} className={`h-8 rounded-full px-3.5 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset ${sport === s ? "bg-foreground text-background ring-transparent" : "bg-background/60 text-muted-foreground ring-border/70"}`}>
          {s === "all" ? "All" : CARD_SPORT_LABEL[s]}
        </button>
      ))}
      <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="ml-auto h-8 rounded-full bg-background/60 px-3 text-[11px] font-bold ring-1 ring-inset ring-border/70" aria-label="Sort cards">
        <option value="tier">Best tier</option>
        <option value="newest">Newest</option>
        <option value="mint">Lowest mint</option>
      </select>
    </div>
  );
}

function MyLocker() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const locker = useQuery({ ...myLockerQuery(), enabled: Boolean(user) });
  useLevelUpWatch(locker.data?.cards);
  const points = useQuery({ ...myPointsQuery(), enabled: Boolean(user) });
  const [sport, setSport] = useState<CardSport | "all">("all");
  const [sort, setSort] = useState<SortKey>("tier");
  const [open, setOpen] = useState<LockerCard | null>(null);
  const [moment, setMoment] = useState<OwnedMoment | null>(null);
  const cards = useMemo(() => sortCards((locker.data?.cards ?? []).filter((c) => sport === "all" || c.sport === sport), sort), [locker.data, sport, sort]);

  const visibility = useMutation({
    mutationFn: (lockerPublic: boolean) => setLockerSettings({ data: { lockerPublic } }),
    onSuccess: (_r, lockerPublic) => { toast.success(lockerPublic ? "Your Locker and Binder are public." : "Your Locker and Binder are private. You still show in Binder rankings, but nobody can open them."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!user) {
    return (
      <LedPanel led="var(--primary)" glow className="p-5 text-center">
        <p className="font-display text-2xl uppercase">Collect players</p>
        <p className="mt-1 text-sm text-muted-foreground">Every Player Card earns BB Points from its player's real games. Your first two are free.</p>
        <Button asChild className="mt-3 h-12 w-full rounded-full"><Link to="/login" onClick={rememberHere}>Sign in</Link></Button>
        <Button type="button" variant="ghost" className="mt-1 w-full" onClick={openCardPayGuide}>How Card Pay works</Button>
      </LedPanel>
    );
  }
  if (locker.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening your Locker…</LoadingLine>;
  const data = locker.data;
  if (!data) return <p className="py-10 text-center text-sm text-muted-foreground">Couldn't load your Locker. Pull to refresh.</p>;

  const all = data.cards;
  const best = all.reduce<LockerCard | null>((b, c) => (!b || tierIndex(c.tier) > tierIndex(b.tier) ? c : b), null);
  const top = sortCards(all, "tier").slice(0, 6);
  const freeCards = data.settings.freeCards ?? (data.settings.freeAvailable ? 1 : 0);

  return (
    <div className="space-y-4">
      <PlayerHero cards={all} pay={data.pay} showcase={data.settings.showcase} freeCards={freeCards} onOpen={setOpen} />

      <CardPlayerSearch free={data.settings.freeAvailable} balance={points.data?.balance ?? 0} owns={new Set(all.map((c) => `${c.sport}:${c.athleteId}`))} />

      {all.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-end justify-between">
            <Eyebrow>All your players · {all.length}</Eyebrow>
            <button type="button" onClick={openCardPayGuide} className="text-[11px] font-bold uppercase tracking-wide text-primary">Tiers & pay</button>
          </div>
          <Filters sport={sport} setSport={setSport} sort={sort} setSort={setSort} />
          <LockerGrid cards={cards} onOpen={setOpen} />
        </section>
      )}

      <MomentsRow moments={data.moments} onOpen={setMoment} />

      <LedPanel className="p-3">
        <Eyebrow className="mb-2">Your Locker</Eyebrow>
        <div className="grid grid-cols-2 gap-2 [&_button]:rounded-full">
          <SaveImageButton
            label="Save Locker image"
            make={() => lockerImage(data.owner.name, top.map((c) => specFromCard(c)), { cards: all.length, moments: data.moments.length, top: best?.tier ?? null })}
            filename="my-locker.png"
            title="My Locker"
          />
          <Button type="button" variant="secondary" disabled={visibility.isPending} onClick={() => visibility.mutate(!data.settings.lockerPublic)}>
            {data.settings.lockerPublic ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            {data.settings.lockerPublic ? "Public" : "Private"}
          </Button>
        </div>
        <button type="button" onClick={openCardsIntro} className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-muted-foreground"><HelpCircle className="h-4 w-4" /> How cards work</button>
      </LedPanel>

      <CardSheet card={open} owner={data.owner.name} open={Boolean(open)} onOpenChange={(o) => { if (!o) setOpen(null); }} editable showcase={data.settings.showcase} />
      <MomentSheet moment={moment} copyNo={moment?.copyNo ?? null} open={Boolean(moment)} onOpenChange={(o) => { if (!o) setMoment(null); }} />
    </div>
  );
}

function PublicLocker({ userId }: { userId: string }) {
  const q = useQuery(publicLockerQuery(userId));
  const [sport, setSport] = useState<CardSport | "all">("all");
  const [sort, setSort] = useState<SortKey>("tier");
  const [open, setOpen] = useState<LockerCard | null>(null);
  const [moment, setMoment] = useState<OwnedMoment | null>(null);
  const data = q.data;
  const cards = useMemo(() => (data && data.found && !data.hidden ? sortCards(data.cards.filter((c) => sport === "all" || c.sport === sport), sort) : []), [data, sport, sort]);

  if (q.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening Locker…</LoadingLine>;
  if (!data || !data.found) return <p className="py-10 text-center text-sm text-muted-foreground">This Locker doesn't exist.</p>;
  if (data.hidden) return <p className="py-10 text-center text-sm text-muted-foreground">{data.owner.name} keeps their Locker private.</p>;

  return (
    <div className="space-y-4">
      <LedPanel led="var(--primary)" className="p-3">
        <p className="font-display text-[28px] uppercase leading-none">{data.owner.name}'s Locker</p>
        <p className="mt-1 text-[12px] text-muted-foreground">{data.cards.length} cards · {data.moments.length} Moment Cards</p>
      </LedPanel>
      {data.cards.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No cards yet.</p>
      ) : (
        <>
          <Filters sport={sport} setSport={setSport} sort={sort} setSort={setSort} />
          <LockerGrid cards={cards} onOpen={setOpen} />
        </>
      )}
      <MomentsRow moments={data.moments} onOpen={setMoment} />
      <CardSheet card={open} owner={data.owner.name} open={Boolean(open)} onOpenChange={(o) => { if (!o) setOpen(null); }} />
      <MomentSheet moment={moment} copyNo={moment?.copyNo ?? null} open={Boolean(moment)} onOpenChange={(o) => { if (!o) setMoment(null); }} />
    </div>
  );
}

function Drops() {
  const q = useQuery(dropsQuery());
  const live = q.data?.live ?? [];
  const past = q.data?.past ?? [];
  return (
    <div className="space-y-4">
      <details className="group rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 px-3 py-2.5 ring-1 ring-inset ring-border/70">
        <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-bold">How Moment drops work <span className="text-[11px] font-semibold text-primary group-open:hidden">Show</span></summary>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          A Moment Card drops when a player has one of the biggest games of the night: 10 copies — 5 to claim (one per person, for 24 hours) and 5 hidden in packs.
          Claiming opens an hour after the drop; owners of that player's card get a heads-up.
        </p>
      </details>
      {q.isLoading && <LoadingLine className="py-6 text-center text-sm text-muted-foreground">Loading drops…</LoadingLine>}
      {!q.isLoading && live.length === 0 && (
        <LedPanel led="var(--primary)" glow className="p-4 text-center">
          <div className="pointer-events-none mx-auto mb-3 max-w-[300px] opacity-60">
            <MomentArt interactive={false} width={300} spec={{ sport: "nba", name: "Next Big Night", position: "", team: "", opponent: "", gameDate: new Date().toISOString().slice(0, 10), finalScore: "Tonight?", rarity: "historic", bbScore: 97.5, milestone: "Could be yours", headline: "", statLine: { pts: 50, reb: 10, ast: 10 }, copyNo: null, copies: 10 }} />
          </div>
          <p className="font-display text-xl uppercase">No drops open right now</p>
          <p className="mt-1 text-[12px] text-muted-foreground">Moments drop after the night's games are final — the biggest performances only.</p>
        </LedPanel>
      )}
      {live.map((d) => <DropCard key={d.id} drop={d} />)}
      {past.length > 0 && (
        <section>
          <Eyebrow className="mb-2 mt-2">Recent drops</Eyebrow>
          <div className="space-y-3">{past.map((d) => <DropCard key={d.id} drop={d} compact />)}</div>
        </section>
      )}
    </div>
  );
}
