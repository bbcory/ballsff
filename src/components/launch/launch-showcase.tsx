/**
 * The launch pop-up's showcase screens, loaded only when the pop-up opens (it
 * pulls in the card renderer). One set of screens per launch; the last screen
 * is the free box when the launch has one. Cards 3.0 shows the real test look:
 * a live Black 1/1, three new finishes, the new pack and the five Cards tabs.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeftRight, Gem, Gift, Home, Layers, Loader2, Package } from "lucide-react";

import { drawPackLab } from "@/lib/card-gl";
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

function Cards3Screens({ set }: { set: CardSetInfo | null }): Screen[] {
  const noop = () => undefined;
  const tabs: Array<[typeof Home, string]> = [[Home, "Home"], [Package, "Packs"], [Layers, "Collection"], [Gem, "Moments"], [ArrowLeftRight, "Trades"]];
  return [
    {
      kicker: "Out now",
      title: "Cards 3.0 is here",
      body: "Every card rebuilt. Real edges, stamped numbers, and foil that only lights up where the light hits. Tilt your phone.",
      art: <LabCard spec={sampleSpec(set, "black", "chase")} finish="black" width={206} live onFail={noop} />,
    },
    {
      kicker: "New finishes",
      title: "Chrome, Prism, Etch, Apex",
      body: "The old rainbow foils are gone. Gold is re-struck in real gold, and Stained Glass, Nebula and Molten come alive.",
      art: (
        <div className="relative h-[250px] w-[300px]">
          {([["prism", "allen", -12, 0], ["etch", "sga", 0, 1], ["gold", "chase", 12, 2]] as const).map(([f, who, rot, i]) => (
            <div key={f} className="absolute top-3" style={{ left: 18 + i * 78, transform: `rotate(${rot}deg) translateY(${i === 1 ? -10 : 8}px)`, zIndex: i === 1 ? 2 : 1 }}>
              <LabCard spec={sampleSpec(set, f, who)} finish={f} width={112} live={false} onFail={noop} />
            </div>
          ))}
        </div>
      ),
    },
    {
      kicker: "The Break Table",
      title: "Open packs at the table",
      body: "Rip the foil, read the edges before you flip (white, black or gold), and watch the serial get stamped onto your numbered cards.",
      art: <div className="-rotate-6 drop-shadow-[0_24px_24px_rgba(0,0,0,0.7)]"><PackStill set={set} width={140} /></div>,
    },
    {
      kicker: "Cards section",
      title: "Everything in five tabs",
      body: "A new Home with today's pack and live Moments, everything you own in one Collection, and Moments always one tap away.",
      art: (
        <div className="w-[260px] rounded-[28px] border border-white/15 bg-black/50 p-3 shadow-2xl">
          <div className="h-[120px] rounded-2xl bg-gradient-to-b from-white/10 to-white/[0.02]" />
          <div className="mt-3 grid grid-cols-5 gap-1">
            {tabs.map(([Icon, label], i) => (
              <div key={label} className={`flex flex-col items-center gap-1 text-[9px] font-bold uppercase ${i === 0 ? "text-primary" : "text-white/55"}`}><Icon className="h-5 w-5" />{label}</div>
            ))}
          </div>
        </div>
      ),
    },
  ];
}

export function LaunchShowcase(props: ShowcaseProps) {
  const { set, boxSize, claimed, box, claiming, preview } = props;
  const screens = props.launchId === "cards3" ? Cards3Screens({ set }) : [];
  const hasBox = boxSize > 0 || Boolean(box);
  const total = screens.length + (hasBox ? 1 : 0);
  const [i, setI] = useState(props.startAtBox && hasBox ? screens.length : 0);
  const onBox = hasBox && i === screens.length;
  const color = set?.color ?? "#e7c778";
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const go = (n: number) => { const k = Math.max(0, Math.min(total - 1, n)); if (k !== i) { haptic("light"); setI(k); } };
  const screen = screens[i];

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden text-white"
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => { const s = swipe.current; swipe.current = null; if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(i + (dx < 0 ? 1 : -1)); }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(80% 55% at 50% 30%, color-mix(in oklab, ${color} 30%, transparent), transparent 70%), #07080c` }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[46%] mix-blend-screen" style={{ background: "radial-gradient(60% 70% at 50% 0%, rgba(255,226,170,0.20), transparent 70%)" }} />

      <div className="relative flex flex-1 items-center justify-center pt-12">
        {onBox ? (
          set ? (
            <div style={{ perspective: 1200, "--tx": 0.3, "--ty": 0.15 } as CSSProperties} className="animate-[packFloat_3.6s_ease-in-out_infinite]">
              <Box3D spec={boxSpec(set, null, box?.size ?? boxSize, null)} width={200} rx={-16} ry={-28} wrap={claimed ? 0 : 1} />
            </div>
          ) : <Gift className="h-20 w-20 text-primary" />
        ) : screen?.art}
      </div>

      <div className="relative px-6 pb-[max(1.25rem,var(--safe-bottom))] text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.28em]" style={{ color }}>{onBox ? (preview ? "Launch gift · preview" : "Launch gift") : screen?.kicker}</p>
        <p className="mt-1.5 font-display text-[34px] uppercase leading-none">{onBox ? (claimed ? "Your box is ready" : `A free ${boxSize}-pack box`) : screen?.title}</p>
        <p className="mx-auto mt-2 min-h-[54px] max-w-xs text-[13px] leading-snug text-white/70">
          {onBox
            ? claimed
              ? box ? `${box.packs.length} pack${box.packs.length === 1 ? "" : "s"} waiting. Pick NBA or NFL when you open it.` : "You've already claimed this box. Any packs left are under Cards → Packs."
              : `On us, for ${props.name}. Pick NBA or NFL when you open it. One per person.`
            : screen?.body}
        </p>

        <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Screens">
          {Array.from({ length: total }, (_, k) => (
            <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={`Screen ${k + 1}`} onClick={() => go(k)} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-white" : "w-1.5 bg-white/30"}`} />
          ))}
        </div>

        {onBox ? (
          claimed ? (
            <button type="button" onClick={() => (box ? props.onOpenBox(box) : props.onGoToCards())} className="mt-4 h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground">{box ? "Open it now" : "Go to Cards"}</button>
          ) : (
            <button type="button" disabled={claiming} onClick={props.onClaim} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-bold text-primary-foreground disabled:opacity-70">
              {claiming ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gift className="h-5 w-5" />} {claiming ? "Packing your box…" : "Claim my free box"}
            </button>
          )
        ) : (
          <button type="button" onClick={() => (i < total - 1 ? go(i + 1) : props.onGoToCards())} className="mt-4 h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground">
            {i < total - 1 ? (hasBox && i === total - 2 ? "See your gift" : "Next") : "Take a look"}
          </button>
        )}
        <button type="button" onClick={props.onLater} className="mt-1.5 h-10 w-full text-sm font-semibold text-white/55">{onBox && claimed ? "Later" : onBox ? "Not now" : "Close"}</button>
      </div>
    </div>
  );
}
