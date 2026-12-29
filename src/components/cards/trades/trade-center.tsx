/**
 * Trades tab in Cards: offers (incoming, sent, history), the market (matches and
 * everyone's trade block), the open trade board, and your wishlist. Built so it
 * never feels empty: matches, top binders to trade with, recent trades across
 * BB Sports and your spares always have something to show.
 */
import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight, Bookmark, ChevronRight, Clock, Flame, Heart, Inbox, Layers, Loader2, Megaphone, Plus, Recycle, Search, Send, Sparkles, Store, Trash2, Users, X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";
import { askConfirm } from "@/components/confirm-host";
import { useAuth } from "@/lib/auth";
import { tradeCenterQuery } from "@/lib/card-trades-queries";
import { binderQuery } from "@/lib/packs-queries";
import {
  addToWishlist, closeTradeListing, getTradeCenter, postTradeListing, recycleAllSpares, removeFromWishlist, setTradeBlock,
} from "@/lib/card-trades.functions";
import { searchScores } from "@/lib/scores-search.functions";
import { TRADE_STATUS_LABEL, cardsPerSide, copiesByPrint, expiresIn, fairness, spareCopies, type TradeSettings } from "@/lib/card-trade";
import { CARD_SPORT_LABEL, isCardSport, type CardSport } from "@/lib/cards";
import type { SetCardView } from "@/lib/packs.server";
import type { Listing, TradeView, WishItem } from "@/lib/card-trades.server";
import { CardPicker } from "./card-picker";
import { TradeAdminButton } from "./trade-admin";
import { Avatar, CardStrip, MiniCard, PersonChip, Pill, SectionTitle, handleOf, openTrade, openTradeBuilder, type PersonLite } from "./trade-ui";

type Tab = "offers" | "market" | "board" | "wishlist";

export function TradeCenter() {
  const { user } = useAuth();
  const q = useQuery({ ...tradeCenterQuery(), enabled: Boolean(user) });
  const [tab, setTab] = useState<Tab>("offers");
  const [marketSearch, setMarketSearch] = useState("");

  if (!user) return <p className="py-10 text-center text-sm text-muted-foreground">Sign in to trade cards.</p>;
  if (q.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening the Trade Center…</LoadingLine>;
  if (!q.data) return <p className="py-10 text-center text-sm text-muted-foreground">Couldn't load trades. Pull to refresh.</p>;
  const d = q.data;
  if (!d.ready) {
    return (
      <div className="rounded-2xl border border-primary/40 bg-surface-2 p-5 text-center">
        <ArrowLeftRight className="mx-auto h-6 w-6 text-primary" />
        <p className="mt-2 font-display text-2xl uppercase">Trading is almost here</p>
        <p className="mt-1 text-sm text-muted-foreground">The server is being set up for trades. Check back in a few minutes.</p>
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string; icon: typeof Inbox; count?: number }> = [
    { id: "offers", label: "Offers", icon: Inbox, count: d.trades.received.length },
    { id: "market", label: "Market", icon: Store, count: d.matches.forYou.length },
    { id: "board", label: "Board", icon: Megaphone, count: d.listings.length },
    { id: "wishlist", label: "Wishlist", icon: Heart, count: d.wishlist.length },
  ];

  return (
    <div className="space-y-4">
      <Hero d={d} />
      {!d.settings.enabled && <p className="rounded-xl bg-destructive/10 p-3 text-center text-[13px] text-destructive">Trading is paused right now. Your offers are saved.</p>}
      <nav className="grid grid-cols-4 gap-1">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-[10px] font-bold uppercase tracking-wide ${tab === t.id ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
            <t.icon className="h-4 w-4" />
            {t.label}
            {t.count ? <span className={`absolute right-1 top-1 min-w-4 rounded-full px-1 text-[9px] leading-4 ${tab === t.id ? "bg-background text-foreground" : "bg-primary text-primary-foreground"}`}>{t.count}</span> : null}
          </button>
        ))}
      </nav>
      {tab === "offers" && <Offers d={d} goMarket={() => setTab("market")} />}
      {tab === "market" && <Market d={d} search={marketSearch} setSearch={setMarketSearch} />}
      {tab === "board" && <Board d={d} />}
      {tab === "wishlist" && <Wishlist d={d} find={(name) => { setMarketSearch(name); setTab("market"); }} />}
    </div>
  );
}

