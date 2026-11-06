import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, HelpCircle, ShoppingBag, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIEWS = ["packs", "locker", "binder", "drops"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = { packs: "Packs", locker: "Locker", binder: "Binder", drops: "Moments" };

export const Route = createFileRoute("/cards")({
  validateSearch: (search: { view?: string; u?: string }) => ({
    view: (VIEWS as readonly string[]).includes(String(search["view"])) ? (search["view"] as View) : ("packs" as const),
    u: typeof search["u"] === "string" && UUID.test(search["u"]) ? (search["u"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Cards · Packs, Locker and Binder | ${APP_NAME}` },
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
  const navigate = useNavigate();
  const { user } = useAuth();
  const viewingOther = Boolean(u && u !== user?.id);

  return (
    <LiveShell title={viewingOther ? "Locker" : "Cards"} subtitle={viewingOther ? undefined : "Packs, Player Cards and Set Cards"} back>
      {!viewingOther && (
        <div className="mb-3 flex gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => void navigate({ to: "/cards", search: { view: v, u: undefined }, replace: true })}
              className={`h-8 flex-1 rounded-md ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {VIEW_LABEL[v]}
            </button>
          ))}
        </div>
      )}
      {viewingOther ? <PublicLocker userId={u!} /> : view === "drops" ? <Drops /> : view === "packs" ? <PacksStore /> : view === "binder" ? <Binder /> : <MyLocker />}
    </LiveShell>
  );
}

function LockerGrid({ cards, onOpen }: { cards: LockerCard[]; onOpen: (c: LockerCard) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {cards.map((c) => (
        <button key={c.id} type="button" onClick={() => onOpen(c)} className="text-left">
          <PlayerCardArt spec={{ ...specFromCard(c), setCards: c.collection.cards }} width={200} interactive={false} />
          <p className="mt-1 truncate text-[12px] font-semibold">{c.name}</p>
          <p className="truncate text-[10px] text-muted-foreground">
            {TIER_LABEL[c.tier]} · #{c.mint.toLocaleString()} · {CARD_SPORT_LABEL[c.sport]}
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
      <h2 className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Moment Cards ({moments.length})</h2>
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
        <button key={s} type="button" onClick={() => setSport(s)} className={`h-7 rounded-md px-2.5 text-[11px] font-semibold uppercase ${sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
          {s === "all" ? "All" : CARD_SPORT_LABEL[s]}
        </button>
      ))}
      <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="ml-auto h-7 rounded-md border border-border bg-surface-2 px-2 text-[11px] font-semibold" aria-label="Sort cards">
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
    onSuccess: (_r, lockerPublic) => { toast.success(lockerPublic ? "Your Locker is public." : "Your Locker is private."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!user) {
    return (
      <div className="rounded-2xl border border-border bg-surface-2 p-5 text-center">
        <p className="font-display text-2xl uppercase">Collect players</p>
        <p className="mt-1 text-sm text-muted-foreground">Cards level up from real games. Your first one is free.</p>
        <Button asChild className="mt-3"><Link to="/login">Sign in</Link></Button>
        <Button type="button" variant="ghost" className="mt-1 w-full" onClick={openCardsIntro}>How cards work</Button>
      </div>
    );
  }
  if (locker.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening your Locker…</LoadingLine>;
  const data = locker.data;
  if (!data) return <p className="py-10 text-center text-sm text-muted-foreground">Couldn't load your Locker. Pull to refresh.</p>;

  const all = data.cards;
  const best = all.reduce<LockerCard | null>((b, c) => (!b || tierIndex(c.tier) > tierIndex(b.tier) ? c : b), null);
  const top = sortCards(all, "tier").slice(0, 6);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-surface-2/70 p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display text-2xl uppercase leading-none">{data.owner.name}'s Locker</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {all.length} card{all.length === 1 ? "" : "s"} · {data.moments.length} Moment Card{data.moments.length === 1 ? "" : "s"}
              {best ? ` · best tier ${TIER_LABEL[best.tier]}` : ""}
            </p>
          </div>
          <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 px-2" onClick={openCardsIntro}>
            <HelpCircle className="h-4 w-4" /> How it works
          </Button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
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
      </section>

      <CardPlayerSearch free={data.settings.freeAvailable} balance={points.data?.balance ?? 0} owns={new Set(all.map((c) => `${c.sport}:${c.athleteId}`))} />

      {all.length === 0 ? (
        <section className="rounded-2xl border border-primary/40 bg-surface-2 p-5 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-primary" />
          <p className="mt-2 font-display text-2xl uppercase">{data.settings.freeAvailable ? "Your first card is free" : "Start your collection"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Pick any NFL or NBA player from the shop or their player page.</p>
          <Button asChild className="mt-3"><Link to="/shop" search={{ section: "cards" } as never}><ShoppingBag className="h-4 w-4" /> Browse players</Link></Button>
        </section>
      ) : (
        <>
          <Filters sport={sport} setSport={setSport} sort={sort} setSort={setSort} />
          <LockerGrid cards={cards} onOpen={setOpen} />
        </>
      )}

      <MomentsRow moments={data.moments} onOpen={setMoment} />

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
      <section className="rounded-2xl border border-border bg-surface-2/70 p-3">
        <p className="font-display text-2xl uppercase leading-none">{data.owner.name}'s Locker</p>
        <p className="mt-1 text-[12px] text-muted-foreground">{data.cards.length} cards · {data.moments.length} Moment Cards</p>
      </section>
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
      <p className="rounded-xl bg-surface-2 p-3 text-[12px] leading-relaxed text-muted-foreground">
        A Moment Card drops when a player has one of the biggest games of the night: 10 copies — 5 to claim (one per person, for 24 hours) and 5 hidden in packs.
        Claiming opens an hour after the drop; owners of that player's card get a heads-up.
      </p>
      {q.isLoading && <LoadingLine className="py-6 text-center text-sm text-muted-foreground">Loading drops…</LoadingLine>}
      {!q.isLoading && live.length === 0 && (
        <p className="rounded-xl border border-border p-5 text-center text-sm text-muted-foreground">No drops open right now. They open after the night's games are final.</p>
      )}
      {live.map((d) => <DropCard key={d.id} drop={d} />)}
      {past.length > 0 && (
        <section>
          <h2 className="mb-1.5 mt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Recent drops</h2>
          <div className="space-y-3">{past.map((d) => <DropCard key={d.id} drop={d} compact />)}</div>
        </section>
      )}
    </div>
  );
}
