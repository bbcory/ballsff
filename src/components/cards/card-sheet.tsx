import { useEffect, useState } from "react";
import { ShareButton } from "@/components/chat/share-button";
import { momentShare, playerCardShare } from "./card-share";
import { useAuth } from "@/lib/auth";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pin, PinOff, Table2, UserRound, Zap } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { BoxScoreLink, MomentArt, PlayerCardArt, bestGameRef, momentGameRef, specFromCard, specFromMoment } from "./card-art-view";
import { MOMENT_PALETTE, cardImage, momentImage } from "@/lib/card-art";
import { CARD_TIERS, MOMENT_LABEL, TIER_LABEL, TIER_XP, tierIndex, tierProgress, type CardTier } from "@/lib/cards";
import { MATERIALS } from "@/lib/card-materials";
import type { CardArtSpec } from "@/lib/card-art";
import { setLockerSettings, type LockerCard, type OwnedMoment } from "@/lib/cards.functions";
import { CRAFT_COST, FINISH_LABEL, multiplierStat } from "@/lib/packs";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { craftSetCard } from "@/lib/packs.functions";
import { binderQuery, craftOptionsQuery } from "@/lib/packs-queries";
import type { SetCardView } from "@/lib/packs.server";
import { haptic } from "@/lib/haptics";
import { SetCardArt, specFromSetCard } from "./set-card-art";
import { SetCardSheet } from "./binder";
import { CardPayBlock } from "./player-hub";


export { SaveImageButton } from "./save-image-button";
import { SaveImageButton } from "./save-image-button";

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "card";
}

