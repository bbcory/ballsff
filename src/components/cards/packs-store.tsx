import { resetCountdown } from "@/lib/points";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box as BoxIcon, CalendarClock, Coins, Gem, Gift, Info, PackageOpen, Settings2, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { packStoreQuery, liveSetQuery } from "@/lib/packs-queries";
import { getPackLimits, markPackRevealed, myGiftPacks, myUnfinishedPacks, myVaultPacks, openGiftPackFn, openPackFn, openVaultPackFn, setPackLimits } from "@/lib/packs.functions";
import { VAULT_FLOORS, type VaultFloor } from "@/lib/points";
import { VaultPackChip } from "@/components/points/level-ladder";
import {
  BOUGHT_PACKS_PER_DAY,
  CRAFT_COST,
  DUPE_POINTS,
  FINISHES,
  FINISH_LABEL,
  FINISH_ODDS,
  FINISH_POOL_MIN,
  FOIL_PITY,
  FREE_PACKS_PER_DAY,
  GOLD_PITY,
  PRINT_RUN,
  MOMENT_PACK_COPIES,
  MULTIPLIER_ODDS,
  multiplierStatsFor,
  MULTIPLIER_STRENGTH,
  daysLeft,
  isHeld,
  pityStatus,
  type CardSetInfo,
} from "@/lib/packs";
import { PACK_KINDS, PACK_KIND_LABEL, giftPackName, giftPackPromise, type GiftPack, type PackKind } from "@/lib/packs";
import { haptic } from "@/lib/haptics";
import { PackArt, packSpec } from "./set-card-art";
import { PackOpening, type PackResult } from "./pack-opening";
import { LookLabEntry } from "./look-lab";
import { LaunchAdminEntry } from "@/components/launch/launch-admin";
import { LaunchClaimBanner } from "@/components/launch/launch-popup";
import { BoxShelf } from "./box-shelf";
import { openRarityGuide } from "./rarity-guide";
import { AdminOddsSheet } from "./admin-odds";
import { CARD_TYPE_LABEL, CITY_MIN, DUO_MIN, INSERT_ODDS, INSERT_ORDER } from "@/lib/card-types";
import { TopPulls } from "./top-pulls";
import { useConfirm } from "./confirm-sheet";
import { LoadingLine } from "@/components/loading";
import { AUTO_OPEN_KEY } from "./cards-intro";
import { PlayerPacks, TeamPacks, type TargetOpen } from "./targeted-packs";
import { PackSettingsSheet } from "./pack-settings-admin";
import { GiftPacksSheet } from "./gift-packs-admin";
import { GiftBoxSheet } from "./gift-box-admin";
import { useAdminIntent } from "@/lib/admin-intent";
import { PACK_TYPES, PACK_TYPE_LABEL, type PackType } from "@/lib/pack-types";
import { PACK_REWARD_LIST } from "@/lib/pack-rewards";

function pct(n: number) {
  const v = n * 100;
  return `${v >= 1 ? v.toFixed(v % 1 ? 1 : 0) : v.toFixed(1)}%`;
}

