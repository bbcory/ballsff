/**
 * The Cards section frame: its own top bar state (Cards tab lit), a backdrop
 * lit by the live set's color with fine engraved rings, a header with your
 * numbers, and the section tabs. Makes Cards feel like its own place rather
 * than a page inside Scores or Fantasy.
 */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, BookOpen, Coins, Gem, Layers, Move3d, Package, Sparkles, Trophy, Users, Volume2, VolumeX } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { PageTransition } from "@/components/page-transition";
import { useAuth } from "@/lib/auth";
import { packBadgeQuery } from "@/lib/packs-queries";
import { myLockerQuery } from "@/lib/cards-queries";
import { myPointsQuery } from "@/components/points-pill";
import { openCardsIntro } from "./cards-intro";
import { RarityGuideHost } from "./rarity-guide";
import { TopPullAlerts } from "./top-pulls";
import { getHidePulls, setHidePulls } from "@/lib/packs.functions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { requestGyro, useCardPrefs, useGyro } from "./card-motion";
import { tradeBadgeQuery } from "@/lib/card-trades-queries";
import { TradeBuilderHost } from "./trades/trade-builder";
import { TradeDetailHost } from "./trades/trade-detail";
import { CardsShellV3, useCards3 } from "./cards-shell-v3";

/** Sound and motion for the live cards, plus the one tap iOS needs before cards follow the phone. */
export function CardControls() {
  const [prefs, setPrefs] = useCardPrefs();
  const { user } = useAuth();
  const qc = useQueryClient();
  const hide = useQuery({ queryKey: ["cards", "hide-pulls"], queryFn: () => getHidePulls(), enabled: Boolean(user), staleTime: 300_000 });
  const toggleHide = useMutation({
    mutationFn: (next: boolean) => setHidePulls({ data: { hide: next } }),
    onSuccess: (r) => { qc.setQueryData(["cards", "hide-pulls"], r); void qc.invalidateQueries({ queryKey: ["cards", "top-pulls"] }); },
  });
  const gyro = useGyro(prefs.motion);
  const chip = "flex h-8 items-center gap-1 rounded-full border border-border bg-surface-2/80 px-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <button type="button" className={chip} aria-pressed={prefs.sound} onClick={() => setPrefs({ sound: !prefs.sound })}>{prefs.sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />} Sound {prefs.sound ? "on" : "off"}</button>
      <button type="button" className={chip} aria-pressed={prefs.motion} onClick={() => setPrefs({ motion: !prefs.motion })}><Move3d className="h-3.5 w-3.5" /> Motion {prefs.motion ? "on" : "off"}</button>
      {prefs.motion && gyro === "needs-tap" && <button type="button" className={`${chip} border-primary/50 text-primary`} onClick={() => void requestGyro()}>Tilt with my phone</button>}
      {user && hide.data && <button type="button" className={chip} aria-pressed={hide.data.hide} disabled={toggleHide.isPending} onClick={() => toggleHide.mutate(!hide.data.hide)}><EyeOff className="h-3.5 w-3.5" /> {hide.data.hide ? "My pulls hidden" : "Hide my pulls"}</button>}
    </div>
  );
}

export const CARD_VIEWS = ["packs", "players", "locker", "binder", "trades", "rankings", "drops", "home"] as const;
export type CardView = (typeof CARD_VIEWS)[number];

const TABS: Record<CardView, { label: string; icon: typeof Layers }> = {
  packs: { label: "Packs", icon: Package },
  players: { label: "Players", icon: Users },
  locker: { label: "Locker", icon: Layers },
  binder: { label: "Binder", icon: BookOpen },
  trades: { label: "Trades", icon: ArrowLeftRight },
  rankings: { label: "Rankings", icon: Trophy },
  drops: { label: "Moments", icon: Gem },
  home: { label: "Home", icon: Sparkles },
};

/** The current section's tab row. Home belongs to the Cards 3.0 preview only. */
const CLASSIC_VIEWS = CARD_VIEWS.filter((v) => v !== "home");

const FALLBACK_COLOR = "#ff7a1a";

/** The Cards section frame: the Cards 3.0 preview for the site admin with the preview on, else the current one. */
export function CardsShell(props: { view: CardView | null; title?: string; children: ReactNode; tabs?: boolean }) {
  const preview = useCards3();
  return preview ? <CardsShellV3 {...props} /> : <CardsShellClassic {...props} />;
}

