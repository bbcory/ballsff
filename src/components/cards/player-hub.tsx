/**
 * Player Cards, front and centre (Cards 3.0): what your cards earned, how Card
 * Pay works, and what each tier gives. Used by the Players tab, Cards Home and
 * the card sheet. Numbers come from card-pay.ts (the same rules the server pays
 * with) and the Locker's ledger summary; nothing is computed twice.
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Coins, Gift, Sparkles, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CARD_PAY_MULT, multLabel, nextMult, payTable, tierPerks } from "@/lib/card-pay";
import { MATERIALS } from "@/lib/card-materials";
import { CARD_TIERS, TIER_LABEL, tierIndex, tierProgress, type CardTier } from "@/lib/cards";
import type { LockerCard, LockerPay } from "@/lib/cards.functions";
import { PlayerCardArt, specFromCard } from "./card-art-view";
import { Eyebrow, LedPanel, Pedestal } from "./stage-ui";

const OPEN = "bb-card-pay-guide";

/** Open the "How Card Pay works" sheet from anywhere in Cards. */
export function openCardPayGuide() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN));
}

/** A tier's own colour (the material's glow), for chips and bars. */
export function tierColor(tier: CardTier): string {
  return MATERIALS[tier]?.glow ?? "var(--primary)";
}

/** "2x" chip in the tier's colour. */
export function MultChip({ tier, className = "" }: { tier: CardTier; className?: string }) {
  const c = tierColor(tier);
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${className}`} style={{ color: c, background: `color-mix(in oklab, ${c} 16%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${c} 45%, transparent)` }}>
      {multLabel(tier)}
    </span>
  );
}

/** The best card to lead with: pinned first, else highest tier, then XP. */
export function leadCard(cards: LockerCard[], showcase: string[] = []): LockerCard | null {
  const pinned = showcase.map((id) => cards.find((c) => c.id === id)).find(Boolean);
  if (pinned) return pinned;
  return [...cards].sort((a, b) => tierIndex(b.tier) - tierIndex(a.tier) || b.xp - a.xp)[0] ?? null;
}

/** One line: "+84 last night · 1,240 all-time". */
export function payLine(pay: LockerPay | undefined, cards: LockerCard[]): string {
  const all = cards.reduce((n, c) => n + (c.pointsEarned ?? 0), 0);
  const night = pay?.yesterday ?? 0;
  if (!night && !all) return "Every card earns BB Points from its player's games";
  return `${night ? `+${night.toLocaleString()} last night · ` : ""}${all.toLocaleString()} earned all-time`;
}

/**
 * The Players tab header and the Home hero: your lead card big on a lit
 * pedestal, two more fanned behind it, and what your cards earned.
 */
export function PlayerHero({ cards, pay, showcase, freeCards, onOpen, compact = false }: {
  cards: LockerCard[];
  pay: LockerPay | undefined;
  showcase?: string[] | undefined;
  freeCards: number;
  onOpen?: ((c: LockerCard) => void) | undefined;
  /** Home: links to the Players tab instead of opening the card. */
  compact?: boolean;
}) {
  const lead = leadCard(cards, showcase);
  if (!lead) return <FirstCardHero freeCards={freeCards} />;
  const color = tierColor(lead.tier);
  const others = [...cards].filter((c) => c.id !== lead.id).sort((a, b) => tierIndex(b.tier) - tierIndex(a.tier) || b.xp - a.xp).slice(0, 2);
  const prog = tierProgress(lead.xp);
  const next = nextMult(lead.tier);
  const topCard = pay?.top ? cards.find((c) => c.id === pay.top!.cardId) : null;
  const w = compact ? 168 : 196;
  const card = (
    <div className="relative mx-auto" style={{ width: w + 96, height: Math.round(w * 1.4) + 6 }}>
      {others.map((c, i) => (
        <div key={c.id} className="absolute top-5 opacity-80" style={{ [i === 0 ? "left" : "right"]: 0, transform: `rotate(${i === 0 ? -9 : 9}deg)`, width: Math.round(w * 0.62) } as React.CSSProperties}>
          <PlayerCardArt spec={specFromCard(c)} width={Math.round(w * 0.62)} interactive={false} />
        </div>
      ))}
      <div className="absolute left-1/2 top-0 -translate-x-1/2" style={{ width: w }}>
        <PlayerCardArt spec={{ ...specFromCard(lead), setCards: lead.collection.cards }} width={w} interactive={!compact} />
      </div>
    </div>
  );
  return (
    <LedPanel led={color} glow className="px-4 pb-4 pt-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Eyebrow color={color}>Your Player Cards · {cards.length}</Eyebrow>
          <p className="font-display text-[30px] uppercase leading-none">{pay?.yesterday ? `+${pay.yesterday.toLocaleString()} last night` : "Cards that pay"}</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {topCard && pay?.top ? `${topCard.name} led with ${pay.top.amount.toLocaleString()}. ` : ""}
            {payLine(pay, cards).replace(/^\+[\d,]+ last night · /, "")}
          </p>
        </div>
        <button type="button" onClick={openCardPayGuide} className="shrink-0 rounded-full bg-background/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground ring-1 ring-inset ring-border/70">How it pays</button>
      </div>

      <div className="mt-4">
        {compact ? (
          <Link to="/cards" search={{ view: "locker", u: undefined }} className="block"><Pedestal color={color}>{card}</Pedestal></Link>
        ) : (
          <button type="button" className="block w-full" onClick={() => onOpen?.(lead)} aria-label={`Open ${lead.name}`}><Pedestal color={color}>{card}</Pedestal></button>
        )}
      </div>

      <div className="mt-2 text-center">
        <p className="font-display text-2xl uppercase leading-none">{lead.name}</p>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color }}>
          {TIER_LABEL[lead.tier]} <MultChip tier={lead.tier} />
          {lead.lastPay && <span className="text-foreground/80">· +{lead.lastPay.amount} last game</span>}
        </p>
      </div>
      {next && (
        <div className="mx-auto mt-3 max-w-xs">
          <div className="h-2 overflow-hidden rounded-full bg-background/70 ring-1 ring-inset ring-border/60">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.round(prog.pct * 100)}%`, background: `linear-gradient(90deg, ${color}, ${tierColor(next.tier)})`, boxShadow: `0 0 10px ${color}` }} />
          </div>
          <p className="mt-1.5 text-center text-[11px] text-muted-foreground">{Math.ceil(prog.toNext).toLocaleString()} XP to {TIER_LABEL[next.tier]} · earns {next.mult}x</p>
        </div>
      )}

      {compact ? (
        <Button asChild className="mt-4 h-12 w-full rounded-full text-[15px] font-bold" style={{ boxShadow: `0 0 24px -8px ${color}` }}>
          <Link to="/cards" search={{ view: "locker", u: undefined }}>See my players</Link>
        </Button>
      ) : null}
      {freeCards > 0 && <FreeCardsRow freeCards={freeCards} />}
    </LedPanel>
  );
}

