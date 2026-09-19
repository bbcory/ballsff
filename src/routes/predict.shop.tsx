import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { shopQuery } from "@/lib/predict-queries";
import { buyShopItem, equipShopItem } from "@/lib/predict.functions";
import { pointsLabel } from "@/components/predict/bank";

export const Route = createFileRoute("/predict/shop")({
  head: () => ({
    meta: [
      { title: `Points Shop | ${APP_NAME}` },
      { name: "description", content: "Spend points on banners, pick flair, lock-in animations and badge frames." },
      { property: "og:title", content: `Points Shop | ${APP_NAME}` },
      { property: "og:description", content: "Cosmetics only. Points have no cash value." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShopPage,
});

const KIND_LABEL: Record<string, string> = {
  banner: "Banners",
  flair: "Pick flair",
  lock_anim: "Lock-in animations",
  badge_frame: "Badge frames",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function ShopPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const shop = useQuery({ ...shopQuery(), enabled: Boolean(user) });

  const buy = useMutation({
    mutationFn: (slug: string) => buyShopItem({ data: { slug } }),
    onSuccess: () => {
      toast.success("Yours.");
      void qc.invalidateQueries({ queryKey: ["predict"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const equip = useMutation({
    mutationFn: (v: { slug: string; kind: string; on: boolean }) => equipShopItem({ data: v }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["predict", "shop"] }),
  });

  if (!user) {
    return (
      <PredictShell title="Shop">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  const items = shop.data?.items ?? [];
  const owned = new Map((shop.data?.owned ?? []).map((o: any) => [o.item_slug, o.equipped]));
  const kinds = [...new Set(items.map((i: any) => i.kind))];

  return (
    <PredictShell title="Shop" subtitle={shop.data ? `${pointsLabel(shop.data.wallet.balance)} points` : undefined}>
      <div className="space-y-4">
        {kinds.map((kind) => (
          <div key={String(kind)}>
            <p className="mb-2 text-[11px] uppercase text-muted-foreground">{KIND_LABEL[String(kind)] ?? kind}</p>
            <div className="space-y-2">
              {items
                .filter((i: any) => i.kind === kind)
                .map((i: any) => {
                  const have = owned.has(i.slug);
                  const on = owned.get(i.slug);
                  return (
                    <div key={i.slug} className="flex items-center gap-3 rounded-xl border border-border/70 bg-surface-2 p-3">
                      <div
                        className="h-10 w-14 shrink-0 rounded-md border border-border/70"
                        style={{ background: (i.payload as any)?.css ?? "var(--surface-3, #222)" }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">{i.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{i.blurb}</p>
                      </div>
                      {have ? (
                        <button
                          type="button"
                          onClick={() => equip.mutate({ slug: i.slug, kind: String(kind), on: !on })}
                          className={`flex h-9 shrink-0 items-center gap-1 rounded-md px-3 text-[12px] font-semibold ${
                            on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground"
                          }`}
                        >
                          {on && <Check className="h-3.5 w-3.5" />}
                          {on ? "On" : "Use"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={buy.isPending}
                          onClick={() => buy.mutate(i.slug)}
                          className="h-9 shrink-0 rounded-md bg-primary px-3 text-[12px] font-semibold text-primary-foreground"
                        >
                          {pointsLabel(Number(i.cost))}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
        <p className="pb-2 text-center text-[11px] text-muted-foreground">
          Cosmetics only. Points can't be bought, sold or cashed out.
        </p>
      </div>
    </PredictShell>
  );
}
