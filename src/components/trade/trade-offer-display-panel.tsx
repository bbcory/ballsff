import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { tradeOfferDisplayQuery, TRADE_OFFER_DISPLAY_KEY, type TradeOfferDisplay } from "@/lib/trade-offer-display";
import { setTradeOfferDisplay } from "@/lib/trade-offer-display.functions";

const ROWS: { key: keyof TradeOfferDisplay; label: string; hint: string }[] = [
  {
    key: "builderGrade",
    label: "Grade while building an offer",
    hint: "The verdict (Fair, Lopsided…), the % split, the write-up, \"packages that balance it\" and player grades while making or countering an offer. The Trade Calculator always shows them.",
  },
  {
    key: "sideGrades",
    label: "Value Grade on each side",
    hint: "The combined grade and ▲ on each side of a trade offer. Off: managers have to open the Trade Calculator to see who wins the deal.",
  },
  {
    key: "shareGrades",
    label: "Grades when an offer is shared",
    hint: "The player and side grades on a trade card sent to chat.",
  },
];

/** Admin → App features: what trade offers show. Saves on tap. */
export function TradeOfferDisplayPanel() {
  const q = useQuery(tradeOfferDisplayQuery);
  const save = useServerFn(setTradeOfferDisplay);
  const qc = useQueryClient();
  const value = q.data;
  const flip = async (key: keyof TradeOfferDisplay, on: boolean) => {
    if (!value) return;
    const next = { ...value, [key]: on };
    qc.setQueryData(tradeOfferDisplayQuery.queryKey, next);
    try {
      await save({ data: next });
      toast.success(on ? "Shown on trade offers." : "Hidden from trade offers.");
    } catch (e) {
      qc.setQueryData(tradeOfferDisplayQuery.queryKey, value);
      toast.error(e instanceof Error ? e.message : "Could not save.");
    } finally {
      void qc.invalidateQueries({ queryKey: ["site-settings", TRADE_OFFER_DISPLAY_KEY] });
    }
  };
  return (
    <div className="panel space-y-3 p-4">
      <div>
        <h2 className="text-sm font-bold">Trade offers</h2>
        <p className="text-xs text-muted-foreground">What every league's trade offers show. Applies to everyone right away.</p>
      </div>
      {ROWS.map((r) => (
        <label key={r.key} className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold">{r.label}</span>
            <span className="block text-[11px] leading-snug text-muted-foreground">{r.hint}</span>
          </span>
          <Switch checked={value?.[r.key] ?? false} disabled={!value} onCheckedChange={(on) => void flip(r.key, on)} />
        </label>
      ))}
    </div>
  );
}