/** Published odds and every rule that decides what's in a pack. */
export function OddsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Pack odds</SheetTitle></SheetHeader>
        <div className="mt-2 space-y-4 text-[13px] leading-relaxed text-muted-foreground">
          <p>Every pack has <strong className="text-foreground">3 Set Cards and 1 Multiplier Card</strong>. These are the exact odds the server rolls from — the same for everyone, every pack.</p>
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wide"><tr><th className="py-1">Set Card finish</th><th className="py-1 text-right">Chance per card</th><th className="py-1 text-right">Games</th></tr></thead>
            <tbody>
              {[...FINISHES].reverse().map((f) => (
                <tr key={f} className="border-t border-border">
                  <td className="py-1.5 font-semibold text-foreground">{FINISH_LABEL[f]}</td>
                  <td className="py-1.5 text-right tabular-nums">{pct(FINISH_ODDS[f])}</td>
                  <td className="py-1.5 text-right">{f === "moment" ? "Moment drops" : `BB ${FINISH_POOL_MIN[f]}+`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="list-disc space-y-1 pl-5">
            <li>Numbered finishes per game: Cracked Ice {PRINT_RUN.ice}, Stained Glass {PRINT_RUN.glass}, Nebula {PRINT_RUN.nebula}, Gold Foil {PRINT_RUN.goldfoil}, Molten {PRINT_RUN.molten}, Superfractor {PRINT_RUN.super}, and a Black 1/1 is the only copy. Moments have {MOMENT_PACK_COPIES} pack copies (#6–#10); the other 5 are claimed from drops.</li>
            <li><strong className="text-foreground">Inserts:</strong> at most one per pack, in place of a Set Card, printed in whatever finish that card rolled. {INSERT_ORDER.map((t) => `${CARD_TYPE_LABEL[t]} 1 in ${Math.round(1 / INSERT_ODDS[t])} packs`).join(", ")}. Each only appears when a game qualifies: City Lights BB {CITY_MIN}+, Boom from monster stat lines, Milestone from a career high or triple-double, Rookie from first-year players, Duo when two teammates both hit BB {DUO_MIN}+, Holiday only the week of Christmas (NBA) or Thanksgiving (NFL). A Duo counts toward both players' Player Cards.</li>
            <li>If every copy of a finish is gone, or there's no game for it yet, that card drops one finish (Black 1/1 or Moment → Superfractor → Molten → Gold Foil → Nebula → Stained Glass → Cracked Ice → Refractor → Holo → Base).</li>
            <li>Cards come from <strong className="text-foreground">every game this season</strong> — opening night counts as much as last night. Bigger games show up more often within a finish. The same player never appears twice in one pack.</li>
            <li>NFL packs come two ways: <strong className="text-foreground">Offense</strong> (QBs, running backs, receivers and tight ends, kickers) and <strong className="text-foreground">Defense</strong> (every defensive player, 75 BB Points cheaper). Offensive linemen aren't in packs. Each pack's Multiplier matches its side.</li>
            <li><strong className="text-foreground">Team and Player packs:</strong> a Team pack's 3 cards all come from one team's games this season (3 different players); a Player pack's 3 cards are all one player, each from a different game (BB Score 30+). They use the same odds as Regular packs unless a different luck is shown on the pack, each has its own daily limit, and by default they don't count toward (or use) the guarantees below. Player packs don't include Moments. Free, Vault and bonus packs are Regular.</li>
            <li><strong className="text-foreground">Guarantees:</strong> Holo or better after {FOIL_PITY} packs in a row without one; Gold Foil or better on the {GOLD_PITY}th pack without one.</li>
            <li>Duplicates are kept as spares: trade them in the Trades tab, or recycle a spare into Set Points ({FINISHES.map((f) => `${FINISH_LABEL[f]} ${DUPE_POINTS[f]}`).join(", ")}). {CRAFT_COST} Set Points makes a Base card of any game this season you're missing in the live set.</li>
          </ul>
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wide"><tr><th className="py-1">Multiplier</th><th className="py-1 text-right">Chance</th><th className="py-1 text-right">Strength</th></tr></thead>
            <tbody>
              {(["goldfoil", "holo", "base"] as const).map((f) => (
                <tr key={f} className="border-t border-border">
                  <td className="py-1.5 font-semibold text-foreground">{FINISH_LABEL[f]}</td>
                  <td className="py-1.5 text-right tabular-nums">{pct(MULTIPLIER_ODDS[f])}</td>
                  <td className="py-1.5 text-right">×{MULTIPLIER_STRENGTH[f]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Each stat is equally likely. NBA: {multiplierStatsFor("nba").map((s) => s.label).join(", ")}. NFL Offense: {multiplierStatsFor("nfl_off").map((s) => s.label).join(", ")}. NFL Defense: {multiplierStatsFor("nfl_def").map((s) => s.label).join(", ")}. A Multiplier counts for one game: the next game that starts after you place it.</p>
          <p>A free pack every day, plus more with BB Points up to the daily limit shown on the Packs page. BB Points are earned in the app, can't be bought and have no cash value. Cards can be traded with other collectors, never for money or BB Points.</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SetBanner({ set, day }: { set: CardSetInfo; day: string }) {
  const left = daysLeft(set.endsOn, day);
  return (
    <div className="rounded-2xl border p-3" style={{ borderColor: `${set.color}66`, background: `linear-gradient(135deg, ${set.color}26, transparent 70%)` }}>
      <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: set.color }}>Set {String(set.number).padStart(2, "0")} · live now</p>
      <p className="font-display text-3xl uppercase leading-none">{set.name}</p>
      {set.tagline && <p className="mt-1 text-[12px] text-muted-foreground">{set.tagline}</p>}
      {!isHeld(set) && <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold"><CalendarClock className="h-3.5 w-3.5" /> {left} day{left === 1 ? "" : "s"} left · retires for good after {new Date(`${set.endsOn}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>}
    </div>
  );
}

/** Site admin only: three switches. On = the normal daily limit; off = unlimited. */
/** Ways to earn free packs around the app. */
function EarnPacks({ bonus }: { bonus: number }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/15 via-surface-2/60 to-surface-2/60">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 p-3 text-left">
        <span className="rounded-xl bg-primary/20 p-2"><Gift className="h-5 w-5 text-primary" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Earn free packs</span>
          <span className="block text-[11px] text-muted-foreground">{bonus > 0 ? `${bonus} earned pack${bonus === 1 ? "" : "s"} waiting — open ${bonus === 1 ? "it" : "them"} with the free pack button.` : "Streaks, matchup wins, Live Picks and Games all pay packs."}</span>
        </span>
        <span className="text-[11px] font-semibold text-primary">{open ? "Hide" : "How"}</span>
      </button>
      {open && (
        <ul className="divide-y divide-border/60 border-t border-border/60 px-3">
          {PACK_REWARD_LIST.map((r) => (
            <li key={r.key}>
              <Link to={r.to as never} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">{r.title}</span>
                  <span className="block text-[11px] text-muted-foreground">{r.how}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold uppercase ${r.kind === "vault" ? "bg-primary text-primary-foreground" : "bg-background/70"}`}>{r.kind === "vault" && r.floor ? `${FINISH_LABEL[r.floor]}+ pack` : "Free pack"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AdminPackLimits({ set }: { set: CardSetInfo | null }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cards", "pack-limits"], queryFn: () => getPackLimits(), staleTime: 30_000 });
  const save = useMutation({
    mutationFn: (next: { boughtOn: boolean; freeOn: boolean; adminOn: boolean }) => setPackLimits({ data: next }),
    onMutate: (next) => { qc.setQueryData(["cards", "pack-limits"], next); },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => { toast.error(e.message); void qc.invalidateQueries({ queryKey: ["cards", "pack-limits"] }); },
  });
  const lim = q.data;
  const [boosts, setBoosts] = useState(false);
  const [settings, setSettings] = useState(false);
  const [gifts, setGifts] = useState(false);
  const [giftBox, setGiftBox] = useState(false);
  // Admin search can open these sheets directly.
  useAdminIntent("pack-settings", () => setSettings(true));
  useAdminIntent("pack-boosts", () => setBoosts(true));
  useAdminIntent("pack-gifts", () => setGifts(true));
  if (!lim) return null;
  const rows = [
    { key: "boughtOn" as const, label: "Purchase limit", hint: lim.boughtOn ? `${BOUGHT_PACKS_PER_DAY} a day` : "Unlimited" },
    { key: "freeOn" as const, label: "Free limit", hint: lim.freeOn ? `${FREE_PACKS_PER_DAY} a day` : "Unlimited" },
    { key: "adminOn" as const, label: "Limits for me", hint: lim.adminOn ? "Same as everyone" : "Unlimited" },
  ];
  return (
    <section className="flex items-stretch gap-1.5 rounded-xl border border-primary/40 bg-primary/5 p-1.5" aria-label="Site admin pack limits">
      {rows.map((r) => (
        <label key={r.key} className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1.5 rounded-lg bg-surface-2 px-2 py-1.5">
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-bold">{r.label}</span>
            <span className="block truncate text-[10px] text-muted-foreground">{r.hint}</span>
          </span>
          <Switch checked={lim[r.key]} disabled={save.isPending} onCheckedChange={(on) => save.mutate({ ...lim, [r.key]: on })} aria-label={r.label} />
        </label>
      ))}
      <button type="button" onClick={() => setSettings(true)} className="flex shrink-0 flex-col items-center justify-center rounded-lg bg-primary px-2 text-[10px] font-bold uppercase tracking-wide text-primary-foreground" aria-label="Pack settings">
        <Settings2 className="h-4 w-4" /> Settings
      </button>
      <button type="button" onClick={() => setBoosts(true)} className="flex shrink-0 flex-col items-center justify-center rounded-lg bg-surface-2 px-2 text-[10px] font-bold uppercase tracking-wide text-primary" aria-label="Pack boosts">
        <Wand2 className="h-4 w-4" /> Boosts
      </button>
      <button type="button" onClick={() => setGifts(true)} className="flex shrink-0 flex-col items-center justify-center rounded-lg bg-surface-2 px-2 text-[10px] font-bold uppercase tracking-wide text-primary" aria-label="Gift packs">
        <Gift className="h-4 w-4" /> Gift
      </button>
      <button type="button" onClick={() => setGiftBox(true)} className="flex shrink-0 flex-col items-center justify-center rounded-lg bg-surface-2 px-2 text-[10px] font-bold uppercase tracking-wide text-primary" aria-label="Gift a box to a league">
        <BoxIcon className="h-4 w-4" /> Gift box
      </button>
      <GiftBoxSheet open={giftBox} onOpenChange={setGiftBox} set={set} />
      <AdminOddsSheet open={boosts} onOpenChange={setBoosts} />
      <GiftPacksSheet open={gifts} onOpenChange={setGifts} />
      <PackSettingsSheet open={settings} onOpenChange={setSettings} onBoosts={() => { setSettings(false); setBoosts(true); }} />
    </section>
  );
}

/** The Packs tab: live set, a pack per sport, guarantees and the open buttons. */
export function PacksStore() {
  const { user, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const store = useQuery({ ...packStoreQuery(), enabled: Boolean(user) });
  const live = useQuery({ ...liveSetQuery(), enabled: !user });
  const [sport, setSport] = useState<PackKind>("nba");
  const [packType, setPackType] = useState<PackType>("regular");
  const [odds, setOdds] = useState(false);
  const [opening, setOpening] = useState<{ set: CardSetInfo; sport: PackKind; free: boolean; vault?: boolean; gift?: boolean; resumed?: boolean; target?: TargetOpen; result: PackResult | null; failed: boolean; finished?: boolean } | null>(null);
  const vault = useQuery({ queryKey: ["points", "vault"], queryFn: () => myVaultPacks(), enabled: Boolean(user), staleTime: 30_000 });
  // Packs closed before every card was seen: reopen with the same cards.
  const unfinished = useQuery({ queryKey: ["cards", "unfinished"], queryFn: () => myUnfinishedPacks(), enabled: Boolean(user), staleTime: 15_000 });
  const gifts = useQuery({ queryKey: ["cards", "gifts"], queryFn: () => myGiftPacks(), enabled: Boolean(user), staleTime: 30_000 });
  const finishedRef = useRef(false);

  /** Every card seen: mark the pack done so it isn't offered again. */
  function finishOpening(packId: string | undefined) {
    finishedRef.current = true;
    setOpening((o) => (o ? { ...o, finished: true } : o));
    if (!packId) return;
    void markPackRevealed({ data: { packId } })
      .catch(() => markPackRevealed({ data: { packId } }).catch(() => null))
      .finally(() => { void qc.invalidateQueries({ queryKey: ["cards", "unfinished"] }); });
  }

  /** X before the end: nothing is lost. The cards are already yours; the pack waits to be finished. */
  function closeOpening() {
    const o = opening;
    setOpening(null);
    if (!o || finishedRef.current || o.failed) return;
    toast.success("Pack saved. Finish opening it from Packs. Same cards, nothing rerolls.");
    // The server may still be saving it: check again in a moment.
    void qc.invalidateQueries({ queryKey: ["cards", "unfinished"] });
    setTimeout(() => { void qc.invalidateQueries({ queryKey: ["cards", "unfinished"] }); }, 2500);
  }

  function resumePack(r: { packId: string; result: PackResult }) {
    finishedRef.current = false;
    haptic("medium");
    setOpening({ set: r.result.set, sport: r.result.kind, free: true, resumed: true, result: r.result, failed: false });
  }

  async function openGift(g: GiftPack, set: CardSetInfo | null | undefined, pick: PackKind) {
    if (!set) return;
    finishedRef.current = false;
    haptic("success");
    setOpening({ set, sport: g.kind ?? pick, free: true, gift: true, result: null, failed: false });
    try {
      const result = await openGiftPackFn({ data: { giftId: g.id, kind: g.kind ? null : pick } });
      setOpening((o) => (o ? { ...o, result } : o));
    } catch (e) {
      toast.error((e as Error).message);
      setOpening((o) => (o ? { ...o, failed: true } : o));
    } finally {
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
    }
  }
  const [confirmNode, confirm] = useConfirm();
  const autoTried = useRef(false);

  // Coming from the walkthrough's "Open my free pack": open it right away.
  useEffect(() => {
    const d = store.data;
    if (!d || autoTried.current) return;
    let wanted = false;
    try { wanted = sessionStorage.getItem(AUTO_OPEN_KEY) === "1"; sessionStorage.removeItem(AUTO_OPEN_KEY); } catch { /* private mode */ }
    autoTried.current = true;
    if (!wanted || !d.set || d.freeLeft <= 0) return;
    const pick: PackKind | null = d.available[sport] ? sport : PACK_KINDS.find((k) => d.available[k]) ?? null;
    if (!pick) return;
    setSport(pick);
    void openPack(true, pick, d.set);
  }, [store.data]); // eslint-disable-line react-hooks/exhaustive-deps

  async function openPack(free: boolean, sport: PackKind, set: CardSetInfo | null | undefined, target?: TargetOpen, skipConfirm = false) {
    const data = store.data;
    if (!set || !data) return;
    if (!free && !skipConfirm) {
      const t = data.types[target?.type ?? "regular"];
      const sp = sport === "nba" ? "nba" : "nfl";
      const price = t.prices[sport];
      const ok = await confirm({
        title: target ? `Open a ${target.label} pack?` : `Open a ${set.name} ${PACK_KIND_LABEL[sport]} pack?`,
        body: `${price.toLocaleString()} BB Points · ${t.unlimited ? "no daily limit on your account" : `${t.left[sp]} of ${t.limit} left today`}. Odds are on the Pack odds page.`,
        confirm: `Open · ${price.toLocaleString()}`,
      });
      if (!ok) return;
    }
    haptic("medium");
    finishedRef.current = false;
    setOpening({ set, sport, free, ...(target ? { target } : {}), result: null, failed: false });
    try {
      const result = await openPackFn({ data: { kind: sport, free, type: target?.type ?? "regular", target: target?.target ?? null } });
      setOpening((o) => (o ? { ...o, result } : o));
    } catch (e) {
      toast.error((e as Error).message);
      setOpening((o) => (o ? { ...o, failed: true } : o));
    } finally {
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
    }
  }

  async function openVault(floor: VaultFloor, sport: PackKind, set: CardSetInfo | null | undefined) {
    if (!set) return;
    haptic("success");
    finishedRef.current = false;
    setOpening({ set, sport, free: true, vault: true, result: null, failed: false });
    try {
      const result = await openVaultPackFn({ data: { kind: sport, floor } });
      setOpening((o) => (o ? { ...o, result } : o));
    } catch (e) {
      toast.error((e as Error).message);
      setOpening((o) => (o ? { ...o, failed: true } : o));
    } finally {
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
    }
  }

  if (!user) {
    const set = live.data?.set;
    return (
      <div className="space-y-4">
        {set && <SetBanner set={set} day={live.data!.day} />}
        {set && <div className="mx-auto w-48"><PackArt spec={packSpec(set, "nba")} width={192} /></div>}
        <div className="rounded-2xl border border-border bg-surface-2 p-5 text-center">
          <p className="font-display text-2xl uppercase">A free pack every day</p>
          <p className="mt-1 text-sm text-muted-foreground">3 Set Cards from real games and a Multiplier Card. Sign in to open yours.</p>
          <Button asChild className="mt-3"><Link to="/login">Sign in</Link></Button>
        </div>
      </div>
    );
  }
  if (store.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Loading packs…</LoadingLine>;
  const data = store.data;
  if (!data) return <p className="py-10 text-center text-sm text-muted-foreground">Couldn't load packs. Pull to refresh.</p>;
  const set = data.set;

  const open = (free: boolean) => openPack(free, sport, set);

  const pity = pityStatus(data.pity);
  const regularLeft = data.types.regular.left[sport === "nba" ? "nba" : "nfl"];
  const canBuy = regularLeft > 0 && data.balance >= data.prices[sport];
  const typeTabs = PACK_TYPES.filter((t) => data.types[t].enabled);

  return (
    <div className="space-y-4">
      {isSiteAdmin && <AdminPackLimits set={set ?? null} />}
      {isSiteAdmin && (
        <div className="grid grid-cols-2 gap-1.5">
          <LookLabEntry set={set ?? null} />
          <LaunchAdminEntry />
        </div>
      )}
      <LaunchClaimBanner />
      {set && typeTabs.length > 1 && (
        <div className="grid gap-1 rounded-2xl border border-border bg-surface-2/70 p-1" style={{ gridTemplateColumns: `repeat(${typeTabs.length}, minmax(0, 1fr))` }}>
          {typeTabs.map((t) => {
            const info = data.types[t];
            const left = Math.max(info.left.nba, info.left.nfl);
            return (
              <button key={t} type="button" onClick={() => setPackType(t)} className={`flex h-12 flex-col items-center justify-center rounded-xl leading-tight ${packType === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                <span className="text-[12px] font-bold uppercase tracking-wide">{PACK_TYPE_LABEL[t]}</span>
                <span className="text-[9px] font-semibold opacity-80">{t === "regular" ? "Random cards" : t === "team" ? "One team" : "One player"}{info.unlimited ? "" : ` · ${left} left`}</span>
              </button>
            );
          })}
        </div>
      )}
      {(unfinished.data?.packs ?? []).length > 0 && (
        <section className="rounded-2xl border border-primary/50 bg-primary/10 p-3" aria-label="Packs to finish">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-primary"><PackageOpen className="h-3.5 w-3.5" /> Finish opening</p>
          <ul className="mt-2 space-y-1.5">
            {unfinished.data!.packs.map((r) => (
              <li key={r.packId} className="flex items-center justify-between gap-2 rounded-xl bg-background/50 px-2.5 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">{r.result.set.name} · {PACK_KIND_LABEL[r.result.kind]}{r.result.type && r.result.type !== "regular" ? ` · ${PACK_TYPE_LABEL[r.result.type as PackType]}` : ""}</span>
                  <span className="block text-[11px] text-muted-foreground">Closed early {new Date(r.openedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Same cards when you reopen it.</span>
                </span>
                <Button type="button" size="sm" className="h-8 shrink-0" onClick={() => resumePack(r)}>Open</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {set && (gifts.data?.gifts ?? []).length > 0 && (
        <section className="rounded-2xl border border-warning/50 bg-[radial-gradient(120%_90%_at_0%_0%,color-mix(in_oklab,var(--warning)_18%,transparent),transparent_60%)] bg-surface-1 p-3" aria-label="Gift packs">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-warning"><Gift className="h-3.5 w-3.5" /> Gift packs from BB Sports</p>
          <ul className="mt-2 space-y-1.5">
            {gifts.data!.gifts.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-background/50 px-2.5 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">{giftPackName(g)}{g.kind ? ` · ${PACK_KIND_LABEL[g.kind]}` : ""}</span>
                  <span className="block text-[11px] text-muted-foreground">{giftPackPromise(g)}{g.note ? ` "${g.note}"` : ""}</span>
                </span>
                <Button type="button" size="sm" className="h-8 shrink-0" disabled={!g.kind && !data.available[sport]} onClick={() => void openGift(g, set, sport)}>
                  Open{g.kind ? "" : ` · ${PACK_KIND_LABEL[sport]}`}
                </Button>
              </li>
            ))}
          </ul>
          {gifts.data!.gifts.some((g) => !g.kind) && <p className="mt-1.5 text-[10px] text-muted-foreground">Free and never uses a daily pack. Packs without a sport open in the one picked below (NBA, Offense or Defense).</p>}
        </section>
      )}
      {user && <EarnPacks bonus={data.limits.bonus ?? 0} />}
      {set && packType !== "regular" && data.types[packType].enabled && (
        packType === "team"
          ? <TeamPacks set={set} info={data.types.team} balance={data.balance} onOpen={(t) => void openPack(false, t.kind, set, t)} />
          : <PlayerPacks set={set} info={data.types.player} balance={data.balance} onOpen={(t) => void openPack(false, t.kind, set, t)} />
      )}
      {set ? <SetBanner set={set} day={data.day} /> : (
        <div className="rounded-2xl border border-border bg-surface-2 p-5 text-center">
          <p className="font-display text-2xl uppercase">No set is live</p>
          <p className="mt-1 text-sm text-muted-foreground">{data.next ? `${data.next.name} opens ${new Date(`${data.next.startsOn}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}.` : "The next set is on the way."}</p>
        </div>
      )}

      {set && packType === "regular" && (
        // Computer (desk:): pack + open buttons on the left, vault/guarantees/top pulls on
        // the right. Same order as the phone's single column.
        <div className="space-y-4 desk:grid desk:grid-cols-[minmax(0,360px)_minmax(0,1fr)] desk:items-start desk:gap-6 desk:space-y-0">
          <div className="space-y-4 desk:sticky desk:top-24">
          <div className="flex gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
            {PACK_KINDS.map((s) => (
              <button key={s} type="button" onClick={() => setSport(s)} className={`flex h-10 flex-1 flex-col items-center justify-center rounded-md leading-tight ${sport === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                <span>{PACK_KIND_LABEL[s]}</span>
                <span className="text-[9px] font-semibold opacity-80">{data.prices[s].toLocaleString()} BB</span>
              </button>
            ))}
          </div>

          <div className="relative mx-auto w-full max-w-[230px]">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-full blur-2xl" style={{ background: `radial-gradient(circle, ${set.color}55, transparent 70%)` }} />
            <PackArt spec={packSpec(set, sport)} width={230} className="mx-auto animate-[packFloat_3.4s_ease-in-out_infinite]" />
          </div>

          {!data.available[sport] ? (
            <p className="rounded-xl bg-surface-2 p-3 text-center text-[12px] text-muted-foreground">No {PACK_KIND_LABEL[sport]} games this season yet. Packs open once the first games are final.</p>
          ) : (
            <div className="grid gap-2">
              <Button type="button" className="h-12 text-base" disabled={data.freeLeft <= 0} onClick={() => void open(true)}>
                <Gift className="h-5 w-5" /> {data.freeLeft > 50 ? "Open a free pack" : data.freeLeft > 1 ? `Open a free pack · ${data.freeLeft} left today` : data.freeLeft > 0 ? "Open today's free pack" : `Free pack opened · next in ${resetCountdown()}`}
              </Button>
              <Button type="button" variant="secondary" className="h-12" disabled={!canBuy} onClick={() => void open(false)}>
                <Coins className="h-4 w-4" /> Open a pack · {data.prices[sport].toLocaleString()} BB
                <span className="ml-1 text-[11px] font-normal text-muted-foreground">({data.types.regular.unlimited ? "no limit" : `${regularLeft} of ${data.limits.bought} left today`})</span>
              </Button>
              {regularLeft > 0 && data.balance < data.prices[sport] && <p className="text-center text-[11px] text-muted-foreground">You have {data.balance.toLocaleString()} BB Points.</p>}
              {data.total.on && <p className="text-center text-[11px] text-muted-foreground">{Math.max(0, data.total.perDay - data.total.used)} of {data.total.perDay} packs left today across every type.</p>}
            </div>
          )}
          </div>

          <div className="min-w-0 space-y-4">

          {data.available[sport] && (() => {
            const counts = (vault.data?.vault ?? {}) as Partial<Record<VaultFloor, number>>;
            const owned = [...VAULT_FLOORS].reverse().filter((f) => (counts[f] ?? 0) > 0);
            if (!owned.length) return null;
            return (
              <section className="rounded-2xl border border-warning/40 bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--warning)_16%,transparent),transparent_60%)] bg-surface-1 p-3">
                <div className="flex items-baseline justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-warning">Your Vault</p>
                  <Link to="/points" search={{ tab: "levels" }} className="text-[11px] font-semibold text-muted-foreground">BB Level rewards</Link>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {owned.map((f) => (
                    <li key={f} className="flex items-center justify-between gap-2 rounded-xl bg-background/50 px-2.5 py-2">
                      <VaultPackChip floor={f} count={counts[f] ?? 0} />
                      <Button type="button" size="sm" className="h-8 shrink-0" onClick={() => void openVault(f, sport, set)}>
                        Open · {PACK_KIND_LABEL[sport]}
                      </Button>
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-[10px] text-muted-foreground">Free, never uses your daily pack. Pick NBA, Offense or Defense above first.</p>
              </section>
            );
          })()}

          <BoxShelf set={set} kind={sport} balance={data.balance} available={data.available[sport]} />

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-xl bg-surface-2 p-2.5">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" /> Guarantees</p>
              <p className="mt-0.5 font-semibold">{pity.goldGuaranteed ? "Gold Foil+ guaranteed next pack" : `Gold Foil+ guaranteed in ${pity.goldIn} packs`}</p>
              <p className="text-muted-foreground">{pity.foilGuaranteed ? "Holo+ guaranteed next pack" : "Holo+ within 3 packs"}</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-2.5">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"><Sparkles className="h-3.5 w-3.5" /> Set Points</p>
              <p className="mt-0.5 font-semibold">{data.setPoints.toLocaleString()}</p>
              <p className="text-muted-foreground">{CRAFT_COST} makes a card you're missing</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="w-full" onClick={() => openRarityGuide()}><Gem className="h-4 w-4" /> How rare is each?</Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => setOdds(true)}><Info className="h-4 w-4" /> Odds and rules</Button>
          </div>
          <TopPulls />
          </div>
        </div>
      )}

      {data.next && set && (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-2/60 p-3">
          <div className="w-14 shrink-0"><PackArt spec={packSpec(data.next, sport)} width={56} interactive={false} /></div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Next set</p>
            <p className="font-display text-xl uppercase leading-none">{data.next.name}</p>
            <p className="text-[12px] text-muted-foreground">Opens {new Date(`${data.next.startsOn}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>
          </div>
        </div>
      )}

      <OddsSheet open={odds} onOpenChange={setOdds} />
      {confirmNode}
      {opening && (
        <PackOpening
          set={opening.set}
          sport={opening.sport}
          result={opening.result}
          failed={opening.failed}
          resumed={Boolean(opening.resumed)}
          onFinished={() => finishOpening(opening.result?.packId)}
          onClose={closeOpening}
          {...(!opening.result || opening.vault || opening.gift || opening.resumed
            ? {}
            : opening.target
              ? (() => {
                  const t = data.types[opening.target.type];
                  const left = t.left[opening.sport === "nba" ? "nba" : "nfl"] - 1;
                  const price = t.prices[opening.sport];
                  return left > 0 && data.balance - price >= price
                    ? { onAgain: () => { const tg = opening.target!; setOpening(null); setTimeout(() => void openPack(false, tg.kind, set, tg, true), 50); }, againLabel: `Open another · ${price.toLocaleString()} BB` }
                    : {};
                })()
            : data.freeLeft - (opening.free ? 1 : 0) > 0
              // Free packs left (or free packs unlimited): the next one is free too.
              ? { onAgain: () => { setOpening(null); setTimeout(() => void open(true), 50); }, againLabel: "Open another · free" }
              : regularLeft - (opening.free ? 0 : 1) > 0
                ? { onAgain: () => { setOpening(null); setTimeout(() => void open(false), 50); }, againLabel: `Open another · ${data.prices[opening.sport].toLocaleString()} BB` }
                : {})}
        />
      )}
    </div>
  );
}
