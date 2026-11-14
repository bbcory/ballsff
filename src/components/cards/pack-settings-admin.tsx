/**
 * Site admin: Pack settings — every pack type (Regular, Team, Player) with its switch,
 * daily limit, prices, luck for everyone, guarantees, inserts, Moments and Black 1/1s;
 * Player pack rules; free packs, "Limits for me" and a total cap. Saves on change.
 */
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";
import { getPackSettings, savePackSettingsFn } from "@/lib/packs.functions";
import { FINISH_LABEL, GIFT_FLOORS, LUCK_STEPS, PACK_KIND_LABEL, PACK_KINDS, type GiftFloor, type PackKind } from "@/lib/packs";
import { BOX_SIZES, boxSavings, type BoxSize, type BoxSizeSettings } from "@/lib/pack-boxes";
import { PACK_TYPES, PACK_TYPE_LABEL, type PackSettings, type PackType, type TypeSettings } from "@/lib/pack-types";

export function PackSettingsSheet({ open, onOpenChange, onBoosts }: { open: boolean; onOpenChange: (o: boolean) => void; onBoosts: () => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Pack settings</SheetTitle></SheetHeader>
        {open && <Body onBoosts={onBoosts} />}
      </SheetContent>
    </Sheet>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function NumberBox({ value, min = 0, max = 100000, onSave, suffix }: { value: number; min?: number; max?: number; onSave: (n: number) => void; suffix?: string }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  return (
    <span className="flex items-center gap-1.5">
      <input
        type="number"
        inputMode="numeric"
        value={v}
        min={min}
        max={max}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => { const n = Math.max(min, Math.min(max, Math.round(Number(v) || 0))); setV(String(n)); if (n !== value) onSave(n); }}
        className="h-9 w-20 rounded-lg border border-border bg-background px-2 text-right tabular-nums"
      />
      {suffix && <span className="text-[12px] text-muted-foreground">{suffix}</span>}
    </span>
  );
}

const TYPE_HINT: Record<PackType, string> = {
  regular: "3 random cards. The free daily pack, Vault packs and BB Level bonus packs are Regular.",
  team: "3 cards from one team. NFL Offense and Defense share one NFL limit.",
  player: "3 cards of one player, each from a different game of his.",
};

function Body({ onBoosts }: { onBoosts: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cards", "pack-settings"], queryFn: () => getPackSettings(), staleTime: 0 });
  const [s, setS] = useState<PackSettings | null>(null);
  const [tab, setTab] = useState<PackType>("regular");
  useEffect(() => { if (q.data && !s) setS(q.data); }, [q.data, s]);
  const save = useMutation({
    mutationFn: (next: PackSettings) => savePackSettingsFn({ data: next as unknown as Record<string, unknown> }),
    onSuccess: (r) => { setS(r); qc.setQueryData(["cards", "pack-settings"], r); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => { toast.error(e.message); void q.refetch(); },
  });
  if (!s) return <LoadingLine className="py-8 text-center text-sm text-muted-foreground">Loading…</LoadingLine>;

  const set = (next: PackSettings) => { setS(next); save.mutate(next); };
  const t = s[tab] as TypeSettings;
  const setT = (patch: Partial<TypeSettings>) => set({ ...s, [tab]: { ...s[tab], ...patch } } as PackSettings);

  return (
    <div className="mt-2 space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
        {PACK_TYPES.map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`h-10 rounded-lg text-[12px] font-bold uppercase ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {PACK_TYPE_LABEL[k]}{!s[k].enabled ? " · off" : ""}
          </button>
        ))}
      </div>
      <p className="text-[12px] text-muted-foreground">{TYPE_HINT[tab]}</p>

      <section className="divide-y divide-border rounded-2xl border border-border bg-surface-2/50 px-3">
        <Row title={`${PACK_TYPE_LABEL[tab]} packs`} hint={t.enabled ? "On for everyone" : "Hidden and can't be opened"}>
          <Switch checked={t.enabled} onCheckedChange={(v) => setT({ enabled: v })} />
        </Row>
        <Row title="Daily limit" hint={t.limitOn ? `${t.perDay} bought a day${tab === "regular" ? " (+ BB Level perk)" : ""}` : "Unlimited"}>
          <span className="flex items-center gap-2">
            {t.limitOn && <NumberBox value={t.perDay} min={0} max={100} onSave={(n) => setT({ perDay: n })} />}
            <Switch checked={t.limitOn} onCheckedChange={(v) => setT({ limitOn: v })} />
          </span>
        </Row>
        <Row title="Limit per sport" hint={t.perSport ? "NBA and NFL each get the limit" : "One limit across NBA and NFL"}>
          <Switch checked={t.perSport} onCheckedChange={(v) => setT({ perSport: v })} />
        </Row>
      </section>

      <section className="rounded-2xl border border-border bg-surface-2/50 px-3 py-1">
        <p className="pt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Prices (BB Points)</p>
        {PACK_KINDS.map((k: PackKind) => (
          <Row key={k} title={PACK_KIND_LABEL[k]}>
            <NumberBox value={t.prices[k]} min={1} onSave={(n) => setT({ prices: { ...t.prices, [k]: n } })} />
          </Row>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-surface-2/50 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Odds</p>
        <p className="mt-1 text-sm font-semibold">Luck for everyone</p>
        <p className="text-[11px] text-muted-foreground">Every finish above Base is this many times likelier in {PACK_TYPE_LABEL[tab]} packs. Stacks with a person's boost. Shown to players on the pack.</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[1, 1.5, 2, ...LUCK_STEPS.filter((x) => x > 2)].map((l) => (
            <button key={l} type="button" onClick={() => setT({ luck: l })} className={`h-8 rounded-full px-3 text-[12px] font-bold ${t.luck === l ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}>{l === 1 ? "Normal" : `${l}×`}</button>
          ))}
        </div>
        <div className="mt-2 divide-y divide-border">
          <Row title="Counts toward guarantees" hint="Holo+ in 3 packs, Gold Foil+ by the 20th. Off = these packs neither build nor use it.">
            <Switch checked={t.pity} onCheckedChange={(v) => setT({ pity: v })} />
          </Row>
          <Row title="Inserts" hint="City, Boom, Duo, Rookie, Milestone, Holiday">
            <Switch checked={t.inserts} onCheckedChange={(v) => setT({ inserts: v })} />
          </Row>
          <Row title="Moments" hint="Pack copies of Moments can be pulled">
            <Switch checked={t.moments} onCheckedChange={(v) => setT({ moments: v })} />
          </Row>
          <Row title="Black 1/1" hint="Off = a Black roll becomes a Superfractor">
            <Switch checked={t.black} onCheckedChange={(v) => setT({ black: v })} />
          </Row>
        </div>
      </section>

      {tab === "player" && (
        <section className="divide-y divide-border rounded-2xl border border-border bg-surface-2/50 px-3">
          <Row title="Must own his Player Card" hint={s.player.requireCard ? "Only owners can open his pack (you skip it when your limits are off)" : "Anyone can open any player's pack"}>
            <Switch checked={s.player.requireCard} onCheckedChange={(v) => set({ ...s, player: { ...s.player, requireCard: v } })} />
          </Row>
          <Row title="Games needed" hint="Card-worthy games (BB Score 30+) this season before a player has a pack">
            <NumberBox value={s.player.minGames} min={1} max={30} onSave={(n) => set({ ...s, player: { ...s.player, minGames: n } })} />
          </Row>
        </section>
      )}

      <section className="divide-y divide-border rounded-2xl border border-border bg-surface-2/50 px-3">
        <p className="pt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Everyone</p>
        <Row title="Free daily pack" hint={s.freeOn ? `${s.freePerDay} a day (+ BB Level perks and bonus packs)` : "Unlimited free packs"}>
          <span className="flex items-center gap-2">
            {s.freeOn && <NumberBox value={s.freePerDay} min={0} max={20} onSave={(n) => set({ ...s, freePerDay: n })} />}
            <Switch checked={s.freeOn} onCheckedChange={(v) => set({ ...s, freeOn: v })} />
          </span>
        </Row>
        <Row title="Total cap" hint={s.totalOn ? `${s.totalPerDay} bought packs a day across every type` : "Off — each type only has its own limit"}>
          <span className="flex items-center gap-2">
            {s.totalOn && <NumberBox value={s.totalPerDay} min={1} max={200} onSave={(n) => set({ ...s, totalPerDay: n })} />}
            <Switch checked={s.totalOn} onCheckedChange={(v) => set({ ...s, totalOn: v })} />
          </span>
        </Row>
        <Row title="Limits for me" hint={s.adminOn ? "Your account has the same limits as everyone" : "Your account is unlimited (every type)"}>
          <Switch checked={s.adminOn} onCheckedChange={(v) => set({ ...s, adminOn: v })} />
        </Row>
      </section>

      <section className="divide-y divide-border rounded-2xl border border-border bg-surface-2/50 px-3">
        <p className="pt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Boxes</p>
        <Row title="Pack boxes" hint={s.boxes.enabled ? "10 and 20 Regular packs at a discount. Box packs skip the daily pack limit and the guarantees." : "Hidden and can't be bought"}>
          <Switch checked={s.boxes.enabled} onCheckedChange={(v) => set({ ...s, boxes: { ...s.boxes, enabled: v } })} />
        </Row>
        <Row title="Boxes a day" hint="Per person, any size (your account skips this when Limits for me is off)">
          <NumberBox value={s.boxes.perDay} min={0} max={50} onSave={(n) => set({ ...s, boxes: { ...s.boxes, perDay: n } })} />
        </Row>
        {BOX_SIZES.map((size: BoxSize) => {
          const b = s.boxes.sizes[size];
          const setB = (patch: Partial<BoxSizeSettings>) => set({ ...s, boxes: { ...s.boxes, sizes: { ...s.boxes.sizes, [size]: { ...b, ...patch } } } });
          return (
            <div key={size} className="py-2">
              <Row title={`${size}-pack box`} hint={b.enabled ? `One pack in every box is ${FINISH_LABEL[b.hit]} or better` : "Off"}>
                <Switch checked={b.enabled} onCheckedChange={(v) => setB({ enabled: v })} />
              </Row>
              {PACK_KINDS.map((k: PackKind) => (
                <Row key={k} title={PACK_KIND_LABEL[k]} hint={`${boxSavings(b.prices[k], size, s.regular.prices[k])}% off ${size} packs`}>
                  <NumberBox value={b.prices[k]} min={1} max={1000000} onSave={(n) => setB({ prices: { ...b.prices, [k]: n } })} />
                </Row>
              ))}
              <p className="pt-1 text-[11px] font-semibold text-muted-foreground">Guaranteed hit</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {GIFT_FLOORS.filter((f) => f !== "moment" && f !== "black").map((f: GiftFloor) => (
                  <button key={f} type="button" onClick={() => setB({ hit: f })} className={`h-8 rounded-full px-3 text-[12px] font-bold ${b.hit === f ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}>{FINISH_LABEL[f]}+</button>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <Button type="button" variant="outline" className="h-11 w-full" onClick={onBoosts}>
        <Wand2 className="h-4 w-4" /> Per-person boosts (luck, floor, inserts, free packs)
      </Button>
      {save.isPending && <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…</p>}
    </div>
  );
}
