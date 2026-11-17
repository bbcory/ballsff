/**
 * The launch pop-up's showcase screens, loaded only when the pop-up opens (it
 * pulls in the card renderer). One set of screens per launch; the last screen
 * is the free box when the launch has one. Cards 3.0 shows the real test look:
 * a live Black 1/1, three new finishes, the new pack and the five Cards tabs.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeftRight, Gift, Home, Layers, Loader2, Package, UserRound } from "lucide-react";

import { drawPackLab } from "@/lib/card-gl";
import { CARD_PAY_MULT } from "@/lib/card-pay";
import { CARD_TIERS, TIER_LABEL, type CardTier } from "@/lib/cards";
import { MATERIALS } from "@/lib/card-materials";
import { PlayerCardArt } from "@/components/cards/card-art-view";
import { drawPackPrint, packMasks, PACK_PH, PACK_PW } from "@/lib/card-print";
import type { LaunchId } from "@/lib/launches";
import type { BoxView } from "@/lib/pack-boxes.server";
import type { CardSetInfo } from "@/lib/packs";
import { haptic } from "@/lib/haptics";
import { boxSpec } from "@/components/cards/box-opening";
import { Box3D } from "@/components/cards/live-box";
import { LabCard, sampleSpec } from "@/components/cards/look-lab";
import { packSpec } from "@/components/cards/set-card-art";

export interface ShowcaseProps {
  launchId: LaunchId;
  name: string;
  set: CardSetInfo | null;
  /** Packs in the free box (0 = none to claim). */
  boxSize: number;
  claimed: boolean;
  /** The claimed box while it still has packs. */
  box: BoxView | null;
  claiming: boolean;
  startAtBox: boolean;
  preview: boolean;
  onClaim: () => void;
  onOpenBox: (box: BoxView) => void;
  onLater: () => void;
  onGoToCards: () => void;
  /** Free Player Cards this person can still pick (0–2). */
  freeCards: number;
  onPickPlayers: () => void;
}

interface Screen { kicker: string; title: string; body: string; art: ReactNode }

/** The new foil pack, drawn once as a still. */
function PackStill({ set, width }: { set: CardSetInfo | null; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !set) return;
    const spec = packSpec(set, "nfl_off");
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const key = `launch:pack:${spec.setName}`;
    const print = () => { const k = document.createElement("canvas"); k.width = PACK_PW; k.height = PACK_PH; const g = k.getContext("2d"); if (g) drawPackPrint(g, spec); return k; };
    drawPackLab(c, Math.round(width * d), Math.round(width * 1.6 * d), { tilt: [0.28, -0.12], time: 1 }, `${key}:p`, print, `${key}:m`, () => packMasks(spec));
    return () => { c.width = 1; c.height = 1; };
  }, [set, width]);
  return <canvas ref={ref} style={{ width, height: width * 1.6, borderRadius: 4 }} className="block" aria-label="The new pack" />;
}

const sampleCard = (tier: CardTier, name: string, pos: string, jersey: string, color: string, sport: "nfl" | "nba" = "nfl") => ({ sport, name, position: pos, team: "", jersey, tier, progress: 0.7, xp: 0, mint: 1, minted: 1, season: "2026", games: 0, bestScore: 0, moments: [], teamColor: color });

/** The five Cards tabs, each with one line on what's there. */
const NAV: Array<[typeof Home, string, string]> = [
  [Home, "Home", "Your free pack, your top earner, live Moments"],
  [UserRound, "Players", "Your Player Cards, what they earned, get new ones"],
  [Package, "Packs", "Free daily pack, more packs and boxes"],
  [Layers, "Binder", "Set Cards, Moments and rankings"],
  [ArrowLeftRight, "Trades", "Offers, the market and your wishlist"],
];

function NavTour() {
  const [on, setOn] = useState(1);
  const item = NAV[on] ?? NAV[0]!;
  return (
    <div className="w-[300px] rounded-[28px] border border-white/15 bg-black/55 p-3 shadow-2xl" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="flex h-[112px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-white/10 to-white/[0.02] px-4 text-center">
        <p className="font-display text-2xl uppercase leading-none">{item[1]}</p>
        <p className="mt-1.5 text-[12px] leading-snug text-white/70">{item[2]}</p>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {NAV.map(([Icon, label], i) => (
          <button key={label} type="button" onClick={() => setOn(i)} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[9px] font-bold uppercase ${i === on ? "bg-white/10 text-primary" : "text-white/55"}`}><Icon className="h-5 w-5" />{label}</button>
        ))}
      </div>
      <p className="mt-2 text-center text-[10px] uppercase tracking-widest text-white/40">Tap a tab</p>
    </div>
  );
}

function TierLadder() {
  return (
    <div className="grid w-[300px] grid-cols-2 gap-1.5">
      {CARD_TIERS.map((t) => {
        const c = MATERIALS[t].glow;
        return (
          <div key={t} className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: `color-mix(in oklab, ${c} 14%, rgba(0,0,0,.5))`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${c} 45%, transparent)` }}>
            <span className="flex items-center gap-2 text-[12px] font-bold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}` }} />{TIER_LABEL[t]}</span>
            <span className="font-display text-lg leading-none" style={{ color: c }}>{CARD_PAY_MULT[t]}x</span>
          </div>
        );
      })}
    </div>
  );
}

