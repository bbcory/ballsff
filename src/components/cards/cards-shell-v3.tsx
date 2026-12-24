/**
 * The Cards 3.0 section frame (preview: site admin with the Look Lab switch on).
 * Five fixed tabs at the bottom (Home, Players, Packs, Binder, Trades); sound, motion and
 * help sit behind two header buttons, so each screen starts right under the
 * header. Every screen inside is the same component the current section uses.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Coins, HelpCircle, Home, Layers, Package, Settings2, UserRound } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { PageTransition } from "@/components/page-transition";
import { myPointsQuery } from "@/components/points-pill";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { dropsQuery } from "@/lib/cards-queries";
import { tradeBadgeQuery } from "@/lib/card-trades-queries";
import { packBadgeQuery } from "@/lib/packs-queries";
import { loadPlate, warmCards } from "@/lib/card4";
import { openCardsIntro } from "./cards-intro";
import { roomSupported } from "./room/room-lazy";
import { CardControls, type CardView } from "./cards-shell";
import { RarityGuideHost } from "./rarity-guide";
import { CardPayGuideHost } from "./player-hub";
import { TopPullAlerts } from "./top-pulls";
import { GateBackdrop } from "./gate-backdrop";
import { loadOpeningArt } from "./stage/opening-art";
import { useCards4 } from "./use-cards4";
import { TradeBuilderHost } from "./trades/trade-builder";
import { TradeDetailHost } from "./trades/trade-detail";

export { useCards3 } from "./use-cards3";

/**
 * Five tabs. Player Cards get their own tab right after Home (they earn BB
 * Points now); Set Cards, Moments and Rankings share Binder.
 */
type Tab = "home" | "players" | "packs" | "binder" | "trades";
const TAB_VIEW: Record<Tab, CardView> = { home: "home", players: "locker", packs: "packs", binder: "binder", trades: "trades" };
const TAB_LABEL: Record<Tab, string> = { home: "Home", players: "Players", packs: "Packs", binder: "Binder", trades: "Trades" };
const TAB_ICON: Record<Tab, typeof Home> = { home: Home, players: UserRound, packs: Package, binder: Layers, trades: ArrowLeftRight };
const TABS: Tab[] = ["home", "players", "packs", "binder", "trades"];
const SUBNAV: Partial<Record<Tab, Array<{ view: CardView; label: string }>>> = {
  players: [
    { view: "locker", label: "My Players" },
    { view: "players", label: "Get a player" },
  ],
  binder: [
    { view: "binder", label: "Set Cards" },
    { view: "drops", label: "Moments" },
    { view: "rankings", label: "Rankings" },
  ],
};

function tabFor(view: CardView | null): Tab | null {
  if (!view) return null;
  if (view === "home") return "home";
  if (view === "packs") return "packs";
  if (view === "trades") return "trades";
  if (view === "locker" || view === "players") return "players";
  return "binder";
}

