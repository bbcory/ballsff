import { useMemo, useState } from "react";
import { ShareButton } from "@/components/chat/share-sheet";
import { setCardShare } from "./card-share";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Package, Sparkles, Table2, Trophy, X, Zap } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { binderQuery } from "@/lib/packs-queries";
import { myLockerQuery } from "@/lib/cards-queries";
import { applyMultiplier, getUserBinder, removeMultiplier } from "@/lib/packs.functions";
import { binderValue } from "@/lib/binder-value";
import { binderRankingsQuery } from "./binder-rankings";
import { CARD_SPORT_LABEL, TIER_LABEL, type CardSport } from "@/lib/cards";
import { FINISH_LABEL, finishRank, multiplierStat, type CardSetInfo } from "@/lib/packs";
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

export function SetCardSheet({ card, open, onOpenChange, owned = true }: { card: SetCardView | null; open: boolean; onOpenChange: (o: boolean) => void; owned?: boolean }) {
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
        </div>
      </SheetContent>
    </Sheet>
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
  const [open, setOpen] = useState<SetCardView | null>(null);
  const t = theirs.data;
  const data = other
    ? (t && t.found && !t.hidden ? { cards: t.cards, sets: t.sets, multipliers: [] as MultiplierView[], setPoints: 0 } : undefined)
    : binder.data;
  const value = useMemo(() => (data ? binderValue(data.cards) : null), [data]);
  const myRank = (ranks.data?.ranks ?? []).find((r) => r.userId === (other ? userId : user?.id));
  const total = ranks.data?.ranks.length ?? 0;

  const groups = useMemo(() => {
    if (!data) return [];
    const cards = data.cards.filter((c) => (sport === "all" || c.sport === sport) && (setFilter === "all" || c.setId === setFilter));
    const bySet = new Map<string, SetCardView[]>();
    for (const c of cards) (bySet.get(c.setId) ?? bySet.set(c.setId, []).get(c.setId)!).push(c);
    const order = [...data.sets].sort((a, b) => b.number - a.number);
    return order.filter((s) => bySet.has(s.id)).map((s) => ({ set: s, cards: bySet.get(s.id)!.sort((a, b) => finishRank(b.finish) - finishRank(a.finish) || b.bbScore - a.bbScore) }));
  }, [data, setFilter, sport]);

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
  const numbered = data.cards.filter((c) => finishRank(c.finish) >= finishRank("ice")).length;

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
          ["Set Cards", data.cards.length],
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
                  <span className="font-display text-xl uppercase" style={{ color: grp.set.color }}>{grp.set.name}</span>
                  <span className="text-[11px] text-muted-foreground">{grp.set.legacy ? "Retired" : `Set ${String(grp.set.number).padStart(2, "0")}`} · {grp.cards.length} card{grp.cards.length === 1 ? "" : "s"}</span>
                </p>
                <div className="grid grid-cols-3 gap-2 desk:grid-cols-6 desk:gap-3">
                  {grp.cards.map((c) => (
                    <button key={c.id} type="button" onClick={() => setOpen(c)} className="text-left">
                      <SetCardArt spec={specFromSetCard(c)} width={150} interactive={false} />
                      <p className="mt-1 truncate text-[11px] font-semibold">{c.name}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{c.cardType && c.cardType !== "base" ? `${CARD_TYPE_LABEL[c.cardType]} · ` : ""}{FINISH_LABEL[c.finish]}{c.serial && c.printRun ? ` #${c.serial}/${c.printRun}` : ""} · {c.bbScore.toFixed(1)}</p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </section>
      <SetCardSheet card={open} owned={!other} open={Boolean(open)} onOpenChange={(o) => { if (!o) setOpen(null); }} />
    </div>
  );
}