function Cards3Screens({ set }: { set: CardSetInfo | null }): Screen[] {
  const noop = () => undefined;
  return [
    {
      kicker: "Out now",
      title: "Cards 3.0 is here",
      body: "Every card rebuilt: real edges, stamped numbers and foil that lights up where the light hits. Tilt your phone.",
      art: <LabCard spec={sampleSpec(set, "black", "chase")} finish="black" width={206} live onFail={noop} />,
    },
    {
      kicker: "New · Player Cards",
      title: "Your cards pay now",
      body: "Every Player Card earns BB Points from each of its player's real games. The better he plays, the more it pays.",
      art: (
        <div className="relative h-[290px] w-[300px]">
          <div className="absolute left-0 top-8 w-[110px] -rotate-[10deg] opacity-85"><PlayerCardArt spec={sampleCard("gold", "Your WR", "WR", "1", "#fb4f14")} width={110} interactive={false} /></div>
          <div className="absolute right-0 top-8 w-[110px] rotate-[10deg] opacity-85"><PlayerCardArt spec={sampleCard("platinum", "Your Center", "C", "21", "#007a33", "nba")} width={110} interactive={false} /></div>
          <div className="absolute left-1/2 top-0 w-[150px] -translate-x-1/2"><PlayerCardArt spec={sampleCard("goat", "Your Star", "QB", "9", "#552583")} width={150} interactive={false} /></div>
          <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2">
            <span className="rounded-full bg-black/60 px-3 py-1 text-[12px] font-bold ring-1 ring-white/15">+22 a star NFL game</span>
            <span className="rounded-full bg-black/60 px-3 py-1 text-[12px] font-bold ring-1 ring-white/15">× up to 5x</span>
          </div>
        </div>
      ),
    },
    {
      kicker: "Level up · earn more",
      title: "Bronze 1x to Eclipse 5x",
      body: "Cards level up from his games and every Set Card of him you pull. Emerald and up get better odds in his Player packs; Diamond and Eclipse unlock a ring and title nobody can buy.",
      art: <TierLadder />,
    },
    {
      kicker: "Packs",
      title: "Rip it on the stage",
      body: "The pack drops onto a lit table. Tear it open, the cards rise out, and your best card comes last. Open the next one right from your results.",
      art: <div className="-rotate-6 drop-shadow-[0_24px_24px_rgba(0,0,0,0.7)]"><PackStill set={set} width={140} /></div>,
    },
    {
      kicker: "Getting around",
      title: "Five tabs",
      body: "Everything in Cards lives in five tabs at the bottom. Player Cards have their own tab now.",
      art: <NavTour />,
    },
  ];
}