type Center = Extract<Awaited<ReturnType<typeof getTradeCenter>>, { ready: true }>;

/* ------------------------------------------------------------------- hero */

function Hero({ d }: { d: Center }) {
  const stats = [
    { label: "For you", value: d.trades.received.length, hot: d.trades.received.length > 0 },
    { label: "Sent", value: d.trades.sent.length },
    { label: "Trades done", value: d.trades.done },
    { label: "Spares", value: d.spares },
  ];
  return (
    <section className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/25 via-card to-card p-4 shadow-[var(--shadow-glow)]">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">Card for card</p>
          <h2 className="font-display text-4xl uppercase leading-none">Trade Center</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">Swap Set Cards and Moments with anyone. Never for money or BB Points.</p>
        </div>
        {d.isAdmin && <TradeAdminButton className="shrink-0" />}
      </div>
      <div className="relative mt-3 grid grid-cols-4 gap-1.5 text-center">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-xl border px-1 py-2 ${s.hot ? "border-primary bg-primary/15" : "border-border/70 bg-background/40"}`}>
            <p className={`font-display text-xl leading-none ${s.hot ? "text-primary" : ""}`}>{s.value.toLocaleString()}</p>
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
      <Button type="button" className="relative mt-3 h-12 w-full text-base font-bold" disabled={!d.settings.enabled} onClick={() => openTradeBuilder()}>
        <ArrowLeftRight className="h-5 w-5" /> Start a trade
      </Button>
    </section>
  );
}

/* ----------------------------------------------------------------- offers */

function TradeRow({ t }: { t: TradeView }) {
  const other = t.mine === "sent" ? t.to : t.from;
  const youGive = t.mine === "received" ? t.get : t.give;
  const youGet = t.mine === "received" ? t.give : t.get;
  const f = fairness(youGive, youGet);
  const pending = t.status === "pending";
  return (
    <button type="button" onClick={() => openTrade(t.id)} className={`w-full rounded-2xl border p-3 text-left transition active:scale-[0.99] ${pending && t.mine === "received" ? "border-primary/60 bg-primary/5" : "border-border bg-surface-2/50"}`}>
      <div className="flex items-center gap-2">
        <Avatar p={other} size={28} />
        <p className="min-w-0 flex-1 truncate text-sm">
          <b>{handleOf(other)}</b>
          <span className="text-muted-foreground"> · {t.mine === "received" ? "offers" : "you offered"} {t.give.length} for {t.get.length}</span>
        </p>
        {pending ? (
          t.stale ? <Pill tone="warn">Can't go through</Pill> : <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground"><Clock className="h-3 w-3" />{expiresIn(t.expiresAt)}</span>
        ) : <Pill tone={t.status === "accepted" ? "good" : "muted"}>{TRADE_STATUS_LABEL[t.status]}</Pill>}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="min-w-0"><p className="mb-0.5 text-[9px] font-bold uppercase text-muted-foreground">You give</p><CardStrip cards={youGive} width={44} empty="Nothing" /></div>
        <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
        <div className="min-w-0"><p className="mb-0.5 text-[9px] font-bold uppercase text-muted-foreground">You get</p><CardStrip cards={youGet} width={44} empty="Nothing" /></div>
      </div>
      {pending && <p className="mt-1 text-[11px] text-muted-foreground">Value: <b className="text-foreground">{f.label}</b>{f.favors ? ` · ${f.favors === "you" ? "in your favor" : "in their favor"}` : ""}</p>}
    </button>
  );
}

function Offers({ d, goMarket }: { d: Center; goMarket: () => void }) {
  const [showHistory, setShowHistory] = useState(false);
  return (
    <div className="space-y-5">
      <section>
        <SectionTitle icon={<Inbox className="h-3.5 w-3.5" />}>Waiting for you</SectionTitle>
        {d.trades.received.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-4 text-center">
            <p className="text-sm font-semibold">No offers waiting</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">Put spares on your trade block and add players to your wishlist — people who match get pointed your way.</p>
          </div>
        ) : <div className="space-y-2">{d.trades.received.map((t) => <TradeRow key={t.id} t={t} />)}</div>}
      </section>

      {d.matches.forYou.length > 0 && (
        <section>
          <SectionTitle icon={<Sparkles className="h-3.5 w-3.5" />} right={<button type="button" onClick={goMarket} className="text-[11px] font-semibold text-primary">See all</button>}>On the block from your wishlist</SectionTitle>
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {d.matches.forYou.slice(0, 8).map(({ card }) => {
              const owner = d.blockOwners.find((p) => p.userId === card.ownerId) ?? { userId: card.ownerId, username: "", name: "Collector" };
              return (
                <div key={card.id} className="w-24 shrink-0">
                  <MiniCard c={card} width={96} onClick={() => openTradeBuilder({ partner: owner, get: [card.id] })} />
                  <p className="truncate text-[10px] text-primary">{handleOf(owner)}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {d.trades.sent.length > 0 && (
        <section>
          <SectionTitle icon={<Send className="h-3.5 w-3.5" />}>Your offers</SectionTitle>
          <div className="space-y-2">{d.trades.sent.map((t) => <TradeRow key={t.id} t={t} />)}</div>
        </section>
      )}

      {d.partners.length > 0 && (
        <section>
          <SectionTitle icon={<Users className="h-3.5 w-3.5" />}>Collectors to trade with</SectionTitle>
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {d.partners.map((p) => (
              <button key={p.userId} type="button" onClick={() => openTradeBuilder({ partner: p })} className="w-36 shrink-0 rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3 text-left">
                <Avatar p={p} size={36} />
                <p className="mt-2 truncate text-sm font-semibold">{handleOf(p)}</p>
                <p className="text-[11px] text-muted-foreground">#{p.rank} · {p.cards.toLocaleString()} cards</p>
                <p className="mt-1.5 text-[11px] font-semibold text-primary">Trade →</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {d.recent.length > 0 && (
        <section>
          <SectionTitle icon={<Flame className="h-3.5 w-3.5" />}>Just traded on BB Sports</SectionTitle>
          <ul className="space-y-1.5">
            {d.recent.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => openTrade(t.id)} className="flex w-full items-center gap-2 rounded-xl bg-surface-2/60 px-3 py-2 text-left text-[12px]">
                  <span className="min-w-0 flex-1 truncate"><b>{handleOf(t.from)}</b> ⇄ <b>{handleOf(t.to)}</b> <span className="text-muted-foreground">· {t.give[0]?.name ?? "cards"}{t.give.length + t.get.length > 1 ? ` +${t.give.length + t.get.length - 1}` : ""}</span></span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{t.respondedAt ? new Date(t.respondedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.trades.history.length > 0 && (
        <section>
          <button type="button" onClick={() => setShowHistory((v) => !v)} className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> History · {d.trades.history.length}</span>
            <span className="text-primary normal-case tracking-normal">{showHistory ? "Hide" : "Show"}</span>
          </button>
          {showHistory && <div className="space-y-2">{d.trades.history.map((t) => <TradeRow key={t.id} t={t} />)}</div>}
        </section>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- market */

function Market({ d, search, setSearch }: { d: Center; search: string; setSearch: (s: string) => void }) {
  const [sport, setSport] = useState<"all" | CardSport>("all");
  const [manage, setManage] = useState(false);
  const owners = useMemo(() => new Map(d.blockOwners.map((p) => [p.userId, p])), [d.blockOwners]);
  const ownerOf = (id: string): PersonLite => owners.get(id) ?? { userId: id, username: "", name: "Collector" };
  const term = search.trim().toLowerCase();
  const block = d.block.filter((c) => (sport === "all" || c.sport === sport) && (!term || c.name.toLowerCase().includes(term) || c.team.toLowerCase() === term || (ownerOf(c.ownerId).username || "").toLowerCase().includes(term)));

  return (
    <div className="space-y-5">
      <SparesCard d={d} />

      {(d.matches.forYou.length > 0 || d.matches.forThem.length > 0) && (
        <section className="space-y-3 rounded-2xl border border-primary/40 bg-primary/5 p-3">
          <SectionTitle icon={<Sparkles className="h-3.5 w-3.5 text-primary" />}>Matches</SectionTitle>
          {d.matches.forYou.length > 0 && (
            <div>
              <p className="mb-1.5 text-[12px] font-semibold">On the block, on your wishlist</p>
              <div className="grid grid-cols-3 gap-2 desk:grid-cols-6">
                {d.matches.forYou.map(({ card, exact }) => (
                  <div key={card.id}>
                    <MiniCard c={card} width={140} onClick={() => openTradeBuilder({ partner: ownerOf(card.ownerId), get: [card.id] })} badge={exact ? <Pill tone="good">Exact</Pill> : undefined} />
                    <p className="truncate text-[10px] text-primary">{handleOf(ownerOf(card.ownerId))}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {d.matches.forThem.length > 0 && (
            <div>
              <p className="mb-1.5 text-[12px] font-semibold">People who want your block cards</p>
              <ul className="space-y-1.5">
                {d.matches.forThem.map(({ card, user, exact }) => (
                  <li key={`${card.id}:${user.userId}`}>
                    <button type="button" onClick={() => openTradeBuilder({ partner: user, give: [card.id] })} className="flex w-full items-center gap-2 rounded-xl bg-background/60 px-3 py-2 text-left">
                      <Avatar p={user} size={28} />
                      <span className="min-w-0 flex-1 truncate text-[13px]"><b>{handleOf(user)}</b> wants {exact ? "your" : "a"} <b>{card.name}</b></span>
                      <span className="shrink-0 text-[11px] font-semibold text-primary">Offer →</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section>
        <SectionTitle icon={<Bookmark className="h-3.5 w-3.5" />} right={<button type="button" onClick={() => setManage(true)} className="text-[11px] font-semibold text-primary">{d.myBlock.length ? "Manage" : "Add cards"}</button>}>Your trade block · {d.myBlock.length}</SectionTitle>
        {d.myBlock.length === 0 ? (
          <button type="button" onClick={() => setManage(true)} className="w-full rounded-2xl border border-dashed border-border p-4 text-center">
            <p className="text-sm font-semibold">Show what you'd trade</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">Cards on your block show up for everyone in the Market and in their matches.</p>
          </button>
        ) : <CardStrip cards={d.myBlock} width={64} />}
      </section>

      <section>
        <SectionTitle icon={<Store className="h-3.5 w-3.5" />}>Everyone's trade block · {d.block.length}</SectionTitle>
        <div className="mb-2 flex items-center gap-1.5">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
            <Search className="h-4 w-4 shrink-0" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Player, team or @user" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
            {search && <button type="button" onClick={() => setSearch("")} aria-label="Clear"><X className="h-4 w-4" /></button>}
          </label>
          {(["all", "nba", "nfl"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSport(s)} className={`h-10 rounded-xl px-3 text-[11px] font-bold uppercase ${sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{s === "all" ? "All" : s.toUpperCase()}</button>
          ))}
        </div>
        {block.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
            {d.block.length === 0 ? "Nobody has put cards on the block yet. Be first — add yours above, or open any binder in Rankings and make an offer." : "No block cards match that."}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 desk:grid-cols-6">
            {block.map((c) => (
              <div key={c.id}>
                <MiniCard c={c} width={150} onClick={() => openTradeBuilder({ partner: ownerOf(c.ownerId), get: [c.id] })} />
                <p className="truncate text-[10px] text-primary">{handleOf(ownerOf(c.ownerId))}</p>
              </div>
            ))}
          </div>
        )}
      </section>
      <BlockManager open={manage} onOpenChange={setManage} settings={d.settings} />
    </div>
  );
}