/** No cards yet: the pitch, with the free ones front and centre. */
function FirstCardHero({ freeCards }: { freeCards: number }) {
  const sample = (tier: CardTier, name: string, pos: string, jersey: string, color: string, sport: "nfl" | "nba" = "nfl") => ({ sport, name, position: pos, team: "", jersey, tier, progress: 0.6, xp: 0, mint: 1, minted: 1, season: "2026", games: 0, bestScore: 0, moments: [], teamColor: color });
  return (
    <LedPanel led="var(--primary)" glow className="px-4 pb-5 pt-4 text-center">
      <Eyebrow color="var(--primary)">Player Cards</Eyebrow>
      <p className="font-display text-[30px] uppercase leading-none">{freeCards > 1 ? `${freeCards} free Player Cards` : freeCards === 1 ? "A free Player Card" : "Collect your players"}</p>
      <p className="mx-auto mt-1 max-w-xs text-[13px] text-muted-foreground">Pick any NFL or NBA player. His card earns BB Points from every game he plays, and earns more as it levels up.</p>
      <div className="relative mx-auto mt-4 h-[210px] w-[280px]">
        <div className="absolute left-0 top-6 w-[104px] -rotate-12 opacity-85"><PlayerCardArt spec={sample("silver", "Your WR", "WR", "1", "#fb4f14")} width={104} interactive={false} /></div>
        <div className="absolute right-0 top-6 w-[104px] rotate-12 opacity-85"><PlayerCardArt spec={sample("platinum", "Your Center", "C", "21", "#007a33", "nba")} width={104} interactive={false} /></div>
        <div className="absolute left-1/2 top-0 w-[136px] -translate-x-1/2"><PlayerCardArt spec={sample("goat", "Your Star", "QB", "9", "#552583")} width={136} interactive={false} /></div>
      </div>
      <Button asChild className="mt-2 h-14 w-full rounded-full text-base font-bold" style={{ boxShadow: "0 0 26px -6px var(--primary)" }}>
        <Link to="/cards" search={{ view: "players", u: undefined }}><Gift className="h-5 w-5" /> {freeCards > 0 ? (freeCards > 1 ? "Pick my free players" : "Pick my free player") : "Get a player"}</Link>
      </Button>
      <button type="button" onClick={openCardPayGuide} className="mt-2 h-9 w-full text-[12px] font-bold uppercase tracking-wide text-muted-foreground">How Card Pay works</button>
    </LedPanel>
  );
}

