/**
 * Site admin: send the same gift box to everyone in a league — size, juiced odds,
 * optional guaranteed hit and a note. Everyone gets a "gift from <you>" pop-up and picks
 * their sport (NBA / NFL Offense / NFL Defense) when they open it. Regular packs only.
 */
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Loader2, Users } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { askConfirm } from "@/components/confirm-host";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { FINISH_LABEL, type CardSetInfo, type GiftFloor } from "@/lib/packs";
import { giftOddsRows, hitLabel, oneIn } from "@/lib/pack-boxes";
import { giftBoxSetupFn, sendGiftBoxesFn } from "@/lib/packs.functions";
import { Box3D } from "./live-box";
import { JuicedBadge, boxSpec } from "./box-opening";

const SIZES = [5, 10, 20];
const HITS: (GiftFloor | null)[] = [null, "holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "black"];

export function GiftBoxSheet({ open, onOpenChange, set }: { open: boolean; onOpenChange: (o: boolean) => void; set: CardSetInfo | null }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { leagues, activeLeagueId } = useActiveLeague();
  const [leagueId, setLeagueId] = useState<string | null>(activeLeagueId);
  useEffect(() => { if (open && !leagueId) setLeagueId(activeLeagueId); }, [open, activeLeagueId, leagueId]);
  const [size, setSize] = useState(10);
  const [luck, setLuck] = useState(3);
  const [hit, setHit] = useState<GiftFloor | null>("goldfoil");
  const [note, setNote] = useState("");
  const [includeMe, setIncludeMe] = useState(false);
  const [juiced, setJuiced] = useState(true);

  const setup = useQuery({
    queryKey: ["gift-box-setup", leagueId],
    queryFn: () => giftBoxSetupFn({ data: { leagueId } }),
    enabled: open,
  });
  const members = setup.data?.members ?? [];
  const recipients = members.filter((m) => includeMe || m.userId !== user?.id);
  const rows = useMemo(() => giftOddsRows(luck, size), [luck, size]);
  const leagueName = leagues.find((l) => l.id === leagueId)?.name ?? "League";

  const send = useMutation({
    mutationFn: () => sendGiftBoxesFn({ data: { leagueId: leagueId!, size, luck, hit, note, includeMe, juiced } }),
    onSuccess: (r) => {
      toast.success(`Sent ${r.sent} gift box${r.sent === 1 ? "" : "es"}. Everyone gets a pop-up.`);
      void qc.invalidateQueries({ queryKey: ["gift-box-setup"] });
      void qc.invalidateQueries({ queryKey: ["gift-box-popup"] });
      void qc.invalidateQueries({ queryKey: ["cards", "boxes"] });
      setNote("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmSend = async () => {
    if (!leagueId || !recipients.length) return;
    const ok = await askConfirm({
      title: `Send ${recipients.length} gift box${recipients.length === 1 ? "" : "es"}?`,
      description: `${leagueName}: each person gets a ${size}-pack box with ${luck}× better odds${hit ? ` and 1 ${hitLabel(hit)}` : ""}${note.trim() ? `, with your note` : ""}. ${juiced ? "It shows as JUICED." : "The boost is kept a surprise."} It's free for them and can't be undone once opened.`,
      confirmLabel: "Send boxes",
    });
    if (ok) send.mutate();
  };

  const chip = (on: boolean) => `h-9 rounded-lg border px-3 text-xs font-semibold ${on ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom)+1rem)]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2"><Gift className="h-4 w-4 text-primary" /> Gift a box to a league</SheetTitle>
        </SheetHeader>

        {setup.data && !setup.data.ready && (
          <p className="mt-3 rounded-lg border border-warning/50 bg-warning/10 px-3 py-2 text-xs text-warning">Gift boxes need the latest update published first.</p>
        )}

        <div className="mt-3 space-y-4">
          {/* who */}
          <section className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">League</p>
            <select value={leagueId ?? ""} onChange={(e) => setLeagueId(e.target.value || null)} className="h-11 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm">
              {leagues.map((l) => <option key={l.id} value={l.id}>{l.name}{l.sport && l.sport !== "nfl" ? ` (${l.sport.toUpperCase()})` : ""}</option>)}
            </select>
            <div className="rounded-xl bg-surface-2 px-3 py-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold"><Users className="h-3.5 w-3.5" /> {setup.isLoading ? "Loading members…" : `${recipients.length} of ${members.length} members get one`}</p>
              {members.length > 0 && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{recipients.map((m) => m.name).join(", ") || "Nobody"}</p>}
            </div>
            <label className="flex items-center justify-between text-sm">
              <span>Send one to me too</span>
              <Switch checked={includeMe} onCheckedChange={setIncludeMe} aria-label="Send one to me too" />
            </label>
          </section>

          {/* the box */}
          {set && (
            <div className="flex h-[130px] items-center justify-center rounded-xl bg-[radial-gradient(circle_at_50%_45%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_70%)]" style={{ perspective: 1100, "--tx": 0.3, "--ty": 0.15 } as CSSProperties}>
              <Box3D spec={boxSpec(set, null, size, hit, luck, juiced)} width={150} rx={-16} ry={-28} wrap={1} />
            </div>
          )}

          <section className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Packs in the box</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {SIZES.map((n) => <button key={n} type="button" className={chip(size === n)} onClick={() => setSize(n)}>{n}</button>)}
              <input
                type="number" inputMode="numeric" min={1} max={30} value={size}
                onChange={(e) => setSize(Math.max(1, Math.min(30, Math.round(Number(e.target.value) || 1))))}
                className="num h-9 w-16 rounded-lg border border-border bg-surface-2 px-2 text-center text-sm"
                aria-label="Packs in the box"
              />
              <span className="text-[11px] text-muted-foreground">1–30 · {size * 3} cards</span>
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Odds boost</p>
              <p className="font-display text-xl text-primary">{luck}× better</p>
            </div>
            <Slider value={[luck]} min={1} max={10} step={0.5} onValueChange={(v) => setLuck(v[0] ?? 1)} aria-label="Odds boost" />
            <p className="text-[11px] text-muted-foreground">Every finish above Base is this many times likelier, on every card in the box. 1× = normal odds.</p>
            <div className="overflow-hidden rounded-xl border border-border">
              <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 bg-surface-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                <span>Finish</span><span className="text-right">Per card</span><span className="w-20 text-right">In the box</span>
              </div>
              {rows.map((r) => (
                <div key={r.finish} className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3 border-t border-border px-3 py-1.5 text-xs">
                  <span className="font-semibold">{FINISH_LABEL[r.finish]}</span>
                  <span className="num text-right">{oneIn(r.perCard)}{luck > 1 && <span className="ml-1 text-[10px] text-muted-foreground line-through">{oneIn(r.normalPerCard)}</span>}</span>
                  <span className="num w-20 text-right font-semibold text-primary">{Math.round(r.inBox * 100)}%</span>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Guaranteed hit (one pack)</p>
            <div className="flex flex-wrap gap-1.5">
              {HITS.map((h) => <button key={h ?? "none"} type="button" className={chip(hit === h)} onClick={() => setHit(h)}>{h ? FINISH_LABEL[h] : "None"}</button>)}
            </div>
            {hit && <p className="text-[11px] text-muted-foreground">One random pack's best card is {hitLabel(hit)}.</p>}
          </section>

          <section className="space-y-1.5 rounded-xl border border-border p-3">
            <label className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-semibold">Show that it's juiced {juiced && <JuicedBadge luck={luck} />}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">{juiced ? "The box gets a neon JUICED sticker, the back lists the boosted odds, and the pop-up says how much better." : "The box looks like a normal box. The better odds still apply, as a surprise."}</span>
              </span>
              <Switch checked={juiced} onCheckedChange={setJuiced} aria-label="Show that it's juiced" />
            </label>
          </section>

          <section className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your note</p>
            <Textarea value={note} maxLength={240} onChange={(e) => setNote(e.target.value)} placeholder="Good luck in the draft, boys." className="min-h-[80px]" />
            <p className="text-right text-[10px] text-muted-foreground">{note.length}/240</p>
          </section>

          <p className="text-[11px] text-muted-foreground">Everyone picks NBA, NFL Offense or NFL Defense when they open it. Regular packs only (no player or team packs). Box packs don't use daily limits or count toward the guarantees.</p>

          <Button type="button" className="h-12 w-full text-base font-bold" disabled={!leagueId || !recipients.length || send.isPending || setup.data?.ready === false} onClick={() => void confirmSend()}>
            {send.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : `Send to ${recipients.length} ${recipients.length === 1 ? "person" : "people"}`}
          </Button>

          {(setup.data?.recent ?? []).length > 0 && (
            <section className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Sent lately</p>
              {(setup.data?.recent ?? []).map((g) => (
                <div key={`${g.leagueId}-${g.at}`} className="rounded-lg bg-surface-2 px-3 py-2 text-xs">
                  <p className="font-semibold">{leagues.find((l) => l.id === g.leagueId)?.name ?? "League"} · {g.boxes} box{g.boxes === 1 ? "" : "es"} · {g.size} packs · {g.luck}×{g.juiced ? " juiced" : " (hidden)"}{g.hit ? ` · 1 ${FINISH_LABEL[g.hit as GiftFloor] ?? g.hit}` : ""}</p>
                  <p className="text-[11px] text-muted-foreground">{new Date(g.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {g.opened} opened{g.note ? ` · “${g.note.slice(0, 50)}”` : ""}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