function SparesCard({ d }: { d: Center }) {
  const qc = useQueryClient();
  const binder = useQuery(binderQuery());
  const spares = useMemo(() => {
    const out: SetCardView[] = [];
    for (const copies of copiesByPrint(binder.data?.cards ?? []).values()) out.push(...spareCopies(copies));
    return out;
  }, [binder.data]);
  const toBlock = useMutation({
    mutationFn: () => setTradeBlock({ data: { cardIds: spares.filter((c) => !c.onBlock).map((c) => c.id).slice(0, 200), on: true } }),
    onSuccess: (r) => { toast.success(`${r.updated} spare${r.updated === 1 ? "" : "s"} on your trade block.`); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const recycle = useMutation({
    mutationFn: () => recycleAllSpares(),
    onSuccess: (r) => { toast.success(r.recycled ? `Recycled ${r.recycled} spare${r.recycled === 1 ? "" : "s"} for ${r.set_points_earned} Set Points.` : "No spares to recycle."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!d.spares) return null;
  const offBlock = spares.filter((c) => !c.onBlock).length;
  return (
    <section className="rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/15 p-2"><Layers className="h-5 w-5 text-primary" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{d.spares.toLocaleString()} spare{d.spares === 1 ? "" : "s"} in your binder</p>
          <p className="text-[12px] text-muted-foreground">Trade them, or recycle them for {d.spareValue.toLocaleString()} Set Points. Your best copy of each card always stays.</p>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-10" disabled={!offBlock || toBlock.isPending} onClick={() => toBlock.mutate()}>
          {toBlock.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bookmark className="h-4 w-4" />} {offBlock ? "All to block" : "All on block"}
        </Button>
        <Button type="button" variant="outline" className="h-10" disabled={recycle.isPending} onClick={async () => {
          if (await askConfirm({ title: "Recycle your spares?", description: "Spares on your trade block and claimed Moments are kept. Everything else turns into Set Points. This can't be undone.", confirmLabel: "Recycle" })) recycle.mutate();
        }}>
          {recycle.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Recycle className="h-4 w-4" />} Recycle
        </Button>
      </div>
    </section>
  );
}

function BlockManager({ open, onOpenChange, settings }: { open: boolean; onOpenChange: (o: boolean) => void; settings: TradeSettings }) {
  const qc = useQueryClient();
  const binder = useQuery({ ...binderQuery(), enabled: open });
  const cards = useMemo(() => (binder.data?.cards ?? []).filter((c) => !c.locked), [binder.data]);
  const [sel, setSel] = useState<Set<string> | null>(null);
  const current = sel ?? new Set(cards.filter((c) => c.onBlock).map((c) => c.id));
  // (Picks that aren't saved are lost when the sheet closes, so a back swipe asks first.)
  const changed = sel !== null && (sel.size !== cards.filter((c) => c.onBlock).length || cards.some((c) => c.onBlock && !sel.has(c.id)));
  const save = useMutation({
    mutationFn: async () => {
      const was = new Set(cards.filter((c) => c.onBlock).map((c) => c.id));
      const add = [...current].filter((id) => !was.has(id));
      const remove = [...was].filter((id) => !current.has(id));
      if (add.length) await setTradeBlock({ data: { cardIds: add, on: true } });
      if (remove.length) await setTradeBlock({ data: { cardIds: remove, on: false } });
      return { add: add.length, remove: remove.length };
    },
    onSuccess: () => { toast.success("Trade block saved."); setSel(null); onOpenChange(false); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) setSel(null); onOpenChange(o); }}>
      <SheetContent side="bottom" className="flex h-[92dvh] flex-col p-0">
        <SheetHeader className="border-b border-border px-4 pb-3 pt-4" data-back-asks={changed ? "Close without saving your block?" : undefined}>
          <SheetTitle className="font-display text-2xl uppercase">Your trade block</SheetTitle>
          <p className="text-[12px] text-muted-foreground">Tap cards to put them on or take them off. Locked Moments can't be traded.</p>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {binder.isLoading ? <LoadingLine className="py-8 text-center text-sm text-muted-foreground">Loading your binder…</LoadingLine> : (
            <CardPicker cards={cards} selected={current} max={500} settings={{ ...settings, holdHours: 0 }} toggles={["all", "spares", "block"]}
              onToggle={(id) => { const n = new Set(current); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); }} empty="No cards yet. Open a pack first." />
          )}
        </div>
        <div className="border-t border-border px-3 pb-[max(0.75rem,var(--safe-bottom))] pt-2.5">
          <Button type="button" className="h-12 w-full font-bold" disabled={save.isPending || !sel} onClick={() => save.mutate()}>
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save · {current.size} on the block
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ board */

function Board({ d }: { d: Center }) {
  const qc = useQueryClient();
  const [posting, setPosting] = useState(false);
  const close = useMutation({
    mutationFn: (id: string) => closeTradeListing({ data: { id } }),
    onSuccess: () => { toast.success("Listing closed."); void qc.invalidateQueries({ queryKey: ["cards", "trades"] }); },
  });
  const mine = d.listings.filter((l) => l.mine);
  const others = d.listings.filter((l) => !l.mine);
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-gradient-to-br from-primary/15 to-transparent p-3">
        <p className="font-display text-2xl uppercase leading-none">The trade board</p>
        <p className="mt-1 text-[12px] text-muted-foreground">Post cards you're moving and what you're after. Anyone can answer with an offer.</p>
        <Button type="button" className="mt-2.5 h-11 w-full font-bold" disabled={!d.settings.enabled} onClick={() => setPosting(true)}><Plus className="h-4 w-4" /> Post a listing</Button>
      </section>
      {mine.length > 0 && (
        <section>
          <SectionTitle>Your listings · {mine.length}</SectionTitle>
          <div className="space-y-2">{mine.map((l) => <ListingCard key={l.id} l={l} onClose={() => close.mutate(l.id)} />)}</div>
        </section>
      )}
      <section>
        <SectionTitle icon={<Megaphone className="h-3.5 w-3.5" />}>Open listings · {others.length}</SectionTitle>
        {others.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">No listings yet. Post the first one — it shows here for everyone.</p>
        ) : <div className="space-y-2">{others.map((l) => <ListingCard key={l.id} l={l} />)}</div>}
      </section>
      <ListingComposer open={posting} onOpenChange={setPosting} settings={d.settings} />
    </div>
  );
}

function ListingCard({ l, onClose }: { l: Listing; onClose?: () => void }) {
  return (
    <article className="rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
      <PersonChip p={l.owner} sub={`${l.cards.length} card${l.cards.length === 1 ? "" : "s"} · ${new Date(l.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`} right={l.expiresAt ? <span className="text-[10px] text-muted-foreground">Closes {expiresIn(l.expiresAt)}</span> : null} />
      {l.note && <p className="mt-2 text-[13px]">{l.note}</p>}
      <div className="mt-2"><CardStrip cards={l.cards} width={70} /></div>
      {l.wants.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase text-muted-foreground">Looking for</span>
          {l.wants.map((w) => <span key={`${w.sport}:${w.athleteId}`} className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] font-semibold">{w.name} <span className="text-muted-foreground">{w.sport.toUpperCase()}</span></span>)}
        </div>
      )}
      <div className="mt-2.5">
        {l.mine ? (
          <Button type="button" variant="outline" className="h-10 w-full" onClick={onClose}><Trash2 className="h-4 w-4" /> Close listing</Button>
        ) : (
          <Button type="button" className="h-10 w-full font-bold" onClick={() => openTradeBuilder({ partner: l.owner, get: l.cards.map((c) => c.id), listingId: l.id })}><ArrowLeftRight className="h-4 w-4" /> Make an offer</Button>
        )}
      </div>
    </article>
  );
}

function ListingComposer({ open, onOpenChange, settings }: { open: boolean; onOpenChange: (o: boolean) => void; settings: TradeSettings }) {
  const qc = useQueryClient();
  const binder = useQuery({ ...binderQuery(), enabled: open });
  const cards = useMemo(() => (binder.data?.cards ?? []).filter((c) => !c.locked), [binder.data]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [wants, setWants] = useState<Array<{ sport: CardSport; athleteId: string; name: string }>>([]);
  const made = sel.size > 0 || note.trim() !== "" || wants.length > 0;
  useAskBeforeLeaving(made, "The listing you were making hasn't been posted.");
  const post = useMutation({
    mutationFn: () => postTradeListing({ data: { cardIds: [...sel], note, wants } }),
    onSuccess: () => { toast.success("Listing posted."); setSel(new Set()); setNote(""); setWants([]); onOpenChange(false); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex h-[94dvh] flex-col p-0">
        <SheetHeader className="border-b border-border px-4 pb-3 pt-4" data-back-asks={made ? "Close the listing before posting it?" : undefined}><SheetTitle className="font-display text-2xl uppercase">Post a listing</SheetTitle></SheetHeader>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 280))} placeholder="What are you after? (e.g. any Jokić Gold)" className="h-11 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm outline-none" />
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Looking for (optional)</p>
            <div className="mb-1.5 flex flex-wrap gap-1">
              {wants.map((w) => <button key={`${w.sport}:${w.athleteId}`} type="button" onClick={() => setWants(wants.filter((x) => x !== w))} className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-1 text-[11px] font-semibold text-primary">{w.name} <X className="h-3 w-3" /></button>)}
            </div>
            {wants.length < 10 && <PlayerFinder onPick={(p) => { if (!wants.some((w) => w.sport === p.sport && w.athleteId === p.athleteId)) setWants([...wants, p]); }} />}
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Cards to list</p>
          {binder.isLoading ? <LoadingLine className="py-6 text-center text-sm text-muted-foreground">Loading your binder…</LoadingLine> : (
            <CardPicker cards={cards} selected={sel} max={cardsPerSide(settings)} settings={settings} onToggle={(id) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); }} empty="No cards yet." />
          )}
        </div>
        <div className="border-t border-border px-3 pb-[max(0.75rem,var(--safe-bottom))] pt-2.5">
          <Button type="button" className="h-12 w-full font-bold" disabled={!sel.size || post.isPending} onClick={() => post.mutate()}>
            {post.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Post · {sel.size} card{sel.size === 1 ? "" : "s"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- wishlist */

function PlayerFinder({ onPick }: { onPick: (p: { sport: CardSport; athleteId: string; name: string }) => void }) {
  const [term, setTerm] = useState("");
  const q = term.trim();
  const search = useQuery({ queryKey: ["cards", "search", q], queryFn: () => searchScores({ data: { q } }), enabled: q.length >= 2, staleTime: 5 * 60_000 });
  const hits = (search.data?.hits ?? []).filter((h) => h.kind === "player" && isCardSport(h.sport)).slice(0, 8);
  return (
    <div className="space-y-1.5">
      <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
        <Search className="h-4 w-4" />
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Add an NFL or NBA player" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
        {term && <button type="button" onClick={() => setTerm("")} aria-label="Clear"><X className="h-4 w-4" /></button>}
      </label>
      {q.length >= 2 && (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {search.isLoading && <li className="flex items-center gap-2 p-2.5 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…</li>}
          {!search.isLoading && hits.length === 0 && <li className="p-2.5 text-[12px] text-muted-foreground">No NFL or NBA players match.</li>}
          {hits.map((h) => (
            <li key={`${h.sport}:${h.id}`}>
              <button type="button" className="flex w-full items-center gap-2 p-2.5 text-left active:bg-surface-2" onClick={() => { onPick({ sport: h.sport as CardSport, athleteId: String(h.id), name: h.name }); setTerm(""); }}>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{h.name}</span>
                <span className="text-[11px] text-muted-foreground">{CARD_SPORT_LABEL[h.sport as CardSport]}</span>
                <Plus className="h-4 w-4 text-primary" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Wishlist({ d, find }: { d: Center; find: (name: string) => void }) {
  const qc = useQueryClient();
  const add = useMutation({
    mutationFn: (p: { sport: CardSport; athleteId: string; name: string }) => addToWishlist({ data: { ...p, printId: null } }),
    onSuccess: () => { toast.success("Added to your wishlist."); void qc.invalidateQueries({ queryKey: ["cards", "trades"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => removeFromWishlist({ data: { id } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["cards", "trades"] }),
  });
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
        <p className="text-sm font-semibold">Who are you chasing?</p>
        <p className="mb-2 text-[12px] text-muted-foreground">Add players (any card of them) here, or a specific card from its card screen. When someone puts one on the block, it shows up in your matches.</p>
        <PlayerFinder onPick={(p) => add.mutate(p)} />
      </section>
      {d.wishlist.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">Your wishlist is empty.</p>
      ) : (
        <ul className="space-y-2">
          {d.wishlist.map((w) => <WishRow key={w.id} w={w} onRemove={() => remove.mutate(w.id)} onFind={() => find(w.name)} />)}
        </ul>
      )}
    </div>
  );
}

function WishRow({ w, onRemove, onFind }: { w: WishItem; onRemove: () => void; onFind: () => void }) {
  return (
    <li className="flex items-center gap-3 rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
      <div className="w-14 shrink-0">
        {w.card ? <MiniCard c={w.card} width={56} /> : (
          <div className="flex aspect-[1000/1400] items-center justify-center rounded-md border border-dashed border-border text-center text-[9px] font-bold uppercase text-muted-foreground">Any<br />card</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{w.name || w.card?.name || "Player"}</p>
        <p className="text-[11px] text-muted-foreground">{CARD_SPORT_LABEL[w.sport]} · {w.card ? "This exact card" : "Any of his cards"}</p>
        <p className="mt-0.5 text-[11px]">
          {w.onBlock > 0 ? <button type="button" onClick={onFind} className="font-semibold text-primary">{w.onBlock} on the block now →</button> : w.owners > 0 ? <span className="text-muted-foreground">{w.owners} collector{w.owners === 1 ? " has" : "s have"} one</span> : <span className="text-muted-foreground">Nobody has one yet</span>}
        </p>
      </div>
      <button type="button" onClick={onRemove} aria-label="Remove" className="rounded-full p-2 text-muted-foreground active:bg-surface-2"><X className="h-4 w-4" /></button>
    </li>
  );
}
