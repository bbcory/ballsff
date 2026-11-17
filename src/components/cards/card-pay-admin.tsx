/**
 * Site admin: Card Pay controls (Cards → Packs → Admin → Card Pay). Switch it
 * off, scale every pay up or down, or change the daily cap; saves to
 * site_settings `card_pay` (card-pay.functions.ts re-checks the admin role).
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useAdminIntent } from "@/lib/admin-intent";
import { cardGamePay, DEFAULT_CARD_PAY, type CardPaySettings } from "@/lib/card-pay";
import { cardPaySettingsQuery, setCardPaySettings } from "@/lib/card-pay.functions";

const SCALES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const CAPS = [250, 500, 750, 1000, 1500, 2000, 3000, 5000];

export function CardPayAdminEntry() {
  const [open, setOpen] = useState(false);
  useAdminIntent("card-pay", () => setOpen(true));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2 text-left" aria-label="Card Pay">
        <span className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-primary">Card Pay</span>
          <span className="block truncate text-[11px] text-muted-foreground">What Player Cards earn per game</span>
        </span>
        <Coins className="h-4 w-4 shrink-0 text-primary" />
      </button>
      <CardPaySheet open={open} onOpenChange={setOpen} />
    </>
  );
}

function step<T>(list: T[], cur: T, dir: 1 | -1): T {
  const i = list.indexOf(cur);
  const k = i < 0 ? list.findIndex((x) => (x as unknown as number) >= (cur as unknown as number)) : i + dir;
  return list[Math.max(0, Math.min(list.length - 1, k < 0 ? list.length - 1 : k))]!;
}

function CardPaySheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const q = useQuery(cardPaySettingsQuery(open));
  const [s, setS] = useState<CardPaySettings>(DEFAULT_CARD_PAY);
  useEffect(() => { if (q.data) setS(q.data); }, [q.data]);
  const save = useMutation({
    mutationFn: (next: CardPaySettings) => setCardPaySettings({ data: next }),
    onSuccess: (r) => { qc.setQueryData(cardPaySettingsQuery(true).queryKey, r); void qc.invalidateQueries({ queryKey: ["cards"] }); toast.success("Card Pay saved."); },
    onError: (e: Error) => toast.error(e.message),
  });
  const dirty = q.data && (q.data.on !== s.on || q.data.scale !== s.scale || q.data.cap !== s.cap);
  const row = "flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2 p-3";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Card Pay</SheetTitle></SheetHeader>
        <div className="mt-3 space-y-3">
          <label className={`${row} cursor-pointer`}>
            <span><span className="block text-sm font-bold">Cards earn BB Points</span><span className="block text-[12px] text-muted-foreground">Off = no card earns anything.</span></span>
            <Switch checked={s.on} onCheckedChange={(on) => setS({ ...s, on })} aria-label="Card Pay on" />
          </label>
          <div className={row}>
            <span><span className="block text-sm font-bold">Pay scale</span><span className="block text-[12px] text-muted-foreground">Star NFL game at Bronze: {cardGamePay("nfl", 65, "base", { ...s, on: true }).total} · at Eclipse: {cardGamePay("nfl", 65, "goat", { ...s, on: true }).total}</span></span>
            <span className="flex items-center gap-1.5">
              <Button type="button" size="icon" variant="secondary" className="h-9 w-9" aria-label="Lower" onClick={() => setS({ ...s, scale: step(SCALES, s.scale, -1) })}><Minus className="h-4 w-4" /></Button>
              <span className="w-12 text-center font-display text-2xl">{s.scale}x</span>
              <Button type="button" size="icon" variant="secondary" className="h-9 w-9" aria-label="Higher" onClick={() => setS({ ...s, scale: step(SCALES, s.scale, 1) })}><Plus className="h-4 w-4" /></Button>
            </span>
          </div>
          <div className={row}>
            <span><span className="block text-sm font-bold">Daily cap</span><span className="block text-[12px] text-muted-foreground">Most one person can earn from cards in a day.</span></span>
            <span className="flex items-center gap-1.5">
              <Button type="button" size="icon" variant="secondary" className="h-9 w-9" aria-label="Lower" onClick={() => setS({ ...s, cap: step(CAPS, s.cap, -1) })}><Minus className="h-4 w-4" /></Button>
              <span className="w-14 text-center font-display text-2xl">{s.cap.toLocaleString()}</span>
              <Button type="button" size="icon" variant="secondary" className="h-9 w-9" aria-label="Higher" onClick={() => setS({ ...s, cap: step(CAPS, s.cap, 1) })}><Plus className="h-4 w-4" /></Button>
            </span>
          </div>
          <Button type="button" className="h-12 w-full rounded-full" disabled={!dirty || save.isPending} onClick={() => save.mutate(s)}>{save.isPending ? "Saving…" : "Save"}</Button>
          <p className="text-[12px] text-muted-foreground">Changes apply to games logged from now on. Games already paid stay paid.</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
