import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronDown, Coins } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { pointsLabel } from "@/components/predict/bank";
import { bankQuery } from "@/lib/mini-queries";
import { buyItem, equipItem, type ShopItemRow } from "@/lib/bank.functions";
import { FrameRing, TitleChip } from "@/components/predict/flex-bits";
import { useProfile } from "@/lib/auth";

export const Route = createFileRoute("/predict/bank")({
  head: () => ({
    meta: [
      { title: `Bank | ${APP_NAME}` },
      {
        name: "description",
        content: "Spend BB Points on frames, titles, banners and ticket skins. Yours for good.",
      },
      { property: "og:title", content: `Bank | ${APP_NAME}` },
      { property: "og:description", content: "What points are actually for." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BankPage,
});

const KIND_ORDER = ["frame", "title", "banner", "ticket", "toggle"];
const KIND_LABEL: Record<string, string> = {
  frame: "Frames",
  title: "Titles & names",
  banner: "Banners",
  ticket: "Ticket skins",
  toggle: "Settings",
};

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
            disabled={busy}
            onClick={onBuy}
            className="h-9 flex-1 rounded-md bg-primary text-[12px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
          >
            {short ? `Need ${pointsLabel(item.cost - balance)} more` : "Buy"}
          </button>
        )}
      </div>
    </div>
  );
}

function BankPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const bank = useQuery({ ...bankQuery(), enabled: Boolean(user) });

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
  const balance = bank.data?.balance ?? 0;
  const owned = items.filter((i) => i.owned || i.equipped);
  const kinds = KIND_ORDER.map((k) => ({ kind: k, rows: items.filter((i) => i.kind === k) })).filter(
    (g) => g.rows.length > 0,
  );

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
          <p className="mt-1 text-[11px] text-muted-foreground">
            {pointsLabel(bank.data?.lifetimeEarned ?? 0)} earned all time
          </p>
        </div>

        {owned.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] uppercase text-muted-foreground">My stuff</p>
            <div className="space-y-2">
              {owned.map((it) => (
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
          </div>
        )}

        {kinds.map((g) => (
          <div key={g.kind}>
            <p className="mb-2 text-[11px] uppercase text-muted-foreground">{KIND_LABEL[g.kind] ?? g.kind}</p>
            <div className="space-y-2">
              {g.rows.map((it) => (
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
          </div>
        ))}

        <p className="pt-1 text-center text-[10px] text-muted-foreground">
          Everything you buy is yours for good. Points have no cash value, and nothing here changes a fantasy or
          Predict result.
        </p>
      </div>
    </PredictShell>
  );
}