export function LaunchShowcase(props: ShowcaseProps) {
  const { set, boxSize, claimed, box, claiming, preview, freeCards } = props;
  const screens = props.launchId === "cards3" ? Cards3Screens({ set }) : [];
  const hasBox = boxSize > 0 || Boolean(box);
  // The last screen is the gifts: the box (if the launch has one) and the free Player Cards.
  const hasGift = hasBox || freeCards > 0;
  const total = screens.length + (hasGift ? 1 : 0);
  const [i, setI] = useState(props.startAtBox && hasGift ? screens.length : 0);
  const onGift = hasGift && i === screens.length;
  const color = set?.color ?? "#e7c778";
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const go = (n: number) => { const k = Math.max(0, Math.min(total - 1, n)); if (k !== i) { haptic("light"); setI(k); } };
  const screen = screens[i];
  const cardsLine = freeCards > 1 ? `${freeCards} free Player Cards` : freeCards === 1 ? "A free Player Card" : "";
  const giftTitle = hasBox && !claimed ? `A free ${boxSize}-pack box` : hasBox && box ? "Your box is ready" : cardsLine || "You're all set";
  const giftBody = [
    hasBox ? (claimed ? (box ? `${box.packs.length} pack${box.packs.length === 1 ? "" : "s"} waiting. Pick NBA or NFL when you open it.` : "Your box is claimed. Any packs left are under Cards → Packs.") : `On us, for ${props.name}. Pick NBA or NFL when you open it.`) : "",
    freeCards > 0 ? `${hasBox ? "Plus " : ""}${freeCards > 1 ? `${freeCards} free Player Cards` : "a free Player Card"}: pick any NFL or NBA player and his card starts earning from his next game.` : "",
  ].filter(Boolean).join(" ");

  const btn = "h-12 w-full rounded-full text-base font-bold";
  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden text-white"
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => { const s = swipe.current; swipe.current = null; if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(i + (dx < 0 ? 1 : -1)); }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(80% 55% at 50% 30%, color-mix(in oklab, ${color} 30%, transparent), transparent 70%), #07080c` }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[46%] mix-blend-screen" style={{ background: "radial-gradient(60% 70% at 50% 0%, rgba(255,226,170,0.20), transparent 70%)" }} />

      {/* a quick way out from any screen */}
      <button type="button" onClick={props.onLater} className="absolute right-4 top-[max(1rem,var(--safe-top))] z-10 h-9 rounded-full bg-white/10 px-4 text-[12px] font-bold uppercase tracking-wide text-white/80 ring-1 ring-inset ring-white/15">{onGift ? "Later" : "Skip"}</button>

      <div className="relative flex flex-1 items-center justify-center pt-12">
        {onGift ? (
          <div className="relative flex flex-col items-center">
            {hasBox && set ? (
              <div style={{ perspective: 1200, "--tx": 0.3, "--ty": 0.15 } as CSSProperties} className="animate-[packFloat_3.6s_ease-in-out_infinite]">
                <Box3D spec={boxSpec(set, null, box?.size ?? boxSize, null)} width={freeCards > 0 ? 170 : 200} rx={-16} ry={-28} wrap={claimed ? 0 : 1} />
              </div>
            ) : !hasBox ? null : <Gift className="h-20 w-20 text-primary" />}
            {freeCards > 0 && (
              <div className={`relative flex justify-center ${hasBox ? "-mt-2" : ""}`}>
                {Array.from({ length: Math.min(2, freeCards) }, (_, k) => (
                  <div key={k} className="w-[96px]" style={{ transform: `rotate(${freeCards > 1 ? (k === 0 ? -8 : 8) : 0}deg) translateY(${hasBox ? 18 : 0}px)`, marginLeft: k ? -14 : 0 }}>
                    <PlayerCardArt spec={sampleCard(k === 0 ? "base" : "silver", k === 0 ? "Your pick" : "Your pick", k === 0 ? "QB" : "SF", k === 0 ? "1" : "2", k === 0 ? "#0b5cad" : "#c8102e", k === 0 ? "nfl" : "nba")} width={96} interactive={false} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : screen?.art}
      </div>

      <div className="relative px-6 pb-[max(1.25rem,var(--safe-bottom))] text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.28em]" style={{ color }}>{onGift ? (preview ? "Your launch gifts · preview" : "Your launch gifts") : screen?.kicker}</p>
        <p className="mt-1.5 font-display text-[34px] uppercase leading-none">{onGift ? giftTitle : screen?.title}</p>
        <p className="mx-auto mt-2 min-h-[54px] max-w-xs text-[13px] leading-snug text-white/70">{onGift ? giftBody : screen?.body}</p>

        <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Screens">
          {Array.from({ length: total }, (_, k) => (
            <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={`Screen ${k + 1}`} onClick={() => go(k)} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-white" : "w-1.5 bg-white/30"}`} />
          ))}
        </div>

        {onGift ? (
          <div className="mt-4 grid gap-2">
            {hasBox && !claimed && (
              <button type="button" disabled={claiming} onClick={props.onClaim} className={`flex items-center justify-center gap-2 bg-primary text-primary-foreground disabled:opacity-70 ${btn}`} style={{ boxShadow: `0 0 26px -6px ${color}` }}>
                {claiming ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gift className="h-5 w-5" />} {claiming ? "Packing your box…" : "Claim my free box"}
              </button>
            )}
            {hasBox && claimed && box && (
              <button type="button" onClick={() => props.onOpenBox(box)} className={`bg-primary text-primary-foreground ${btn}`} style={{ boxShadow: `0 0 26px -6px ${color}` }}>Open my box</button>
            )}
            {freeCards > 0 && (
              <button type="button" onClick={props.onPickPlayers} className={`${hasBox && (!claimed || box) ? "bg-white/10 text-white ring-1 ring-inset ring-white/20" : "bg-primary text-primary-foreground"} ${btn}`}>
                <span className="inline-flex items-center gap-2"><UserRound className="h-5 w-5" /> {freeCards > 1 ? "Pick my free players" : "Pick my free player"}</span>
              </button>
            )}
            {!(hasBox && (!claimed || box)) && freeCards === 0 && (
              <button type="button" onClick={props.onGoToCards} className={`bg-primary text-primary-foreground ${btn}`}>Go to Cards</button>
            )}
          </div>
        ) : (
          <button type="button" onClick={() => (i < total - 1 ? go(i + 1) : props.onGoToCards())} className={`mt-4 bg-primary text-primary-foreground ${btn}`}>
            {i < total - 1 ? (hasGift && i === total - 2 ? "See your gifts" : "Next") : "Take a look"}
          </button>
        )}
        <button type="button" onClick={props.onLater} className="mt-1.5 h-10 w-full text-sm font-semibold text-white/55">{onGift ? "Later" : "Close"}</button>
      </div>
    </div>
  );
}
