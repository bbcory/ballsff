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
import { FrameRing, TitleChip, titleLabel } from "@/components/predict/flex-bits";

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

/** Visual treatments so you can see an item before spending points. */
const NAME_STYLE: Record<string, string> = {
  name_gold: "bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent",
  name_ice: "bg-gradient-to-r from-cyan-200 via-sky-300 to-cyan-200 bg-clip-text text-transparent",
};
const BANNER_BG: Record<string, string> = {
  banner_turf: "bg-gradient-to-r from-emerald-900 via-emerald-700 to-emerald-900",
  banner_lights: "bg-gradient-to-r from-slate-900 via-amber-500/40 to-slate-900",
  banner_ice: "bg-gradient-to-r from-slate-900 via-cyan-500/40 to-slate-900",
};
const TICKET_BG: Record<string, string> = {
  ticket_basic: "border-primary/40 bg-primary/10",
  ticket_sunday: "border-orange-400/50 bg-orange-500/10",
  ticket_gold: "border-amber-300/60 bg-amber-400/10",
  ticket_camo: "border-emerald-500/50 bg-emerald-600/10",
};
const TICKET_LABEL: Record<string, string> = {
  ticket_basic: "Clean pick slip",
  ticket_sunday: "Sunday slip",
  ticket_gold: "Gold slip",
  ticket_camo: "Camo slip",
};

function ItemPreview({ item, name }: { item: ShopItemRow; name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "B";

  if (item.kind === "frame") {
    return (
      <div className="flex items-center justify-center py-4">
        <FrameRing frame={item.id}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-3 font-display text-xl">
            {initial}
          </span>
        </FrameRing>
      </div>
    );
  }

  if (item.kind === "title") {
    const nameStyle = NAME_STYLE[item.id];
    const chip = titleLabel(item.id);
    return (
      <div className="flex flex-col items-center gap-1.5 py-4">
        <span className={`font-display text-lg leading-none ${nameStyle ?? ""}`}>{name}</span>
        {chip ? <TitleChip itemId={item.id} /> : null}
        {!chip && !nameStyle && <span className="text-[11px] text-muted-foreground">How it shows on your name</span>}
      </div>
    );
  }

  if (item.kind === "banner") {
    return (
      <div className="py-3">
        <div className={`flex h-14 items-end rounded-lg p-2 ${BANNER_BG[item.id] ?? "bg-surface-3"}`}>
          <span className="font-display text-sm leading-none">{name}</span>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">Top of your profile</p>
      </div>
    );
  }

  if (item.kind === "ticket") {
    return (
      <div className="py-3">
        <div className={`rounded-lg border p-2.5 ${TICKET_BG[item.id] ?? "border-border bg-surface-3"}`}>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold">Chiefs ML</span>
            <span className="text-[12px] font-semibold text-amber-300">Win 46</span>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{TICKET_LABEL[item.id] ?? item.name}</p>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">How your picks look</p>
      </div>
    );
  }

  // Toggles and anything else: just the blurb, nothing to wear.
  return (
    <p className="py-3 text-center text-[12px] text-muted-foreground">
      {item.blurb}
    </p>
  );
}

function ItemCard({
  item,
  balance,
  name,
  onBuy,
  onEquip,
  busy,
}: {
  item: ShopItemRow;
  balance: number;
  name: string;
  onBuy: () => void;
  onEquip: (on: boolean) => void;
  busy: boolean;
}) {
  const short = balance < item.cost;
  const [peek, setPeek] = useState(false);
  return (
    <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
      <button
        type="button"
        onClick={() => setPeek((v) => !v)}
        aria-expanded={peek}
        className="flex w-full items-center gap-2 text-left"
      >
        <p className="flex-1 font-display text-[15px] uppercase leading-none">{item.name}</p>
        {item.cost > 0 ? (
          <span className="text-[12px] font-semibold text-amber-300">{pointsLabel(item.cost)} pts</span>
        ) : (
          <span className="text-[11px] text-muted-foreground">Free</span>
        )}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${peek ? "rotate-180" : ""}`}
        />
      </button>
      <p className="mt-1 text-[12px] text-muted-foreground">{item.blurb}</p>

      {peek && (
        <div className="mt-2 rounded-lg border border-border/60 bg-background/60 px-3">
          <ItemPreview item={item} name={name} />
        </div>
      )}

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
  const { user, profile } = useAuth();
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
  const name = profile?.display_name || profile?.username || "You";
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
                  name={name}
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
                  name={name}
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