/** "You have 2 free Player Cards" row. */
export function FreeCardsRow({ freeCards }: { freeCards: number }) {
  if (freeCards <= 0) return null;
  return (
    <Link to="/cards" search={{ view: "players", u: undefined }} className="mt-3 flex items-center gap-3 rounded-2xl bg-primary/10 px-3 py-2.5 ring-1 ring-inset ring-primary/40">
      <Gift className="h-5 w-5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold">{freeCards > 1 ? `${freeCards} free Player Cards waiting` : "1 free Player Card waiting"}</span>
        <span className="block text-[11px] text-muted-foreground">Any NFL or NBA player</span>
      </span>
      <span className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-primary-foreground">Pick</span>
    </Link>
  );
}

/** Card sheet block: what this card earns and what its tier gives. */
export function CardPayBlock({ card }: { card: LockerCard }) {
  const perks = tierPerks(card.tier);
  const next = nextMult(card.tier);
  const color = tierColor(card.tier);
  return (
    <LedPanel led={color} className="w-full max-w-sm p-3">
      <div className="flex items-center justify-between gap-2">
        <Eyebrow color={color}>Card Pay</Eyebrow>
        <MultChip tier={card.tier} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-background/60 p-2 ring-1 ring-inset ring-border/60">
          <p className="font-display text-2xl leading-none">{(card.pointsEarned ?? 0).toLocaleString()}</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Earned all-time</p>
        </div>
        <div className="rounded-2xl bg-background/60 p-2 ring-1 ring-inset ring-border/60">
          <p className="font-display text-2xl leading-none">{card.lastPay ? `+${card.lastPay.amount}` : "—"}</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Last game</p>
        </div>
      </div>
      <ul className="mt-3 space-y-1.5">
        {perks.lines.map((l) => (
          <li key={l} className="flex items-start gap-2 text-[12px]"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color }} />{l}</li>
        ))}
      </ul>
      {next && <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground"><TrendingUp className="h-3.5 w-3.5" /> {TIER_LABEL[next.tier]} earns {next.mult}x{tierPerks(next.tier).lines.length > perks.lines.length ? " and unlocks more" : ""}.</p>}
    </LedPanel>
  );
}

/** "How Card Pay works": mounted once in the Cards section; opened with openCardPayGuide(). */
export function CardPayGuideHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);
  const nfl = payTable("nfl");
  const nba = payTable("nba");
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">How Card Pay works</SheetTitle></SheetHeader>
        <div className="mt-3 space-y-3 text-[13px]">
          <p className="text-muted-foreground">Every Player Card you own earns BB Points from each of its player's real games. The better his game (BB Score), the more it pays, and the card's tier multiplies it. Points land as soon as the game's final is in, and you get one alert in the morning.</p>
          <LedPanel className="overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              <span>Tier</span><span className="text-right">Multiplier</span><span className="text-right">NFL star</span><span className="text-right">NBA star</span>
            </div>
            {CARD_TIERS.map((t, i) => (
              <div key={t} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 border-t border-border/50 px-3 py-2">
                <span className="flex items-center gap-2 font-bold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor(t), boxShadow: `0 0 8px ${tierColor(t)}` }} />{TIER_LABEL[t]}</span>
                <span className="text-right font-bold">{CARD_PAY_MULT[t]}x</span>
                <span className="text-right tabular-nums">{nfl[i]?.pay}</span>
                <span className="text-right tabular-nums">{nba[i]?.pay}</span>
              </div>
            ))}
          </LedPanel>
          <p className="text-[12px] text-muted-foreground">"Star" = a BB Score 65 game. NBA plays 3–4 times a week, so a week comes out about even. Games under BB Score 30 pay nothing. Big games (85, 90, 95) add 15, 20 or 30 before the multiplier. Up to 1,000 a day from cards.</p>
          <div className="space-y-1.5">
            <Eyebrow>Tier perks</Eyebrow>
            <p className="flex items-start gap-2"><Coins className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Higher tiers earn more every game (above).</p>
            <p className="flex items-start gap-2"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Emerald and up: better foil odds in that player's own Player packs (15% at Emerald up to 2x at Eclipse).</p>
            <p className="flex items-start gap-2"><Gift className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Diamond and Eclipse: a profile ring and title nobody can buy.</p>
          </div>
          <p className="text-[12px] text-muted-foreground">Cards level up from their player's games and from every Set Card of him you pull. BB Points have no cash value.</p>
          <Button asChild className="h-12 w-full rounded-full font-bold" onClick={() => setOpen(false)}><Link to="/cards" search={{ view: "players", u: undefined }}>Get a player</Link></Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
