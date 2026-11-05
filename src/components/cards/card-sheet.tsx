import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Pin, PinOff, Table2, UserRound } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { BoxScoreLink, MomentArt, PlayerCardArt, bestGameRef, momentGameRef, specFromCard, specFromMoment } from "./card-art-view";
import { MOMENT_PALETTE, cardImage, momentImage } from "@/lib/card-art";
import { MOMENT_LABEL, TIER_LABEL, editionStyle, seasonLabel, tierProgress } from "@/lib/cards";
import { setCardEdition, setLockerSettings, type LockerCard, type OwnedMoment } from "@/lib/cards.functions";


/** Save a canvas image through the share sheet (phone) or a download (desktop). */
export function SaveImageButton({ make, filename, title, label = "Save image", className = "" }: {
  make: () => Promise<Blob | null>;
  filename: string;
  title: string;
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const blob = await make();
          if (!blob) throw new Error("no image");
          const { shareImage } = await import("@/lib/story-card");
          await shareImage(blob, filename, title);
        } catch {
          toast.error("Couldn't make the image. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {label}
    </Button>
  );
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "card";
}

/** Full view of one Player Card: front with editions, back with Moments. */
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
  const [side, setSide] = useState<"front" | "back">("front");
  const [season, setSeason] = useState<string>("");
  const [moment, setMoment] = useState<OwnedMoment | null>(null);

  useEffect(() => {
    if (card) { setSeason(card.displaySeason); setSide("front"); }
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const display = useMutation({
    mutationFn: (s: string) => setCardEdition({ data: { cardId: card!.id, season: s } }),
    onSuccess: () => { toast.success("Edition set."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const pinned = card ? showcase.includes(card.id) : false;
  const pin = useMutation({
    mutationFn: () => {
      const next = pinned ? showcase.filter((id) => id !== card!.id) : [...showcase.filter((id) => id !== card!.id), card!.id].slice(-3);
      return setLockerSettings({ data: { showcase: next } });
    },
    onSuccess: () => { toast.success(pinned ? "Removed from your profile." : "Pinned to your profile."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!card) return null;
  const chosen = season || card.displaySeason;
  const spec = specFromCard(card, { season: chosen, owner });
  const prog = tierProgress(card.xp);
  const edition = editionStyle(chosen);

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
                {s === "front" ? "Card" : `Moment Cards (${card.moments.length})`}
              </button>
            ))}
          </div>

          {side === "front" ? (
            <div className="mt-4 flex flex-col items-center gap-4">
              <PlayerCardArt spec={spec} width={300} className="mx-auto" bestGame={bestGameRef(card)} />
              {card.bestGameId && <p className="-mt-2 text-[11px] text-muted-foreground">Tap "Best game" on the card for that box score.</p>}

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

              {card.editions.length > 0 && (
                <div className="w-full">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Season editions</p>
                  <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
                    {card.editions.map((s) => (
                      <button key={s} type="button" onClick={() => setSeason(s)} className={`w-24 shrink-0 snap-start rounded-xl p-1 text-left ${s === chosen ? "ring-2 ring-primary" : ""}`}>
                        <PlayerCardArt spec={specFromCard(card, { season: s })} width={88} interactive={false} />
                        <p className="mt-1 truncate text-[10px] font-semibold uppercase">{seasonLabel(card.sport, s)}</p>
                        <p className="truncate text-[10px] text-muted-foreground">{editionStyle(s).name}{s === card.displaySeason ? " · showing" : ""}</p>
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">Every season you hold this card unlocks that season's design.</p>
                  {editable && chosen !== card.displaySeason && (
                    <Button type="button" className="mt-2 w-full" disabled={display.isPending} onClick={() => display.mutate(chosen)}>
                      Show the {seasonLabel(card.sport, chosen)} {edition.name} edition
                    </Button>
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
                  No Moment Cards of {card.name} yet. When he has a huge game, a 5-copy Moment Card drops — and as an owner you get the first hour to claim it.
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
    </>
  );
}

export function MomentSheet({ moment, copyNo, open, onOpenChange }: {
  moment: OwnedMoment | null;
  copyNo: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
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
        </div>
      </SheetContent>
    </Sheet>
  );
}
