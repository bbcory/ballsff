/**
 * "How rare is each finish?" — a small sheet that explains every Set Card finish
 * from Base to Moment: what it looks like (live card), how often it drops per card
 * and per pack, which games it needs, and how many are printed. Open it from
 * anywhere with openRarityGuide(finish?); the host is mounted once in CardsShell.
 */
import { useEffect, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FINISHES, FINISH_LABEL, FINISH_POOL_MIN, FOIL_PITY, GOLD_PITY, finishRarity, type Finish } from "@/lib/packs";
import { FOILS } from "@/lib/card-materials";
import { CARD_TYPE_BLURB, CARD_TYPE_LABEL, INSERT_ODDS, INSERT_ORDER } from "@/lib/card-types";
import type { SetCardArtSpec } from "@/lib/card-art";
import { SetCardArt } from "./set-card-art";

const OPEN_EVENT = "bb:rarity-guide";

/** Open the rarity guide, optionally on one finish. */
export function openRarityGuide(finish?: Finish) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: finish ?? null }));
}

function sample(finish: Finish, set: { name: string; number: number; color: string; design: SetCardArtSpec["design"] }): SetCardArtSpec {
  const run = finishRarity(finish).printRun;
  return {
    design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, sport: "nba", name: "Big Night",
    position: "G", team: "BB", opponent: "OPP", jersey: "7", teamColor: "#1d428a",
    gameDate: "2026-11-05", finalScore: "W 118-110 vs OPP", statLine: { pts: 41, reb: 8, ast: 9, fg3m: 6 }, bbScore: 94.2, finish,
    serial: run ? Math.max(1, Math.round(run * 0.3)) : null, printRun: run, stamps: finish === "base" ? [] : ["pts40"],
  };
}

function oneIn(n: number, unit: string) {
  return n <= 1 ? `Most ${unit}s` : `1 in ${n.toLocaleString()} ${unit}s`;
}

/** 0–1 rarity for the meter (log scale, so Superfractor isn't a dot next to Base). */
function meter(f: Finish) {
  const p = finishRarity(f).perCard;
  return Math.min(1, Math.max(0.06, Math.log(1 / p) / Math.log(2600)));
}

export function RarityGuideHost({ set }: { set: { name: string; number: number; color: string; design: SetCardArtSpec["design"] } | null }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Finish>("holo");
  useEffect(() => {
    const on = (e: Event) => {
      const f = (e as CustomEvent<Finish | null>).detail;
      if (f && FINISHES.includes(f)) setPick(f);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, []);
  const s = set ?? { name: "Genesis", number: 1, color: "#ff7a1a", design: "pinstripe" as const };
  const r = finishRarity(pick);
  const foil = FOILS[pick];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">How rare is each finish?</SheetTitle></SheetHeader>
        <p className="mt-1 text-[12px] text-muted-foreground">The finish is the foil a Set Card is printed in. Rarer finishes take bigger games and add more XP to his Player Card. Tap one to see it.</p>

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          {open && <SetCardArt key={pick} spec={sample(pick, s)} width={118} />}
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl uppercase leading-none" style={{ color: foil.glow }}>{FINISH_LABEL[pick]}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">{foil.blurb}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
              <dt className="text-muted-foreground">Per card</dt><dd className="text-right font-semibold tabular-nums">{oneIn(r.oneInCards, "card")}</dd>
              <dt className="text-muted-foreground">Per pack</dt><dd className="text-right font-semibold tabular-nums">{r.perPack >= 0.5 ? "Most packs" : oneIn(r.oneInPacks, "pack")}</dd>
              <dt className="text-muted-foreground">Games</dt><dd className="text-right font-semibold">{pick === "moment" ? "Moment drops" : `BB ${FINISH_POOL_MIN[pick]}+`}</dd>
              <dt className="text-muted-foreground">Printed</dt><dd className="text-right font-semibold">{r.printRun ? `${r.printRun} per game` : "Unlimited"}</dd>
            </dl>
          </div>
        </div>

        <ul className="mt-3 space-y-1">
          {FINISHES.map((f) => {
            const fr = finishRarity(f);
            const on = f === pick;
            return (
              <li key={f}>
                <button type="button" onClick={() => setPick(f)} aria-pressed={on} className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${on ? "bg-primary/10 ring-1 ring-primary/50" : "bg-surface-2/60"}`}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: FOILS[f].glow, boxShadow: `0 0 8px ${FOILS[f].glow}` }} />
                  <span className="w-[86px] shrink-0 text-[12px] font-bold uppercase">{FINISH_LABEL[f]}</span>
                  <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${meter(f) * 100}%`, background: FOILS[f].glow }} />
                  </span>
                  <span className="w-[92px] shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{fr.oneInCards <= 1 ? "Common" : `1 in ${fr.oneInCards.toLocaleString()}`}{fr.printRun ? ` · /${fr.printRun}` : ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Inserts</h3>
        <ul className="mt-1 space-y-1">
          {INSERT_ORDER.map((t) => (
            <li key={t} className="rounded-xl bg-surface-2/60 px-2.5 py-2 text-[12px]">
              <span className="font-bold uppercase">{CARD_TYPE_LABEL[t]}</span> <span className="text-muted-foreground">· 1 in {Math.round(1 / INSERT_ODDS[t])} packs</span>
              <span className="block text-[11px] text-muted-foreground">{CARD_TYPE_BLURB[t]}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">An insert takes the place of one Set Card and keeps that card's finish, so a City Lights can also be Holo, Gold Foil or a Black 1/1.</p>
        <p className="mt-3 text-[11px] text-muted-foreground">Every pack has 3 Set Cards. Holo or better is guaranteed after {FOIL_PITY} packs without one, and Gold Foil or better by your {GOLD_PITY}th. Numbered finishes (/250 down to the 1/1) stop printing for a game once every copy is pulled.</p>
      </SheetContent>
    </Sheet>
  );
}
