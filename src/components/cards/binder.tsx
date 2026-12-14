import { useMemo, useState } from "react";
import { ShareButton } from "@/components/chat/share-button";
import { setCardShare } from "./card-share";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownWideNarrow, Search, Users as UsersIcon, ArrowLeftRight, Bookmark, BookmarkCheck, Heart, Layers, Loader2, Lock, Package, Recycle, Sparkles, Table2, Trophy, X, Zap } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { binderQuery } from "@/lib/packs-queries";
import { myLockerQuery } from "@/lib/cards-queries";
import { applyMultiplier, getUserBinder, removeMultiplier } from "@/lib/packs.functions";
import { binderValue } from "@/lib/binder-value";
import { addToWishlist, lockMomentCard, recycleSetCards, setTradeBlock } from "@/lib/card-trades.functions";
import { collectionMap, copiesByPrint, distinctForValue, keeperCopy, spareCopies } from "@/lib/card-trade";
import { CollectRow } from "./cards-shop";
import { myPointsQuery } from "@/components/points-pill";
import { tierFor } from "@/lib/cards";
import { askConfirm } from "@/components/confirm-host";
import { openTradeBuilder, type PersonLite } from "./trades/trade-ui";
import { binderRankingsQuery } from "./binder-rankings";
import { CARD_SPORT_LABEL, TIER_LABEL, type CardSport } from "@/lib/cards";
import { DUPE_POINTS, FINISH_LABEL, finishRank, multiplierStat, type CardSetInfo } from "@/lib/packs";
import { setCardImage } from "@/lib/card-art";
import type { MultiplierView, SetCardView } from "@/lib/packs.server";
import type { LockerCard } from "@/lib/cards.functions";
import { MultiplierArt, SetCardArt, specFromMultiplier, specFromSetCard } from "./set-card-art";
import { BoxScoreLink, PlayerCardArt, specFromCard } from "./card-art-view";
import { SaveImageButton } from "./save-image-button";
import { openRarityGuide } from "./rarity-guide";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { LoadingLine } from "@/components/loading";

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "card";
}

