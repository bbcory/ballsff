/**
 * Pack boxes in the store: a 10 or 20 pack box at a lower price per pack, with one
 * guaranteed hit inside. Buying opens the box right away (BoxOpening); boxes you
 * leave half opened wait under "Your boxes".
 */
import { useState, type CSSProperties } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Box as BoxIcon, Coins } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { haptic } from "@/lib/haptics";
import { BOX_SIZES, boxSavings, hitLabel, perPack, type BoxSize } from "@/lib/pack-boxes";
import { PACK_KIND_LABEL, type CardSetInfo, type PackKind } from "@/lib/packs";
import { buyBoxFn, getBoxes } from "@/lib/packs.functions";
import { Box3D } from "./live-box";
import { BoxOpening, JuicedBadge, boxSpec, type OpenBox } from "./box-opening";
import { useConfirm } from "./confirm-sheet";

export function BoxShelf({ set, kind, balance, available }: { set: CardSetInfo; kind: PackKind; balance: number; available: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cards", "boxes"], queryFn: () => getBoxes(), staleTime: 30_000 });
  const [confirmNode, confirm] = useConfirm();
  const [busy, setBusy] = useState<BoxSize | null>(null);
  const [open, setOpen] = useState<OpenBox | null>(null);
  const d = q.data;
  if (!d || !d.ready) return null;
  // Gift boxes show even when buying boxes is switched off.
  const sizes = d.settings.enabled ? BOX_SIZES.filter((s) => d.settings.sizes[s]?.enabled) : [];
  const mine = d.boxes;
  if (!sizes.length && !mine.length) return null;

  async function buy(size: BoxSize) {
    const s = d!.settings.sizes[size];
    const price = s.prices[kind];
    const ok = await confirm({
      title: `Buy a ${size}-pack box?`,
      body: `${size} ${PACK_KIND_LABEL[kind]} packs from ${set.name} for ${price.toLocaleString()} BB Points (${perPack(price, size).toLocaleString()} a pack). One pack is guaranteed ${hitLabel(s.hit)}. Box packs don't use your daily packs.`,
      confirm: `Buy · ${price.toLocaleString()} BB`,
    });
    if (!ok) return;
    setBusy(size);
    haptic("medium");
    try {
      const res = await buyBoxFn({ data: { kind, size } });
      void qc.invalidateQueries({ queryKey: ["points"] });
      void qc.invalidateQueries({ queryKey: ["cards", "store"] });
      const fresh = await qc.fetchQuery({ queryKey: ["cards", "boxes"], queryFn: () => getBoxes(), staleTime: 0 });
      const b = fresh.boxes.find((x) => x.id === res.boxId);
      if (b) setOpen(b);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-primary/40 bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_65%)] bg-surface-1 p-3" aria-label="Pack boxes">
      <div className="flex items-baseline justify-between">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-primary"><BoxIcon className="h-3.5 w-3.5" /> {sizes.length ? "Hobby boxes" : "Your boxes"}</p>
        {sizes.length > 0 && <p className="text-[11px] text-muted-foreground">{d.unlimited ? "No limit" : `${d.left} left today`}</p>}
      </div>

      {mine.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {mine.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-background/50 px-2.5 py-2">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate text-[13px] font-semibold">{b.gift ? `Gift box from ${b.gift.from}` : `Your ${b.size}-pack box`} · {b.kind ? PACK_KIND_LABEL[b.kind] : "pick a sport"}{b.gift?.juiced && <JuicedBadge luck={b.gift.luck} />}</span>
                <span className="block text-[11px] text-muted-foreground">{b.packs.length} of {b.size} packs left · {b.unsealed ? "opened" : "still sealed"}</span>
              </span>
              <Button type="button" size="sm" className="h-8 shrink-0" onClick={() => { haptic("light"); setOpen(b); }}>{b.unsealed ? "Keep going" : "Open"}</Button>
            </li>
          ))}
        </ul>
      )}

      {available && sizes.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {sizes.map((size) => {
            const s = d.settings.sizes[size];
            const price = s.prices[kind];
            const save = boxSavings(price, size, d.packPrices[kind]);
            const short = balance < price;
            const out = !d.unlimited && d.left <= 0;
            return (
              <div key={size} className="flex flex-col items-center rounded-xl border border-border bg-background/40 px-2 pb-2.5 pt-1">
                <div className="flex h-[118px] w-full items-center justify-center" style={{ perspective: 1100, "--tx": 0.35, "--ty": 0.15 } as CSSProperties}>
                  <Box3D spec={boxSpec(set, kind, size, s.hit)} width={size === 20 ? 128 : 112} rx={-16} ry={-28} wrap={1} />
                </div>
                <p className="font-display text-lg uppercase leading-none">{size} packs</p>
                {save > 0 && <span className="mt-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-success">Save {save}%</span>}
                <p className="mt-1 text-center text-[10px] leading-tight text-muted-foreground">{perPack(price, size).toLocaleString()} BB a pack · 1 {hitLabel(s.hit)}</p>
                <Button type="button" size="sm" className="mt-2 h-9 w-full" disabled={busy != null || short || out} onClick={() => void buy(size)}>
                  <Coins className="h-3.5 w-3.5" /> {busy === size ? "Buying…" : `${price.toLocaleString()} BB`}
                </Button>
              </div>
            );
          })}
        </div>
      )}
      {available && sizes.length > 0 && <p className="mt-2 text-[10px] text-muted-foreground">{PACK_KIND_LABEL[kind]} boxes. Pick NBA, Offense or Defense above. Box packs don't use your daily packs and don't count toward the guarantees.</p>}

      {confirmNode}
      {open && (
        <BoxOpening
          box={open}
          set={set}
          onClose={() => { setOpen(null); void qc.invalidateQueries({ queryKey: ["cards", "boxes"] }); }}
        />
      )}
    </section>
  );
}