function CardsShellClassic({ view, title, children, tabs = true }: { view: CardView | null; title?: string; children: ReactNode; tabs?: boolean }) {
  const { user } = useAuth();
  const badge = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const locker = useQuery({ ...myLockerQuery(), enabled: Boolean(user) });
  const points = useQuery({ ...myPointsQuery(), enabled: Boolean(user) });
  const trades = useQuery({ ...tradeBadgeQuery(), enabled: Boolean(user) });
  const incoming = trades.data?.incoming ?? 0;
  const set = badge.data?.set ?? null;
  const color = set?.color ?? FALLBACK_COLOR;
  const cards = locker.data?.cards ?? [];
  const setCards = cards.reduce((a, c) => a + c.collection.cards, 0);

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-background">
      {/* Backdrop: the live set's light from above, plus engraved rings. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-0" style={{ background: `radial-gradient(120% 60% at 50% -10%, ${color}40, transparent 60%), radial-gradient(80% 50% at 100% 100%, ${color}1f, transparent 70%)` }} />
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: `repeating-radial-gradient(circle at 50% 0%, ${color} 0 1px, transparent 1px 14px)` }} />
      </div>

      <div className="sticky top-0 z-40">
        <AppTopBar title={title ?? "Cards"} subtitle={set ? `${set.name} · Set ${String(set.number).padStart(2, "0")}` : "Packs · Players · Locker"} settingsTo="/live/settings" />
      </div>

      <main className="relative z-10 mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-clip px-3 pb-[max(2rem,var(--safe-bottom))] pt-2 sm:max-w-3xl desk:max-w-5xl [html[data-design=premium]_&]:px-4">
        {tabs && (
          <>
            <header className="mb-3 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color }}>{set ? `Set ${String(set.number).padStart(2, "0")} · live now` : "BB Sports"}</p>
                <h1 className="font-display text-4xl uppercase leading-none">{set ? set.name : "Cards"}</h1>
              </div>
              <button type="button" onClick={openCardsIntro} className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface-2/80 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" /> How it works
              </button>
            </header>
            {user && (
              <div className="mb-3 grid grid-cols-4 gap-1.5 text-center">
                {[
                  { label: "Player Cards", value: cards.length },
                  { label: "Set Cards", value: setCards },
                  { label: "Free pack", value: badge.data?.ready ? "Ready" : "Opened" },
                  { label: "BB Points", value: points.data?.balance ?? 0, icon: Coins },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-border/70 bg-surface-2/70 px-1 py-2 backdrop-blur">
                    <p className="font-display text-lg leading-none" style={s.label === "Free pack" && badge.data?.ready ? { color } : undefined}>{typeof s.value === "number" ? s.value.toLocaleString() : s.value}</p>
                    <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{s.label}</p>
                  </div>
                ))}
              </div>
            )}
            <CardControls />
            <RarityGuideHost set={set} />
            <TopPullAlerts />
            <nav aria-label="Cards" className="-mx-3 mb-4 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CLASSIC_VIEWS.map((v) => {
                const t = TABS[v];
                const on = view === v;
                return (
                  <Link
                    key={v}
                    to="/cards"
                    search={{ view: v, u: undefined }}
                    replace
                    className={`relative flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[12px] font-bold uppercase tracking-wide transition-colors ${on ? "border-transparent text-background" : "border-border bg-surface-2/80 text-muted-foreground"}`}
                    style={on ? { background: `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 55%, white))` } : undefined}
                  >
                    <t.icon className="h-4 w-4" />
                    {t.label}
                    {v === "packs" && badge.data?.ready && !on && <span aria-hidden className="absolute right-1.5 top-1.5 h-2 w-2 animate-pulse rounded-full" style={{ background: color }} />}
                    {v === "trades" && incoming > 0 && <span className={`ml-0.5 min-w-5 rounded-full px-1.5 text-[10px] leading-5 ${on ? "bg-background text-foreground" : "bg-primary text-primary-foreground"}`}>{incoming}</span>}
                  </Link>
                );
              })}
            </nav>
          </>
        )}
        <PageTransition>{children}</PageTransition>
        {user && <TradeBuilderHost />}
        {user && <TradeDetailHost />}
      </main>
    </div>
  );
}