/** Full view of one Player Card: the card, how it levels, its Set Cards, Multipliers and Moments. */
export function CardSheet({
  card,
  owner,
  open,
  onOpenChange,
  editable = false,
  showcase = [],
}: {
  card: LockerCard | null;
  owner?: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editable?: boolean;
  showcase?: string[];
}) {
  const qc = useQueryClient();
  const { user: shareUser } = useAuth();
  const [side, setSide] = useState<"front" | "back">("front");
  const [moment, setMoment] = useState<OwnedMoment | null>(null);
  const [setCard, setSetCard] = useState<SetCardView | null>(null);
  const [crafting, setCrafting] = useState(false);
  /** A tier being previewed on the big card ("what am I working for"). */
  const [preview, setPreview] = useState<CardTier | null>(null);
  const binder = useQuery({ ...binderQuery(), enabled: open && editable });
  const craft = useQuery({ ...craftOptionsQuery(card?.sport ?? "nba", card?.athleteId ?? "0"), enabled: open && editable && crafting && Boolean(card) });

  useEffect(() => {
    if (card) { setSide("front"); setCrafting(false); setPreview(null); }
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const pinned = card ? showcase.includes(card.id) : false;
  const pin = useMutation({
    mutationFn: () => {
      const next = pinned ? showcase.filter((id) => id !== card!.id) : [...showcase.filter((id) => id !== card!.id), card!.id].slice(-3);
      return setLockerSettings({ data: { showcase: next } });
    },
    onSuccess: () => { toast.success(pinned ? "Removed from your profile." : "Pinned to your profile."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const make = useMutation({
    mutationFn: (gameId: string) => craftSetCard({ data: { sport: card!.sport, athleteId: card!.athleteId, gameId } }),
    onSuccess: () => { haptic("success"); toast.success("Card made. It's in your binder."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!card) return null;
  const baseSpec = { ...specFromCard(card, { owner }), setCards: card.collection.cards };
  const prog = tierProgress(card.xp);
  const spec = preview ? { ...baseSpec, tier: preview } : baseSpec;
  const mySetCards = (binder.data?.cards ?? []).filter((c) => c.sport === card.sport && c.athleteId === card.athleteId);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl uppercase tracking-wide">{card.name}</SheetTitle>
          </SheetHeader>

          <div className="mx-auto mt-1 flex w-full max-w-xs gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
            {(["front", "back"] as const).map((s) => (
              <button key={s} type="button" onClick={() => setSide(s)} className={`h-8 flex-1 rounded-md ${side === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {s === "front" ? "Card" : `Moments (${card.moments.length})`}
              </button>
            ))}
          </div>

          {side === "front" ? (
            <div className="mt-4 flex flex-col items-center gap-4">
              <div className="relative">
                <PlayerCardArt key={spec.tier} spec={spec} width={300} className="mx-auto" bestGame={preview ? null : bestGameRef(card)} reveal={Boolean(preview)} />
                {preview && (
                  <div className="absolute inset-x-0 -bottom-3 flex justify-center">
                    <button type="button" onClick={() => setPreview(null)} className="rounded-full border border-border bg-surface-2/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wide shadow-lg backdrop-blur">
                      Previewing {TIER_LABEL[preview]} · back to mine
                    </button>
                  </div>
                )}
              </div>

              <TierRoad card={card} spec={baseSpec} current={prog.tier} preview={preview} onPick={(t) => setPreview(t === prog.tier ? null : t)} />

              {editable && <CardPayBlock card={card} />}

              <div className="w-full max-w-sm space-y-1.5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-display text-xl uppercase">{TIER_LABEL[prog.tier]}</span>
                  <span className="text-[12px] text-muted-foreground tabular-nums">{Math.floor(card.xp).toLocaleString()} XP</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(prog.pct * 100)}%` }} />
                </div>
                <p className="text-[12px] text-muted-foreground">
                  {prog.next ? `${Math.ceil(prog.toNext).toLocaleString()} XP to ${TIER_LABEL[prog.next]}` : "Top tier reached. XP keeps counting."}
                  {" · "}Mint #{card.mint.toLocaleString()} of {Math.max(card.mint, card.minted).toLocaleString()}
                </p>
              </div>

              <div className="grid w-full max-w-sm grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-xl bg-surface-2 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">From his games</p>
                  <p className="font-display text-2xl">{Math.floor(card.liveXp).toLocaleString()}</p>
                  <p className="text-muted-foreground">{card.games} game{card.games === 1 ? "" : "s"} since you got him</p>
                </div>
                <div className="rounded-xl bg-surface-2 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">From Set Cards</p>
                  <p className="font-display text-2xl">{Math.floor(card.collection.xp).toLocaleString()}</p>
                  <p className="text-muted-foreground">{card.collection.cards} card{card.collection.cards === 1 ? "" : "s"} · {card.collection.sets} set{card.collection.sets === 1 ? "" : "s"} · ×{card.collection.multiplier.toFixed(2)}</p>
                </div>
              </div>

              <div className="w-full max-w-sm rounded-xl border border-border p-2.5 text-[12px]">
                <p className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5" /> Multipliers</span>
                  <span>{card.multipliers.length}/{card.slots} slots</span>
                </p>
                {card.multipliers.length === 0 ? (
                  <p className="mt-1 text-muted-foreground">None placed. {editable ? "Place one from your binder — it counts for his next game." : ""}</p>
                ) : (
                  <ul className="mt-1 space-y-0.5">
                    {card.multipliers.map((m) => <li key={m.id} className="font-semibold">{multiplierStat(m.sport, m.stat)?.label} ×{m.strength} · next game</li>)}
                  </ul>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground">Gold adds a 2nd slot, Diamond a 3rd.</p>
              </div>

              {editable && (
                <div className="w-full">
                  <p className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    <span>His Set Cards ({mySetCards.length})</span>
                    <button type="button" onClick={() => setCrafting((v) => !v)} className="normal-case tracking-normal text-primary">{crafting ? "Close" : "Make a card"}</button>
                  </p>
                  {crafting && (
                    <div className="mb-2 rounded-xl bg-surface-2 p-2.5 text-[12px]">
                      <p className="text-muted-foreground">Spend {CRAFT_COST} Set Points on a Standard card of one of his games in the live set{binder.data ? ` · you have ${binder.data.setPoints}` : ""}.</p>
                      {craft.isLoading ? <p className="mt-2 text-muted-foreground">Loading his games…</p> : !craft.data?.set ? <p className="mt-2 text-muted-foreground">No set is live right now.</p> : craft.data.options.length === 0 ? (
                        <p className="mt-2 text-muted-foreground">No games of his left to make in {craft.data.set.name}.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {craft.data.options.map((o) => (
                            <li key={o.gameId} className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate">{new Date(`${o.gameDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} · {o.finalScore || "Final"} · BB {o.bbScore.toFixed(1)}</span>
                              <Button type="button" size="sm" className="h-7 shrink-0" disabled={make.isPending || (binder.data?.setPoints ?? 0) < CRAFT_COST} onClick={() => make.mutate(o.gameId)}>Make · {CRAFT_COST}</Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {mySetCards.length === 0 ? (
                    <p className="rounded-xl bg-surface-2 p-3 text-center text-[12px] text-muted-foreground">No Set Cards of {card.name} yet. Open packs — every one you pull levels this card up.</p>
                  ) : (
                    <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
                      {mySetCards.map((c) => (
                        <button key={c.id} type="button" onClick={() => setSetCard(c)} className="w-24 shrink-0 snap-start text-left">
                          <SetCardArt spec={specFromSetCard(c)} width={96} interactive={false} />
                          <p className="mt-0.5 truncate text-[10px] font-semibold uppercase">{c.setName} · {c.cardType && c.cardType !== "base" ? `${CARD_TYPE_LABEL[c.cardType]} · ` : ""}{FINISH_LABEL[c.finish]}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-surface-2 p-2">
                  <p className="font-display text-xl">{card.games}</p>
                  <p className="text-[10px] uppercase text-muted-foreground">Games owned</p>
                </div>
                {bestGameRef(card) ? (
                  <BoxScoreLink game={bestGameRef(card)!} label="Open the box score from his best game" className="rounded-lg border border-primary/40 bg-surface-2 p-2">
                    <p className="font-display text-xl">{card.bestScore.toFixed(1)}</p>
                    <p className="flex items-center justify-center gap-1 text-[10px] uppercase text-primary"><Table2 className="h-3 w-3" /> Best game</p>
                  </BoxScoreLink>
                ) : (
                  <div className="rounded-lg bg-surface-2 p-2">
                    <p className="font-display text-xl">—</p>
                    <p className="text-[10px] uppercase text-muted-foreground">Best game</p>
                  </div>
                )}
                <div className="rounded-lg bg-surface-2 p-2">
                  <p className="font-display text-xl">{new Date(card.acquiredAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>
                  <p className="text-[10px] uppercase text-muted-foreground">Since</p>
                </div>
              </div>
              {card.moments.length === 0 ? (
                <p className="rounded-lg border border-border bg-surface-2 p-4 text-center text-[12px] text-muted-foreground">
                  No claimed Moment Cards of {card.name} yet. When he has a huge game, a Moment drops — owners hear about it an hour before claiming opens.
                </p>
              ) : (
                <div className="space-y-3">
                  {card.moments.map((m) => (
                    <button key={m.id} type="button" onClick={() => setMoment(m)} className="block w-full text-left">
                      <MomentArt spec={specFromMoment(m, m.copyNo)} width={520} interactive={false} className="mx-auto" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="mx-auto mt-5 grid w-full max-w-sm grid-cols-2 gap-2">
            <SaveImageButton make={() => cardImage(spec)} filename={`${slug(card.name)}-${card.tier}.png`} title={`${card.name} card`} />
            <ShareButton label="Send to a chat" className="col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface-1 px-3 text-sm font-semibold text-foreground active:bg-surface-2" share={() => playerCardShare(baseSpec, editable ? (shareUser?.id ?? null) : null)} image={() => cardImage(baseSpec)} filename={`${slug(card.name)}-${card.tier}.png`} />
            <Button asChild variant="secondary">
              <Link to="/live/player/$sport/$playerId" params={{ sport: card.sport, playerId: card.athleteId }} search={{ date: undefined }}>
                <UserRound className="h-4 w-4" /> Player page
              </Link>
            </Button>
            {editable && (
              <Button type="button" variant="ghost" className="col-span-2" disabled={pin.isPending} onClick={() => pin.mutate()}>
                {pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} {pinned ? "Remove from profile showcase" : "Pin to profile showcase"}
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <MomentSheet moment={moment} copyNo={moment?.copyNo ?? null} open={Boolean(moment)} onOpenChange={(o) => { if (!o) setMoment(null); }} />
      <SetCardSheet card={setCard} open={Boolean(setCard)} onOpenChange={(o) => { if (!o) setSetCard(null); }} />
    </>
  );
}

export function MomentSheet({ moment, copyNo, open, onOpenChange }: {
  moment: OwnedMoment | null;
  copyNo: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user: shareUser } = useAuth();
  if (!moment) return null;
  const spec = specFromMoment(moment, copyNo);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl uppercase tracking-wide" style={{ color: MOMENT_PALETTE[moment.rarity].accent }}>{MOMENT_LABEL[moment.rarity]} Moment Card</SheetTitle>
        </SheetHeader>
        <div className="mt-3 flex flex-col items-center gap-3">
          <MomentArt spec={spec} width={560} game={momentGameRef(moment)} />
          <p className="text-[11px] text-muted-foreground">Tap the card for that game's box score.</p>
          <p className="text-center text-[12px] text-muted-foreground">
            {moment.athleteName} · {moment.finalScore}{copyNo ? ` · Copy #${copyNo} of ${moment.copies}` : ""}
          </p>
          <BoxScoreLink game={momentGameRef(moment)} label="Open the box score" className="flex h-10 w-full max-w-sm items-center justify-center gap-2 rounded-md bg-secondary text-sm font-medium text-secondary-foreground">
            <Table2 className="h-4 w-4" /> Box score
          </BoxScoreLink>
          <SaveImageButton className="w-full max-w-sm" make={() => momentImage(spec)} filename={`${slug(moment.athleteName)}-moment.png`} title={`${moment.athleteName} Moment Card`} />
          <ShareButton label="Send to a chat" className="w-full max-w-sm inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface-1 px-3 text-sm font-semibold text-foreground active:bg-surface-2" share={() => momentShare(spec, shareUser?.id ?? null)} image={() => momentImage(spec)} filename={`${slug(moment.athleteName)}-moment.png`} />
        </div>
      </SheetContent>
    </Sheet>
  );
}


/**
 * Every material this card can become, in order. The one you have is lit; the
 * ones ahead show what they'll look like and how much XP is left. Tap any to
 * see it full-size on the big card.
 */
function TierRoad({ card, spec, current, preview, onPick }: { card: LockerCard; spec: CardArtSpec; current: CardTier; preview: CardTier | null; onPick: (t: CardTier) => void }) {
  const at = tierIndex(current);
  return (
    <div className="w-full max-w-sm">
      <p className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span>Tier road · tap to preview</span>
        <span>{at + 1} of {CARD_TIERS.length}</span>
      </p>
      <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CARD_TIERS.map((t, i) => {
          const reached = i <= at;
          const on = (preview ?? current) === t;
          const toGo = Math.max(0, Math.ceil(TIER_XP[t] - card.xp));
          return (
            <button
              key={t}
              type="button"
              onClick={() => onPick(t)}
              aria-label={`${TIER_LABEL[t]}${reached ? (t === current ? ", your tier" : ", reached") : `, ${toGo.toLocaleString()} XP to go`}`}
              className={`relative w-[72px] shrink-0 snap-start rounded-xl p-1 transition ${on ? "bg-surface-2 ring-2" : ""}`}
              style={on ? { boxShadow: `0 0 18px ${MATERIALS[t].glow}55`, ["--tw-ring-color" as string]: MATERIALS[t].glow } : undefined}
            >
              <div className={reached ? "" : "opacity-80"}>
                <PlayerCardArt spec={{ ...spec, tier: t }} width={64} interactive={false} />
              </div>
              <p className="mt-1 truncate text-center text-[10px] font-bold uppercase" style={{ color: reached ? MATERIALS[t].glow : undefined }}>{TIER_LABEL[t]}</p>
              <p className="truncate text-center text-[9px] text-muted-foreground tabular-nums">{t === current ? "You're here" : reached ? "Reached" : `${toGo.toLocaleString()} XP`}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
