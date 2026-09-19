import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Crown, Lock } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { pointsLabel } from "@/components/predict/bank";
import { bankQuery, flexQuery } from "@/lib/mini-queries";
import { buyItem, equipItem, type ShopItemRow } from "@/lib/bank.functions";
import { TitleChip } from "@/components/predict/flex-bits";

export const Route = createFileRoute("/predict/bank")({
  head: () => ({
    meta: [
      { title: `Bank | ${APP_NAME}` },
      {
        name: "description",
        content: "Spend BB Points on frames, titles and banners, and see who in your league is stacked.",
      },
      { property: "og:title", content: `Bank | ${APP_NAME}` },
      { property: "og:description", content: "Shop and Flex — what points are actually for." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BankPage,
});

function ItemCard({
  item,
  balance,
  onBuy,
  onEquip,
  busy,
}: {
  item: ShopItemRow;
  balance: number;
  onBuy: () => void;
  onEquip: (on: boolean) => void;
  busy: boolean;
}) {
  const short = balance < item.cost;
  return (
    <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
      <div className="flex items-center gap-2">
        <p className="flex-1 font-display text-[15px] uppercase leading-none">{item.name}</p>
        {item.cost > 0 ? (
          <span className="text-[12px] font-semibold text-amber-300">{pointsLabel(item.cost)} pts</span>
        ) : (
          <span className="text-[11px] text-muted-foreground">Free</span>
        )}
      </div>
      <p className="mt-1 text-[12px] text-muted-foreground">{item.blurb}</p>
      {item.left !== null && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          {item.soldOut ? `${item.limitCount}/${item.limitCount} gone in this league` : `${item.left} left this week`}
        </p>
      )}
      {item.duration === "days:7" && <p className="text-[11px] text-muted-foreground">Lasts 7 days</p>}

      <div className="mt-2 flex gap-2">
        {item.owned || item.cost === 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onEquip(!item.equipped)}
            className={`h-9 flex-1 rounded-md text-[12px] font-semibold ${
              item.equipped ? "bg-surface-3 text-foreground" : "bg-primary text-primary-foreground"
            }`}
          >
            {item.equipped ? "Equipped" : "Equip"}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || item.soldOut}
            onClick={onBuy}
            className="h-9 flex-1 rounded-md bg-primary text-[12px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
          >
            {item.soldOut ? "Sold out" : short ? `Need ${pointsLabel(item.cost - balance)} more` : "Buy"}
          </button>
        )}
      </div>
    </div>
  );
}

function BankPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"shop" | "flex">("shop");
  const [scope, setScope] = useState<"league" | "global">("league");

  const bank = useQuery({ ...bankQuery(), enabled: Boolean(user) });
  const flex = useQuery({ ...flexQuery(scope), enabled: Boolean(user) && tab === "flex" });

  const buy = useMutation({
    mutationFn: (itemId: string) => buyItem({ data: { itemId } }),
    onSuccess: (res) => {
      toast.success(res.equipped ? "Bought and equipped." : "Bought — equip it when you're ready.");
      void qc.invalidateQueries({ queryKey: ["bank"] });
      void qc.invalidateQueries({ queryKey: ["predict"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const equip = useMutation({
    mutationFn: (v: { itemId: string; on: boolean }) => equipItem({ data: v }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["bank"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  if (!user) {
    return (
      <PredictShell title="Bank">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  const items = bank.data?.items ?? [];
  const always = items.filter((i) => i.seasonKey === "always");
  const weekly = items.filter((i) => i.seasonKey !== "always");
  const balance = bank.data?.balance ?? 0;
  const myRank = (flex.data ?? []).findIndex((r) => r.me);

  return (
    <PredictShell title="Bank" subtitle="What the points are for">
      <div className="space-y-3 pb-4">
        <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-amber-300" />
            <p className="font-display text-2xl leading-none">{pointsLabel(balance)} pts</p>
          </div>
          {bank.data?.showcase.title && (
            <div className="mt-1.5">
              <TitleChip itemId={bank.data.showcase.title} />
            </div>
          )}
          {myRank >= 0 && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              League rank {myRank + 1} of {(flex.data ?? []).length} by bank
            </p>
          )}
        </div>

        <div className="flex gap-1">
          {(["shop", "flex"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-9 flex-1 rounded-md text-[12px] font-semibold uppercase ${
                tab === t ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "shop" ? (
          <>
            <p className="text-[11px] uppercase text-muted-foreground">This week</p>
            {weekly.length === 0 && <p className="text-[12px] text-muted-foreground">New titles drop Monday.</p>}
            <div className="space-y-2">
              {weekly.map((it) => (
                <ItemCard
                  key={it.id}
                  item={it}
                  balance={balance}
                  busy={buy.isPending || equip.isPending}
                  onBuy={() => buy.mutate(it.id)}
                  onEquip={(on) => equip.mutate({ itemId: it.id, on })}
                />
              ))}
            </div>

            <p className="pt-1 text-[11px] uppercase text-muted-foreground">Always on</p>
            <div className="space-y-2">
              {always.map((it) => (
                <ItemCard
                  key={it.id}
                  item={it}
                  balance={balance}
                  busy={buy.isPending || equip.isPending}
                  onBuy={() => buy.mutate(it.id)}
                  onEquip={(on) => equip.mutate({ itemId: it.id, on })}
                />
              ))}
            </div>
            <p className="pt-1 text-center text-[10px] text-muted-foreground">
              Points have no cash value. Nothing here changes a fantasy or Predict result.
            </p>
          </>
        ) : (
          <>
            <div className="flex gap-1">
              {(["league", "global"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScope(s)}
                  className={`h-8 flex-1 rounded-md text-[12px] font-semibold ${
                    scope === s ? "bg-surface-3 text-foreground" : "bg-surface-2 text-muted-foreground"
                  }`}
                >
                  {s === "league" ? "My league" : "Everyone"}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-border/70 bg-surface-1 p-3">
              {(flex.data ?? []).length === 0 ? (
                <p className="text-[12px] text-muted-foreground">No banks to show yet.</p>
              ) : (
                <div className="space-y-1">
                  {(flex.data ?? []).map((row, i) => (
                    <div
                      key={row.userId}
                      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] ${row.me ? "bg-primary/10" : ""}`}
                    >
                      <span className="w-5 text-muted-foreground">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">
                        {row.name}
                        {row.title && (
                          <span className="ml-1">
                            <TitleChip itemId={row.title} />
                          </span>
                        )}
                      </span>
                      {row.crown && <Crown className="h-3.5 w-3.5 text-amber-300" />}
                      <span className={row.net7 >= 0 ? "text-[11px] text-emerald-400" : "text-[11px] text-rose-400"}>
                        {row.net7 >= 0 ? "+" : ""}
                        {row.net7}
                      </span>
                      <span className="w-16 text-right font-semibold">
                        {row.bank === null ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Lock className="h-3 w-3" /> —
                          </span>
                        ) : (
                          pointsLabel(row.bank)
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className="text-center text-[11px] text-muted-foreground">
              Crown goes to the biggest bank when the week flips Monday morning.
            </p>
          </>
        )}
      </div>
    </PredictShell>
  );
}