export function CardsShellV3({ view, title, children, tabs = true }: { view: CardView | null; title?: string; children: ReactNode; tabs?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const on = Boolean(user);
  const badge = useQuery({ ...packBadgeQuery(), enabled: on });
  const points = useQuery({ ...myPointsQuery(), enabled: on });
  const trades = useQuery({ ...tradeBadgeQuery(), enabled: on });
  const drops = useQuery(dropsQuery());
  const [settings, setSettings] = useState(false);
  const on4 = useCards4();
  const set = badge.data?.set ?? null;
  const color = set?.color ?? "var(--primary)";
  const tab = tabFor(view);
  const incoming = trades.data?.incoming ?? 0;
  const liveDrops = drops.data?.live.length ?? 0;

  // Build the card lighting in the background straight away: every screen here needs it.
  useEffect(() => { if (on4) void warmCards(); }, [on4]);

  // Fetch the 3D opening's code while you look around, so a pack opens without a wait.
  useEffect(() => {
    if (!user || typeof window === "undefined") return;
    const run = () => { if (roomSupported()) { void import("./room/pack-opening-3d").catch(() => null); if (!on4) return; void loadOpeningArt(); void loadPlate("multiplier", true); if (set) void loadPlate(set.design, true); } };
    const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) { const id = w.requestIdleCallback(run, { timeout: 3000 }); return () => w.cancelIdleCallback?.(id); }
    const id = window.setTimeout(run, 1200);
    return () => window.clearTimeout(id);
  }, [user?.id, set?.design, on4]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cards opens on Home in the preview, unless the link asked for a screen.
  useEffect(() => {
    if (!tabs || view !== "packs" || typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).has("view")) return;
    void navigate({ to: "/cards", search: { view: "home", u: undefined }, replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-background">
      {/* Backdrop: the same dim room as the break table, lit from above in the live set's color. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-0" style={{ background: `radial-gradient(90% 42% at 50% -6%, color-mix(in oklab, ${color} 22%, transparent), transparent 70%)` }} />
        {on4 && <GateBackdrop color={color} />}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-background to-transparent" />
      </div>

      <div className="sticky top-0 z-40">
        <AppTopBar title={title ?? "Cards"} subtitle={set ? `${set.name} · Set ${String(set.number).padStart(2, "0")}` : "Packs · Collection · Moments"} settingsTo="/live/settings" />
      </div>

      <main className={`relative z-10 mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-clip px-3 pt-2 sm:max-w-3xl desk:max-w-5xl [html[data-design=premium]_&]:px-4 ${tabs ? "pb-[calc(5.5rem+var(--safe-bottom))]" : "pb-[max(2rem,var(--safe-bottom))]"}`}>
        {tabs && (
          <>
            <header className="mb-2.5 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color }}>{set ? `Set ${String(set.number).padStart(2, "0")} · ${set.name}` : "BB Sports"}</p>
                <h1 className="font-display text-3xl uppercase leading-none">{tab ? TAB_LABEL[tab] : "Cards"}</h1>
              </div>
              {user && (
                <span className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-border bg-surface-2/80 px-2.5 text-[12px] font-bold">
                  <Coins className="h-3.5 w-3.5 text-primary" /> {(points.data?.balance ?? 0).toLocaleString()}
                </span>
              )}
              <button type="button" onClick={openCardsIntro} aria-label="How cards work" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2/80 text-muted-foreground"><HelpCircle className="h-4 w-4" /></button>
              <button type="button" onClick={() => setSettings(true)} aria-label="Card settings" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2/80 text-muted-foreground"><Settings2 className="h-4 w-4" /></button>
            </header>
            {tab && SUBNAV[tab] && (
              <nav aria-label={TAB_LABEL[tab]} className="mb-3 flex gap-1 rounded-full bg-background/60 p-1 ring-1 ring-inset ring-border/70">
                {SUBNAV[tab]!.map((c) => (
                  <Link key={c.view} to="/cards" search={{ view: c.view, u: undefined }} replace className={`relative flex h-8 flex-1 items-center justify-center rounded-full px-1 text-center text-[11px] font-bold uppercase leading-none tracking-wide ${view === c.view ? "bg-foreground text-background" : "text-muted-foreground"}`} style={view === c.view ? { boxShadow: `0 0 14px -2px color-mix(in oklab, ${color} 70%, transparent)` } : undefined}>
                    {c.label}
                    {c.view === "drops" && liveDrops > 0 && <span aria-hidden className="ml-1 h-1.5 w-1.5 rounded-full bg-primary bb-pulse" />}
                  </Link>
                ))}
              </nav>
            )}
            <RarityGuideHost set={set} />
            <CardPayGuideHost />
            <TopPullAlerts />
          </>
        )}
        <PageTransition>{children}</PageTransition>
        {user && <TradeBuilderHost />}
        {user && <TradeDetailHost />}
      </main>

      {tabs && (
        <nav aria-label="Cards" className="fixed inset-x-0 bottom-0 z-30 bg-background/90 pb-[var(--safe-bottom)] backdrop-blur-xl">
          {/* an LED strip along the top of the tab bar */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, color-mix(in oklab, ${color} 70%, transparent), transparent)`, boxShadow: `0 0 10px 0 color-mix(in oklab, ${color} 50%, transparent)` }} />
          <div className="mx-auto grid max-w-3xl grid-cols-5">
            {TABS.map((t) => {
              const Icon = TAB_ICON[t];
              const active = tab === t;
              return (
                <Link key={t} to="/cards" search={{ view: TAB_VIEW[t], u: undefined }} replace aria-current={active ? "page" : undefined} className={`relative flex h-[3.75rem] flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide ${active ? "text-foreground" : "text-muted-foreground"}`}>
                  {active && <span aria-hidden className="absolute inset-x-5 top-0 h-[3px] rounded-b-full" style={{ background: color, boxShadow: `0 0 12px 2px color-mix(in oklab, ${color} 60%, transparent)` }} />}
                  <span className="relative">
                    <Icon className="h-5 w-5" style={active ? { color, filter: `drop-shadow(0 0 6px color-mix(in oklab, ${color} 60%, transparent))` } : undefined} />
                    {t === "packs" && badge.data?.ready && <span aria-hidden className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-primary bb-pulse" />}
                    {t === "binder" && liveDrops > 0 && <span aria-hidden className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-primary bb-pulse" />}
                    {t === "trades" && incoming > 0 && <span className="absolute -right-3 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] leading-4 text-primary-foreground">{incoming}</span>}
                  </span>
                  {TAB_LABEL[t]}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      <Sheet open={settings} onOpenChange={setSettings}>
        <SheetContent side="bottom" className="pb-[max(1.25rem,var(--safe-bottom))]">
          <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Card settings</SheetTitle></SheetHeader>
          <div className="mt-3"><CardControls /></div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