export function SetCardSheet({ card, open, onOpenChange, owned = true, copies, owner }: {
  card: SetCardView | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  owned?: boolean;
  /** Every copy you own of this card (spares included). */
  copies?: SetCardView[] | undefined;
  /** Someone else's binder: who owns it (for "Offer a trade"). */
  owner?: PersonLite | undefined;
}) {
  const { user: shareUser } = useAuth();
  const [flipped, setFlipped] = useState(false);
  if (!card) return null;
  const spec = specFromSetCard(card);
  const shareOwner = shareUser?.id ?? null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl uppercase tracking-wide">{card.name}</SheetTitle>
        </SheetHeader>
        <div className="mt-2 flex flex-col items-center gap-3">
          <SetCardArt spec={spec} width={300} flipped={flipped} />
          <Button type="button" variant="outline" size="sm" className="h-8 text-[11px] font-bold uppercase" onClick={() => setFlipped((f) => !f)}>{flipped ? "Show the front" : "Flip · the game line"}</Button>
          <button type="button" onClick={() => openRarityGuide(card.finish)} className="text-[12px] font-bold uppercase tracking-widest" style={{ color: card.setColor }}>
            {card.setName} · {card.cardType && card.cardType !== "base" ? `${CARD_TYPE_LABEL[card.cardType]} · ` : ""}{FINISH_LABEL[card.finish]}{card.finish === "black" ? " · 1 of 1" : card.serial && card.printRun ? ` · #${card.serial} of ${card.printRun}` : ""} <span className="ml-1 normal-case tracking-normal text-muted-foreground underline">how rare?</span>
          </button>
          <div className="grid w-full max-w-sm grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-surface-2 p-2"><p className="font-display text-xl">{card.bbScore.toFixed(1)}</p><p className="text-[10px] uppercase text-muted-foreground">BB Score</p></div>
            <div className="rounded-lg bg-surface-2 p-2"><p className="font-display text-xl">+{Math.round(card.xp)}</p><p className="text-[10px] uppercase text-muted-foreground">XP to his card</p></div>
            <div className="rounded-lg bg-surface-2 p-2"><p className="font-display text-xl">{card.stamps.length}</p><p className="text-[10px] uppercase text-muted-foreground">Stamps</p></div>
          </div>
          {owned && <p className="max-w-sm text-center text-[12px] text-muted-foreground">Adds to {card.name}'s Player Card, multiplied by how many of his cards and sets you own.</p>}
          <div className="grid w-full max-w-sm grid-cols-2 gap-2">
            <BoxScoreLink game={{ sport: card.sport, gameId: card.gameId, date: card.gameDate, team: card.team }} label="Open the box score" className="flex h-10 items-center justify-center gap-2 rounded-md bg-secondary text-sm font-medium text-secondary-foreground">
              <Table2 className="h-4 w-4" /> Box score
            </BoxScoreLink>
            <SaveImageButton make={() => setCardImage(spec)} filename={`${slug(card.name)}-${slug(card.setName)}-${card.finish}.png`} title={`${card.name} ${card.setName} card`} />
            <ShareButton label="Send to a chat" className="col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface-1 px-3 text-sm font-semibold text-foreground active:bg-surface-2" share={() => setCardShare(spec, owned ? shareOwner : null)} image={() => setCardImage(spec)} filename={`${slug(card.name)}-${slug(card.setName)}-${card.finish}.png`} />
          </div>
          {owned ? <OwnedCardActions card={card} copies={copies ?? [card]} onDone={() => onOpenChange(false)} /> : <OtherCardActions card={card} owner={owner} onDone={() => onOpenChange(false)} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Your card: lock a Moment in, trade block, trade it, spares to recycle. */
function OwnedCardActions({ card, copies, onDone }: { card: SetCardView; copies: SetCardView[]; onDone: () => void }) {
  const qc = useQueryClient();
  const locker = useQuery(myLockerQuery());
  const refresh = () => void qc.invalidateQueries({ queryKey: ["cards"] });
  const list = copies.length ? copies : [card];
  const keeper = keeperCopy(list);
  const spares = spareCopies(list);
  const locked = list.find((c) => c.locked) ?? null;
  const isMoment = card.finish === "moment";
  const hasPlayerCard = (locker.data?.cards ?? []).some((c) => c.sport === card.sport && c.athleteId === card.athleteId);
  // The copy you'd trade: a spare first, else the card itself (never a locked one).
  const tradeCopy = spares[0] ?? (keeper.locked ? null : keeper);

  const lock = useMutation({
    mutationFn: (cardId: string) => lockMomentCard({ data: { cardId } }),
    onSuccess: () => { toast.success(`Locked onto ${card.name}'s Player Card for good.`); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const block = useMutation({
    mutationFn: (v: { ids: string[]; on: boolean }) => setTradeBlock({ data: { cardIds: v.ids, on: v.on } }),
    onSuccess: (_r, v) => { toast.success(v.on ? "On your trade block." : "Off your trade block."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const recycle = useMutation({
    mutationFn: (ids: string[]) => recycleSetCards({ data: { cardIds: ids } }),
    onSuccess: (r) => { toast.success(`Recycled for ${r.set_points_earned} Set Points.`); refresh(); onDone(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const lockIt = async () => {
    const target = list.find((c) => !c.locked && c.source === "claim") ?? keeper;
    const ok = await askConfirm({
      title: `Lock onto ${card.name}'s Player Card?`,
      description: "This Moment's XP goes to his Player Card. It's permanent: a locked Moment can never be traded or recycled.",
      confirmLabel: "Lock it in",
    });
    if (ok) lock.mutate(target.id);
  };

  return (
    <div className="w-full max-w-sm space-y-2">
      {isMoment && (
        locked ? (
          <p className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3 text-[13px]"><Lock className="h-4 w-4 shrink-0 text-primary" /> Locked onto {card.name}'s Player Card. Its XP counts for him, for good.</p>
        ) : (
          <div className="rounded-xl border border-primary/40 bg-primary/5 p-3">
            <p className="text-[13px]"><b>Not adding XP yet.</b> Lock this Moment onto {card.name}'s Player Card to add its {Math.round(card.xp)} XP. Locked Moments can't be traded.</p>
            <Button type="button" className="mt-2 h-10 w-full font-bold" disabled={!hasPlayerCard || lock.isPending} onClick={() => void lockIt()}>
              {lock.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} {hasPlayerCard ? "Lock onto his Player Card" : "Get his Player Card first"}
            </Button>
          </div>
        )
      )}
      {tradeCopy && (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" className="h-10 font-bold" onClick={() => { onDone(); openTradeBuilder({ give: [tradeCopy.id] }); }}>
            <ArrowLeftRight className="h-4 w-4" /> Trade it
          </Button>
          <Button type="button" variant="outline" className="h-10" disabled={block.isPending} onClick={() => block.mutate({ ids: [tradeCopy.id], on: !tradeCopy.onBlock })}>
            {tradeCopy.onBlock ? <BookmarkCheck className="h-4 w-4 text-primary" /> : <Bookmark className="h-4 w-4" />} {tradeCopy.onBlock ? "On the block" : "Trade block"}
          </Button>
        </div>
      )}
      {list.length > 1 && (
        <div className="rounded-xl border border-border bg-surface-2/60 p-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Your copies · {list.length}</p>
          <ul className="space-y-1.5">
            {[keeper, ...spares, ...list.filter((c) => c !== keeper && !spares.includes(c))].map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-[13px]">
                <span className="min-w-0 flex-1 truncate">
                  {c.serial && c.printRun ? `#${c.serial}/${c.printRun}` : "Copy"}
                  <span className="text-muted-foreground"> · {c === keeper ? "kept" : c.locked ? "locked" : "spare"}{c.onBlock ? " · on block" : ""}{c.source === "claim" ? " · claimed" : ""}</span>
                </span>
                {spares.includes(c) && (
                  <button type="button" disabled={recycle.isPending} onClick={async () => {
                    if (await askConfirm({ title: "Recycle this spare?", description: `It turns into ${DUPE_POINTS[c.finish] ?? 0} Set Points. Your other copy stays.`, confirmLabel: "Recycle" })) recycle.mutate([c.id]);
                  }} className="flex shrink-0 items-center gap-1 rounded-full bg-background/70 px-2.5 py-1 text-[11px] font-semibold">
                    <Recycle className="h-3.5 w-3.5" /> +{DUPE_POINTS[c.finish] ?? 0}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Someone else's card: offer a trade for it, or add it to your wishlist. */
function OtherCardActions({ card, owner, onDone }: { card: SetCardView; owner: PersonLite | undefined; onDone: () => void }) {
  const { user } = useAuth();
  const wish = useMutation({
    mutationFn: () => addToWishlist({ data: { sport: card.sport, athleteId: card.athleteId, name: card.name, printId: card.printId } }),
    onSuccess: () => toast.success("Added to your wishlist."),
    onError: (e: Error) => toast.error(e.message),
  });
  if (!user) return null;
  return (
    <div className="grid w-full max-w-sm grid-cols-2 gap-2">
      {owner && owner.userId !== user.id && !card.locked && (
        <Button type="button" className="h-10 font-bold" onClick={() => { onDone(); openTradeBuilder({ partner: owner, get: [card.id] }); }}>
          <ArrowLeftRight className="h-4 w-4" /> Offer a trade
        </Button>
      )}
      <Button type="button" variant="outline" className={`h-10 ${owner && !card.locked ? "" : "col-span-2"}`} disabled={wish.isPending} onClick={() => wish.mutate()}>
        <Heart className="h-4 w-4" /> Wishlist
      </Button>
      {card.locked && <p className="col-span-2 flex items-center justify-center gap-1.5 text-[12px] text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Locked onto their Player Card — not tradeable.</p>}
    </div>
  );
}

/** Put a held Multiplier on one of your Player Cards (same sport). */
function ApplySheet({ m, sets, open, onOpenChange }: { m: MultiplierView | null; sets: CardSetInfo[]; open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const locker = useQuery(myLockerQuery());
  const apply = useMutation({
    mutationFn: (cardId: string) => applyMultiplier({ data: { multiplierId: m!.id, cardId } }),
    onSuccess: () => { toast.success("Placed. It counts for his next game."); onOpenChange(false); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!m) return null;
  const stat = multiplierStat(m.sport, m.stat);
  const cards = (locker.data?.cards ?? []).filter((c) => c.sport === m.sport);
  const set = sets[sets.length - 1] ?? null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">{stat?.label ?? m.stat} ×{m.strength}</SheetTitle></SheetHeader>
        <div className="mt-2 flex gap-3">
          <div className="w-24 shrink-0"><MultiplierArt spec={specFromMultiplier(m, set)} width={96} interactive={false} /></div>
          <p className="text-[13px] text-muted-foreground">Pick a {CARD_SPORT_LABEL[m.sport]} Player Card. His {stat?.label.toLowerCase() ?? "stat"} in his next game earn ×{m.strength} bonus XP. One game only — choose the player most likely to fill the stat sheet.</p>
        </div>
        {locker.isLoading ? <LoadingLine className="py-6 text-center text-sm text-muted-foreground">Loading your cards…</LoadingLine> : cards.length === 0 ? (
          <p className="mt-4 rounded-xl bg-surface-2 p-4 text-center text-sm text-muted-foreground">You don't have a {CARD_SPORT_LABEL[m.sport]} Player Card yet. Get one from the shop or any player page.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {cards.map((c: LockerCard) => {
              const full = c.multipliers.length >= c.slots;
              return (
                <button key={c.id} type="button" disabled={full || apply.isPending} onClick={() => apply.mutate(c.id)} className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-2/60 p-2 text-left disabled:opacity-50">
                  <div className="w-12 shrink-0"><PlayerCardArt spec={specFromCard(c)} width={48} interactive={false} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">{c.position} · {c.team} · {TIER_LABEL[c.tier]}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">{c.multipliers.length}/{c.slots} slots</span>
                </button>
              );
            })}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MultiplierRow({ list, sets, cards }: { list: MultiplierView[]; sets: CardSetInfo[]; cards: LockerCard[] }) {
  const qc = useQueryClient();
  const [pick, setPick] = useState<MultiplierView | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => removeMultiplier({ data: { multiplierId: id } }),
    onSuccess: () => { toast.success("Back in your binder."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const held = list.filter((m) => m.status === "held");
  const placed = list.filter((m) => m.status === "applied");
  const used = list.filter((m) => m.status === "used").slice(0, 8);
  const set = sets[sets.length - 1] ?? null;
  const nameOf = (cardId: string | null) => cards.find((c) => c.id === cardId)?.name ?? "Player Card";

  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><Zap className="h-3.5 w-3.5" /> Multiplier Cards ({held.length} ready)</h2>
      {held.length === 0 && placed.length === 0 ? (
        <p className="rounded-xl bg-surface-2 p-3 text-[12px] text-muted-foreground">Every pack has one. Put it on a Player Card and that stat earns bonus XP in his next game.</p>
      ) : (
        <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1">
          {held.map((m) => (
            <button key={m.id} type="button" onClick={() => setPick(m)} className="w-28 shrink-0 snap-start text-left">
              <MultiplierArt spec={specFromMultiplier(m, set)} width={112} interactive={false} />
              <p className="mt-1 truncate text-[11px] font-semibold">{multiplierStat(m.sport, m.stat)?.label} ×{m.strength}</p>
              <p className="text-[10px] uppercase text-primary">Tap to place</p>
            </button>
          ))}
        </div>
      )}
      {placed.length > 0 && (
        <div className="space-y-1.5">
          {placed.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[12px]">
              <span className="min-w-0 truncate"><strong>{multiplierStat(m.sport, m.stat)?.label} ×{m.strength}</strong> on {nameOf(m.cardId)} · his next game</span>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(m.id)} className="flex shrink-0 items-center gap-1 text-muted-foreground"><X className="h-3.5 w-3.5" /> Remove</button>
            </div>
          ))}
        </div>
      )}
      {used.length > 0 && (
        <details className="rounded-lg bg-surface-2/60 px-3 py-2 text-[12px]">
          <summary className="cursor-pointer font-semibold text-muted-foreground">Used Multipliers</summary>
          <ul className="mt-1.5 space-y-1">
            {used.map((m) => <li key={m.id}>{multiplierStat(m.sport, m.stat)?.label} ×{m.strength} on {nameOf(m.cardId)} · +{m.bonusXp.toFixed(1)} XP</li>)}
          </ul>
        </details>
      )}
      <ApplySheet m={pick} sets={sets} open={Boolean(pick)} onOpenChange={(o) => { if (!o) setPick(null); }} />
    </section>
  );
}

/** Set Cards grouped by player: how many you hold, XP waiting, and his Player Card (owned or buy). */
function PlayerTotals({ cards, term, sport, setSport, owned, onFilter }: {
  cards: SetCardView[];
  term: string;
  sport: CardSport | "all";
  setSport: (s: CardSport | "all") => void;
  owned: boolean;
  onFilter: (name: string) => void;
}) {
  const locker = useQuery({ ...myLockerQuery(), enabled: owned });
  const points = useQuery({ ...myPointsQuery(), enabled: owned });
  const [sortBy, setSortBy] = useState<"cards" | "xp" | "missing">("cards");
  const rows = useMemo(() => {
    const xp = collectionMap(cards);
    const by = new Map<string, { sport: CardSport; athleteId: string; name: string; team: string; position: string; jersey: string; cards: SetCardView[] }>();
    for (const c of distinctForValue(cards)) {
      const k = `${c.sport}:${c.athleteId}`;
      const e = by.get(k) ?? { sport: c.sport, athleteId: c.athleteId, name: c.name, team: c.team, position: c.position, jersey: c.jersey, cards: [] };
      e.cards.push(c);
      by.set(k, e);
    }
    const mine = new Map((locker.data?.cards ?? []).map((p) => [`${p.sport}:${p.athleteId}`, p]));
    const q = term.trim().toLowerCase();
    return [...by.entries()]
      .map(([k, e]) => {
        const pc = mine.get(k);
        const waiting = xp.get(k) ?? 0;
        return { key: k, ...e, count: e.cards.length, best: e.cards.reduce((a, c) => (finishRank(c.finish) > finishRank(a.finish) ? c : a)), waiting, playerCard: pc ?? null, tierIfBought: tierFor(waiting) };
      })
      .filter((r) => (sport === "all" || r.sport === sport) && (!q || r.name.toLowerCase().includes(q) || r.team.toLowerCase() === q))
      .sort((a, b) =>
        sortBy === "xp" ? b.waiting - a.waiting
        : sortBy === "missing" ? Number(Boolean(a.playerCard)) - Number(Boolean(b.playerCard)) || b.waiting - a.waiting
        : b.count - a.count || b.waiting - a.waiting);
  }, [cards, locker.data, term, sport, sortBy]);
  const free = Boolean(locker.data?.settings?.freeAvailable);
  const balance = points.data?.balance ?? 0;
  const missing = rows.filter((r) => !r.playerCard).length;

  return (
    <div className="space-y-2">
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 text-[11px] font-semibold uppercase">
        {([["cards", "Most cards"], ["xp", "Most XP"], ...(owned ? [["missing", "No Player Card"]] : [])] as Array<[typeof sortBy, string]>).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setSortBy(k)} className={`h-7 shrink-0 rounded-md px-2.5 ${sortBy === k ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{l}</button>
        ))}
        <span className="mx-1 w-px shrink-0 bg-border" />
        {(["all", "nba", "nfl"] as const).map((s) => (
          <button key={s} type="button" onClick={() => setSport(s)} className={`h-7 shrink-0 rounded-md px-2.5 ${sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{s === "all" ? "Both" : CARD_SPORT_LABEL[s]}</button>
        ))}
      </div>
      {owned && missing > 0 && <p className="text-[12px] text-muted-foreground">You hold Set Cards of <b className="text-foreground">{missing}</b> player{missing === 1 ? "" : "s"} without their Player Card. Their XP starts counting the moment you get one.</p>}
      {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No players match.</p> : (
        <ul className="divide-y divide-border rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 px-3">
          {rows.map((r) => (
            <li key={r.key} className="py-2">
              <button type="button" onClick={() => onFilter(r.name)} className="flex w-full items-center gap-3 text-left">
                <div className="w-11 shrink-0"><SetCardArt spec={specFromSetCard(r.best)} width={44} interactive={false} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{CARD_SPORT_LABEL[r.sport]} · {r.team} · best {FINISH_LABEL[r.best.finish]}</p>
                  <p className="text-[11px]">
                    <b>{r.count}</b> card{r.count === 1 ? "" : "s"} · <span className="text-primary">+{Math.round(r.waiting).toLocaleString()} XP</span>
                    {owned && (r.playerCard ? <span className="text-muted-foreground"> · his card: {TIER_LABEL[r.playerCard.tier]}</span> : <span className="text-muted-foreground"> · starts at {TIER_LABEL[r.tierIfBought]} if you get his card</span>)}
                  </p>
                </div>
                <span className="font-display text-2xl tabular-nums text-muted-foreground">{r.count}</span>
              </button>
              {owned && !r.playerCard && (
                <ul className="-mt-1">
                  <CollectRow sport={r.sport} athleteId={r.athleteId} name={r.name} team={r.team} position={r.position} jersey={r.jersey} detail={`Get his Player Card · your ${r.count} Set Card${r.count === 1 ? "" : "s"} add ${Math.round(r.waiting).toLocaleString()} XP`} owned={false} free={free} balance={balance} />
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Your binder: Multiplier Cards and every Set Card, by set. */
/** Your binder, or someone else's (read-only) when `userId` is given. */
export function Binder({ userId }: { userId?: string } = {}) {
  const { user } = useAuth();
  const other = Boolean(userId);
  const binder = useQuery({ ...binderQuery(), enabled: Boolean(user) && !other });
  const theirs = useQuery({ queryKey: ["cards", "user-binder", userId], queryFn: () => getUserBinder({ data: { userId: userId! } }), enabled: other, staleTime: 60_000 });
  const ranks = useQuery(binderRankingsQuery());
  const locker = useQuery({ ...myLockerQuery(), enabled: Boolean(user) && !other });
  const [setFilter, setSetFilter] = useState<string>("all");
  const [sport, setSport] = useState<CardSport | "all">("all");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState<"set" | "player" | "rarest" | "newest" | "score">("set");
  const [mode, setMode] = useState<"cards" | "players">("cards");
  const [open, setOpen] = useState<SetCardView | null>(null);
  const t = theirs.data;
  const data = other
    ? (t && t.found && !t.hidden ? { cards: t.cards, sets: t.sets, multipliers: [] as MultiplierView[], setPoints: 0 } : undefined)
    : binder.data;
  const value = useMemo(() => (data ? binderValue(distinctForValue(data.cards)) : null), [data]);
  const copiesOf = useMemo(() => copiesByPrint(data?.cards ?? []), [data]);
  const owner: PersonLite | undefined = other && t && t.found ? { userId: t.owner.userId, username: t.owner.username, name: t.owner.name } : undefined;
  const myRank = (ranks.data?.ranks ?? []).find((r) => r.userId === (other ? userId : user?.id));
  const total = ranks.data?.ranks.length ?? 0;

  const groups = useMemo(() => {
    if (!data) return [];
    const q = term.trim().toLowerCase();
    const cards = data.cards.filter((c) => (sport === "all" || c.sport === sport) && (setFilter === "all" || c.setId === setFilter)
      && (!q || c.name.toLowerCase().includes(q) || c.team.toLowerCase() === q || (c.partnerName ?? "").toLowerCase().includes(q)));
    // Any sort but "By set" shows one list across sets.
    if (sort !== "set") {
      const one = [...copiesByPrint(cards).values()].map(keeperCopy);
      const count = new Map<string, number>();
      for (const c of one) count.set(`${c.sport}:${c.athleteId}`, (count.get(`${c.sport}:${c.athleteId}`) ?? 0) + 1);
      one.sort((a, b) =>
        sort === "player" ? (count.get(`${b.sport}:${b.athleteId}`)! - count.get(`${a.sport}:${a.athleteId}`)!) || a.name.localeCompare(b.name) || finishRank(b.finish) - finishRank(a.finish)
        : sort === "rarest" ? finishRank(b.finish) - finishRank(a.finish) || b.bbScore - a.bbScore
        : sort === "newest" ? Date.parse(b.acquiredAt) - Date.parse(a.acquiredAt)
        : b.bbScore - a.bbScore);
      const label = { player: "Most cards of a player first", rarest: "Rarest first", newest: "Newest first", score: "Best games first" }[sort];
      return one.length ? [{ set: { id: "all", name: label, color: "", number: 0, legacy: true } as unknown as (typeof data.sets)[number], cards: one, flat: true }] : [];
    }
    const bySet = new Map<string, SetCardView[]>();
    for (const c of cards) (bySet.get(c.setId) ?? bySet.set(c.setId, []).get(c.setId)!).push(c);
    const order = [...data.sets].sort((a, b) => b.number - a.number);
    // One tile per card; spares show as ×N on it.
    return order.filter((s) => bySet.has(s.id)).map((s) => {
      const one = [...copiesByPrint(bySet.get(s.id)!).values()].map(keeperCopy);
      return { set: s, cards: one.sort((a, b) => finishRank(b.finish) - finishRank(a.finish) || b.bbScore - a.bbScore), flat: false };
    });
  }, [data, setFilter, sport, term, sort]);

  if (other) {
    if (theirs.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening binder…</LoadingLine>;
    if (!t || !t.found) return <p className="py-10 text-center text-sm text-muted-foreground">This binder doesn't exist.</p>;
    if (t.hidden) return <p className="py-10 text-center text-sm text-muted-foreground">{t.owner.name} keeps their cards private.</p>;
  } else {
    if (!user) return <p className="py-10 text-center text-sm text-muted-foreground"><Link to="/login" className="text-primary">Sign in</Link> to see your binder.</p>;
    if (binder.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening your binder…</LoadingLine>;
  }
  if (!data) return <p className="py-10 text-center text-sm text-muted-foreground">Couldn't load this binder. Pull to refresh.</p>;
  const setsWithCards = data.sets.filter((s) => data.cards.some((c) => c.setId === s.id));
  const distinct = distinctForValue(data.cards);
  const numbered = distinct.filter((c) => finishRank(c.finish) >= finishRank("ice")).length;
  const spareCount = data.cards.length - distinct.length;
  const unlockedMoments = other ? 0 : distinct.filter((c) => c.finish === "moment" && !(copiesOf.get(c.printId) ?? []).some((x) => x.locked)).length;

  return (
    <div className="space-y-4">
      <Link to="/cards" search={{ view: "rankings", u: undefined }} className="flex items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-gradient-to-r from-primary/15 to-transparent px-3 py-2.5">
        <span className="min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-[0.24em] text-primary">{other && t && t.found ? `${t.owner.username ? `@${t.owner.username}` : t.owner.name}'s binder` : "Binder Value"}</span>
          <span className="block font-display text-3xl leading-none tabular-nums">{(myRank?.value ?? value?.value ?? 0).toLocaleString()}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-right">
          <span><span className="block font-display text-2xl leading-none">{myRank ? `#${myRank.rank}` : "—"}</span><span className="text-[10px] uppercase text-muted-foreground">{total ? `of ${total}` : "rank"}</span></span>
          <Trophy className="h-5 w-5 text-primary" />
        </span>
      </Link>
      <section className="grid grid-cols-4 gap-2 text-center">
        {[
          ["Set Cards", distinct.length],
          ["Sets", setsWithCards.length],
          ["Numbered", numbered],
          other ? ["Players", value?.players ?? 0] : ["Set Points", data.setPoints],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg bg-surface-2 p-2">
            <p className="font-display text-xl">{Number(value).toLocaleString()}</p>
            <p className="text-[10px] uppercase text-muted-foreground">{label}</p>
          </div>
        ))}
      </section>

      {other && owner && user && owner.userId !== user.id && (
        <Button type="button" className="h-11 w-full font-bold" onClick={() => openTradeBuilder({ partner: owner })}><ArrowLeftRight className="h-4 w-4" /> Offer {owner.username ? `@${owner.username}` : owner.name} a trade</Button>
      )}
      {!other && (spareCount > 0 || unlockedMoments > 0) && (
        <Link to="/cards" search={{ view: "trades", u: undefined }} className="flex items-center gap-3 rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
          <ArrowLeftRight className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 text-[12px]">
            {spareCount > 0 && <span className="block font-semibold">{spareCount} spare{spareCount === 1 ? "" : "s"} to trade or recycle</span>}
            {unlockedMoments > 0 && <span className="block text-muted-foreground">{unlockedMoments} Moment{unlockedMoments === 1 ? "" : "s"} not locked in yet — open {unlockedMoments === 1 ? "it" : "one"} to add its XP to a Player Card.</span>}
          </span>
          <span className="shrink-0 text-[11px] font-semibold text-primary">Trades →</span>
        </Link>
      )}
      {!other && <MultiplierRow list={data.multipliers} sets={data.sets} cards={locker.data?.cards ?? []} />}

      <section className="space-y-2">
        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><Layers className="h-3.5 w-3.5" /> Set Cards</h2>
        {data.cards.length === 0 && other ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No Set Cards yet.</p>
        ) : data.cards.length === 0 ? (
          <div className="rounded-2xl border border-primary/40 bg-surface-2 p-5 text-center">
            <Package className="mx-auto h-6 w-6 text-primary" />
            <p className="mt-2 font-display text-2xl uppercase">Your binder is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">Open today's free pack to start.</p>
            <Button asChild className="mt-3"><Link to="/cards" search={{ view: "packs", u: undefined }}><Sparkles className="h-4 w-4" /> Open a pack</Link></Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
              {(["cards", "players"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold uppercase ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  {m === "cards" ? <Layers className="h-3.5 w-3.5" /> : <UsersIcon className="h-3.5 w-3.5" />}{m === "cards" ? "Cards" : "By player"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
                <Search className="h-4 w-4 shrink-0" />
                <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search a player or team" aria-label="Search your binder" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
                {term && <button type="button" onClick={() => setTerm("")} aria-label="Clear"><X className="h-4 w-4" /></button>}
              </label>
              {mode === "cards" && (
                <label className="relative flex h-10 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface-2 pl-2.5 pr-2 text-[12px] font-semibold">
                  <ArrowDownWideNarrow className="h-4 w-4 text-muted-foreground" />
                  <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort" className="appearance-none bg-transparent pr-1 outline-none">
                    <option value="set">By set</option>
                    <option value="player">Most of a player</option>
                    <option value="rarest">Rarest</option>
                    <option value="newest">Newest</option>
                    <option value="score">Best games</option>
                  </select>
                </label>
              )}
            </div>
            {mode === "players" ? (
              <PlayerTotals cards={data.cards} term={term} sport={sport} setSport={setSport} owned={!other} onFilter={(name) => { setTerm(name); setMode("cards"); setSort("rarest"); }} />
            ) : (<>
            <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 text-[11px] font-semibold uppercase">
              <button type="button" onClick={() => setSetFilter("all")} className={`h-7 shrink-0 rounded-md px-2.5 ${setFilter === "all" ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>All sets</button>
              {setsWithCards.map((s) => (
                <button key={s.id} type="button" onClick={() => setSetFilter(s.id)} className="h-7 shrink-0 rounded-md px-2.5" style={setFilter === s.id ? { background: s.color, color: "#05060a" } : undefined}>
                  <span className={setFilter === s.id ? "" : "text-muted-foreground"}>{s.name}</span>
                </button>
              ))}
              <span className="mx-1 w-px shrink-0 bg-border" />
              {(["all", "nba", "nfl"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setSport(s)} className={`h-7 shrink-0 rounded-md px-2.5 ${sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{s === "all" ? "Both" : CARD_SPORT_LABEL[s]}</button>
              ))}
            </div>
            {groups.map((grp) => (
              <div key={grp.set.id}>
                <p className="mb-1.5 mt-3 flex items-baseline justify-between">
                  <span className={grp.flat ? "text-[11px] font-semibold uppercase tracking-widest text-muted-foreground" : "font-display text-xl uppercase"} style={grp.flat ? undefined : { color: grp.set.color }}>{grp.set.name}</span>
                  <span className="text-[11px] text-muted-foreground">{grp.flat ? "" : `${grp.set.legacy ? "Retired" : `Set ${String(grp.set.number).padStart(2, "0")}`} · `}{grp.cards.length} card{grp.cards.length === 1 ? "" : "s"}</span>
                </p>
                <div className="grid grid-cols-3 gap-2 desk:grid-cols-6 desk:gap-3">
                  {grp.cards.map((c) => {
                    const all = copiesOf.get(c.printId) ?? [c];
                    const isLocked = all.some((x) => x.locked);
                    const onBlock = all.some((x) => x.onBlock);
                    return (
                    <button key={c.id} type="button" onClick={() => setOpen(c)} className="text-left">
                      <div className="relative">
                        <SetCardArt spec={specFromSetCard(c)} width={150} interactive={false} />
                        {all.length > 1 && <span className="absolute left-1 top-1 rounded-full bg-background/90 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">×{all.length}</span>}
                        {onBlock && <span className="absolute right-1 top-1 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground">Block</span>}
                        {isLocked && <span className="absolute bottom-1 right-1 rounded-full bg-background/90 p-1"><Lock className="h-3 w-3 text-primary" /></span>}
                        {!other && !isLocked && c.finish === "moment" && <span className="absolute bottom-1 left-1 rounded-full bg-primary/90 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground">Lock in</span>}
                      </div>
                      <p className="mt-1 truncate text-[11px] font-semibold">{c.name}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{c.cardType && c.cardType !== "base" ? `${CARD_TYPE_LABEL[c.cardType]} · ` : ""}{FINISH_LABEL[c.finish]}{c.serial && c.printRun ? ` #${c.serial}/${c.printRun}` : ""} · {c.bbScore.toFixed(1)}</p>
                    </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {groups.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No cards match{term ? ` "${term}"` : ""}.</p>}
            </>)}
          </>
        )}
      </section>
      <SetCardSheet card={open} owned={!other} copies={open ? copiesOf.get(open.printId) : undefined} owner={owner} open={Boolean(open)} onOpenChange={(o) => { if (!o) setOpen(null); }} />
    </div>
  );
}
