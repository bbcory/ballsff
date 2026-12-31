import { askConfirm } from "@/components/confirm-host";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { rememberHere } from "@/lib/growth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronRight, Coins, History } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { AppTopBar } from "@/components/app-top-bar";
import { smartBack } from "@/lib/nav-history";
import { pointsLabel } from "@/components/predict/bank";
import { pointsReasonLabel } from "@/lib/points";
import { bankQuery } from "@/lib/mini-queries";
import { buyItem, equipItem, type ShopItemRow } from "@/lib/bank.functions";
import { ItemPreview } from "@/components/shop/item-preview";
import { myPointsQuery } from "@/components/points-pill";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link } from "@tanstack/react-router";
import { usePredictEnabled } from "@/lib/predict-flag";
import { CardsShop, MomentsShop } from "@/components/cards/cards-shop";
import { LoadingLine } from "@/components/loading";
import { CountUp } from "@/components/count-up";


const SECTIONS = [
  { key: "cards", label: "Player Cards" },
  { key: "moments", label: "Moment Cards" },
  { key: "rewards", label: "Rewards" },
] as const;
type Section = (typeof SECTIONS)[number]["key"];

export const Route = createFileRoute("/shop")({
  validateSearch: (search: { section?: string }): { section?: Section | undefined } => ({
    section: search["section"] === "moments" || search["section"] === "rewards" || search["section"] === "cards" ? (search["section"] as Section) : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Shop | ${APP_NAME}` },
      { name: "description", content: "Spend BB Points on Player Cards, Moment Cards, taunts, frames, titles and more." },
      { property: "og:title", content: `Shop | ${APP_NAME}` },
      { property: "og:description", content: "Taunts, frames, titles and more — earned from fantasy and live scores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShopPage,
});

const TABS = [
  { key: "all", label: "All" },
  { key: "taunt", label: "Taunts" },
  { key: "frame", label: "Frames" },
  { key: "title", label: "Titles" },
  { key: "banner", label: "Banners" },
  { key: "bubble", label: "Chat" },
  { key: "ticket", label: "Pick slips" },
  { key: "mine", label: "Mine" },
] as const;

const RARITIES = ["common", "rare", "epic", "legendary"] as const;
const RARITY_STYLE: Record<string, { text: string; border: string; label: string }> = {
  common: { text: "text-muted-foreground", border: "border-border/70", label: "Common" },
  rare: { text: "text-sky-300", border: "border-sky-400/40", label: "Rare" },
  epic: { text: "text-fuchsia-300", border: "border-fuchsia-400/45", label: "Epic" },
  legendary: { text: "text-amber-300", border: "border-amber-300/60", label: "Legendary" },
};


function ShopCard({ item, balance, name, busy, onBuy, onEquip }: {
  item: ShopItemRow; balance: number; name: string; busy: boolean; onBuy: () => void; onEquip: (on: boolean) => void;
}) {
  const r = RARITY_STYLE[item.rarity] ?? RARITY_STYLE['common']!;
  const short = balance < item.cost;
  const taunt = item.kind === "taunt";
  return (
    <div className={`relative flex flex-col rounded-xl border bg-surface-2 p-2.5 ${r.border}`}>
      {item.isNew && !item.owned && (
        <span className="absolute right-2 top-2 rounded bg-primary px-1.5 text-[9px] font-bold uppercase text-primary-foreground">New</span>
      )}
      <div className="rounded-lg bg-background/60 px-2">
        <ItemPreview item={item} name={name} />
      </div>
      <p className={`mt-2 text-[9px] font-bold uppercase tracking-widest ${r.text}`}>{r.label}{item.level ? ` · Level ${item.level} reward` : ""}</p>
      <p className="truncate font-display text-[14px] uppercase leading-tight">{item.name}</p>
      <p className="line-clamp-2 min-h-[28px] text-[11px] text-muted-foreground">{item.blurb}</p>
      <div className="mt-2">
        {item.owned || item.cost === 0 ? (
          taunt ? (
            <p className="flex h-8 items-center justify-center rounded-md bg-surface-3 text-[11px] font-semibold text-muted-foreground">Owned · send from matchup or chat</p>
          ) : (
            <button type="button" disabled={busy} onClick={() => onEquip(!item.equipped)}
              className={`h-8 w-full rounded-md text-[12px] font-semibold ${item.equipped ? "bg-surface-3 text-foreground" : "bg-primary text-primary-foreground"}`}>
              {item.equipped ? "Equipped" : "Equip"}
            </button>
          )
        ) : (
          <button type="button" disabled={busy || short} onClick={async () => { if (!arcadeOn() || await askConfirm({ title: `Buy ${item.name}?`, description: `It costs ${pointsLabel(item.cost)}.`, confirmLabel: "Buy it", cancelLabel: "Not now" })) onBuy(); }}
            className="flex h-8 w-full items-center justify-center gap-1 rounded-md bg-primary text-[12px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground">
            <Coins className="h-3.5 w-3.5" /> {pointsLabel(item.cost)}
          </button>
        )}
      </div>
    </div>
  );
}

function ShopPage() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const bank = useQuery({ ...bankQuery(), enabled: Boolean(user) });
  const points = useQuery({ ...myPointsQuery(), enabled: Boolean(user) });
  const predictEnabled = usePredictEnabled();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const [rarity, setRarity] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const search = Route.useSearch();
  const section: Section = search.section ?? "cards";
  const setSection = (next: Section) => void router.navigate({ to: "/shop", search: { section: next }, replace: true });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["bank"] });
    void qc.invalidateQueries({ queryKey: ["points"] });
    void qc.invalidateQueries({ queryKey: ["predict"] });
  };
  const buy = useMutation({
    mutationFn: (itemId: string) => buyItem({ data: { itemId } }),
    onSuccess: (res) => { toast.success(res.equipped ? "Bought and equipped." : "Bought. It's yours for good."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const equip = useMutation({
    mutationFn: (v: { itemId: string; on: boolean }) => equipItem({ data: v }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const items = bank.data?.items ?? [];
  const balance = bank.data?.balance ?? 0;
  const name = profile?.display_name || profile?.username || "You";
  const tabs = predictEnabled ? TABS : TABS.filter((item) => item.key !== "ticket");
  const shown = useMemo(() => items
    .filter((i) => predictEnabled || i.kind !== "ticket")
    .filter((i) => i.kind !== "toggle" || tab === "mine")
    .filter((i) => tab === "all" ? true : tab === "mine" ? i.owned || i.equipped : i.kind === tab)
    .filter((i) => !rarity || i.rarity === rarity)
    .sort((a, b) => RARITIES.indexOf(a.rarity as never) - RARITIES.indexOf(b.rarity as never) || a.cost - b.cost), [items, tab, rarity, predictEnabled]);
  const featured = items.filter((i) => (predictEnabled || i.kind !== "ticket") && i.isNew && !i.owned).slice(0, 6);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div className="sticky top-0 z-20">
        <AppTopBar title="Shop" subtitle="Spend your BB Points" onBack={() => smartBack(router, () => void router.navigate({ to: "/" }))} settingsTo="/live/settings" />
      </div>
      <main className="mx-auto w-full max-w-3xl desk:max-w-5xl flex-1 space-y-3 px-3 pb-[max(2rem,var(--safe-bottom))] pt-3">
        {!user ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            <Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link> to see your points and the shop.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-xl border border-amber-300/30 bg-surface-2 p-3">
              <Coins className="h-7 w-7 text-amber-300" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl leading-none [html[data-design=premium]_&]:text-[34px]"><CountUp value={balance} format={(n) => pointsLabel(Math.round(n))} /></p>
                <p className="text-[11px] text-muted-foreground">BB Points · {pointsLabel(points.data?.todayEarned ?? 0)} earned today</p>
              </div>
              <button type="button" onClick={() => setHistoryOpen(true)} className="flex h-9 items-center gap-1 rounded-md border border-border px-2.5 text-[11px] font-semibold">
                <History className="h-3.5 w-3.5" /> History
              </button>
              <Link to="/points" className="flex h-9 items-center rounded-md border border-warning/40 px-2.5 text-[11px] font-semibold text-warning">Level</Link>
            </div>

            <div className="flex gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
              {SECTIONS.map((x) => (
                <button key={x.key} type="button" onClick={() => setSection(x.key)}
                  className={`h-9 flex-1 rounded-md ${section === x.key ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  {x.label}
                </button>
              ))}
            </div>

            {section === "cards" && <CardsShop balance={balance} />}
            {section === "moments" && <MomentsShop />}
            {section === "rewards" && <>
            <Link to="/points" search={{ tab: "earn" }} className="flex items-center justify-between rounded-lg border border-warning/30 bg-surface-2 px-3 py-2">
              <span>
                <span className="block text-[10px] font-bold uppercase tracking-widest text-warning">Ways to earn</span>
                <span className="block text-[11px] text-muted-foreground">Daily streak, challenges, live games, fantasy, Stubs and more</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>

            {featured.length > 0 && tab === "all" && !rarity && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Just dropped</p>
                <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
                  {featured.map((it) => (
                    <div key={it.id} className="w-40 shrink-0">
                      <ShopCard item={it} balance={balance} name={name} busy={buy.isPending} onBuy={() => buy.mutate(it.id)} onEquip={(on) => equip.mutate({ itemId: it.id, on })} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="sticky top-[calc(var(--safe-top)+52px)] z-10 -mx-3 space-y-1.5 bg-background/95 px-3 py-1.5 backdrop-blur">
              <div className="flex gap-1 overflow-x-auto">
                {tabs.map((t) => (
                  <button key={t.key} type="button" onClick={() => setTab(t.key)}
                    className={`h-8 shrink-0 rounded-md px-3 text-[11px] font-semibold uppercase ${tab === t.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                {RARITIES.map((r) => (
                  <button key={r} type="button" onClick={() => setRarity(rarity === r ? null : r)}
                    className={`h-7 flex-1 rounded-md border text-[10px] font-bold uppercase ${RARITY_STYLE[r]!.border} ${rarity === r ? `bg-surface-3 ${RARITY_STYLE[r]!.text}` : "text-muted-foreground"}`}>
                    {RARITY_STYLE[r]!.label}
                  </button>
                ))}
              </div>
            </div>

            {bank.isLoading && <LoadingLine className="py-8 text-center text-[12px] text-muted-foreground">Loading the shop…</LoadingLine>}
            {!bank.isLoading && shown.length === 0 && <p className="py-8 text-center text-[12px] text-muted-foreground">Nothing here yet.</p>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {shown.map((it) => (
                <ShopCard key={it.id} item={it} balance={balance} name={name} busy={buy.isPending || equip.isPending} onBuy={() => buy.mutate(it.id)} onEquip={(on) => equip.mutate({ itemId: it.id, on })} />
              ))}
            </div>
            </>}
            <p className="pt-1 text-center text-[10px] text-muted-foreground">
              Everything you buy is yours for good. BB Points are free, have no cash value, and never change fantasy or live results.
            </p>
          </>
        )}
      </main>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="bottom" className="max-h-[75dvh] overflow-y-auto pb-[max(1rem,var(--safe-bottom))]">
          <SheetHeader><SheetTitle>Points history</SheetTitle></SheetHeader>
          <ul className="mt-2 divide-y divide-border">
            {(points.data?.history ?? []).map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2 text-sm">
                <span className="min-w-0 truncate">{pointsReasonLabel(h.reason)}</span>
                <span className={`shrink-0 font-semibold tabular-nums ${h.amount >= 0 ? "text-success" : "text-muted-foreground"}`}>{h.amount >= 0 ? "+" : ""}{h.amount}</span>
              </li>
            ))}
            {(points.data?.history ?? []).length === 0 && <li className="py-6 text-center text-[12px] text-muted-foreground">No points yet.</li>}
          </ul>
        </SheetContent>
      </Sheet>
    </div>
  );
}
