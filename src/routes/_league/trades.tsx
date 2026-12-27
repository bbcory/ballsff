import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Bell, Clock, Handshake, History, Search, Store, Users } from "lucide-react";
import { toast } from "sonner";

import { useActiveLeague } from "@/lib/active-league";
import { tradeHubQuery } from "@/lib/trade-block-queries";
import { leagueTradesQuery } from "@/lib/engine-queries";
import { storedActiveLeagueId } from "@/lib/my-team-cache";
import { toggleTargetFn } from "@/lib/trade-block.functions";
import { BlockTab } from "@/components/trade/block-tab";
import { NeedsTab } from "@/components/trade/needs-tab";
import { TeamsTab } from "@/components/trade/teams-tab";
import { MyBlockTab } from "@/components/trade/my-block-tab";
import { OffersTab } from "@/components/trade/offers-tab";
import { TradeDeadlineBanner } from "@/components/league/trade-deadline";
import { OfferBuilder, emptyDraft, type OfferDraft } from "@/components/trade/offer-builder";
import { TradeNewsArchive } from "@/components/league/trade-news-archive";
import { HistoryTab } from "@/components/trade/history-tab";
import { TradeCalculator } from "@/components/trade/calc-tab";
import { MultiTeamBuilder } from "@/components/trade/multi-team-builder";
import { FinderTab } from "@/components/trade/finder-tab";
import { LoadingLine } from "@/components/loading";
import { ScoutingHubHome } from "@/components/scouting/hub-home";
import { RookieBoard } from "@/components/scouting/rookie-board";
import { HubTeams, MyPicks } from "@/components/scouting/my-picks";
import { HubSection } from "@/components/scouting/hub-sections";
import { HUB_KEYS, type HubGo, type HubKey } from "@/components/scouting/hub-keys";
import { scoutingHubQuery } from "@/lib/dynasty-queries";
import { hubSide, type HubSide } from "@/lib/scouting-hub";
import { rememberedHub } from "@/lib/hub-memory";

type TabKey = "deals" | "build" | "finder" | "market" | "history";
type LegacyTab = "block" | "needs" | "teams" | "mine" | "offers" | "calc" | "grades";
type MarketView = "block" | "needs" | "teams" | "mine";
type HistoryView = "trades" | "grades" | "draft";

const LEGACY: Record<LegacyTab, TabKey> = {
  block: "market",
  needs: "market",
  teams: "market",
  mine: "market",
  offers: "deals",
  calc: "build",
  grades: "history",
};
const ALL_TABS = ["deals", "build", "finder", "market", "history", ...Object.keys(LEGACY)];

export const Route = createFileRoute("/_league/trades")({
  // Start the Trade HQ reads when the tab is touched, alongside the screen's code.
  loader: ({ context }) => {
    if (typeof window === "undefined") return;
    const leagueId = storedActiveLeagueId();
    if (!leagueId) return;
    void context.queryClient.prefetchQuery(tradeHubQuery(leagueId));
    void context.queryClient.prefetchQuery(leagueTradesQuery(leagueId));
  },
  head: () => ({
    meta: [
      { title: "Trade HQ — BB Sports" },
      {
        name: "description",
        content:
          "Every trade in your league in one place: offers, 2–4 team deals, the Trade Finder, the trade block and full history.",
      },
      { property: "og:title", content: "Trade HQ — BB Sports" },
      {
        property: "og:description",
        content: "Offers, multi-team deals, Trade Finder ideas and the league trade block.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { tab?: TabKey | LegacyTab; team?: string; with?: string; send?: string; receive?: string; gp?: string; league?: string; hub?: HubKey; pick?: string; p?: string; vs?: string } => ({
    // A section of the Scouting hub (dynasty leagues while the tab is Scouting).
    ...((HUB_KEYS as string[]).includes(String(s["hub"])) ? { hub: s["hub"] as HubKey } : {}),
    ...(typeof s["p"] === "string" && /^[0-9a-f-]{36}$/i.test(s["p"]) ? { p: s["p"] } : {}),
    ...(typeof s["vs"] === "string" && /^[0-9a-f-]{36}$/i.test(s["vs"]) ? { vs: s["vs"] } : {}),
    // "Shop this pick" from the hub: a rookie pick to start an offer with.
    ...(typeof s["pick"] === "string" && /^[0-9a-f-]{36}$/i.test(s["pick"]) ? { pick: s["pick"] } : {}),
    ...(typeof s["tab"] === "string" && ALL_TABS.includes(s["tab"]) ? { tab: s["tab"] as TabKey } : {}),
    ...(typeof s["team"] === "string" ? { team: s["team"] } : {}),
    // A deal sent over from the Lab: the other team plus player ids each way.
    ...(typeof s["with"] === "string" && s["with"].length <= 64 ? { with: s["with"] } : {}),
    ...(typeof s["send"] === "string" && s["send"].length <= 400 ? { send: s["send"] } : {}),
    ...(typeof s["receive"] === "string" && s["receive"].length <= 400 ? { receive: s["receive"] } : {}),
    // An offer from the Agent HQ's Trade Broker: the picks to ask for, and the league it is in.
    ...(typeof s["gp"] === "string" && s["gp"].length <= 400 ? { gp: s["gp"] } : {}),
    ...(typeof s["league"] === "string" && /^[0-9a-f-]{36}$/i.test(s["league"]) ? { league: s["league"] } : {}),
  }),
  component: TradesTab,
});

const TABS: { key: TabKey; label: string; icon: typeof Handshake }[] = [
  { key: "deals", label: "Deals", icon: Handshake },
  { key: "build", label: "Build", icon: ArrowLeftRight },
  { key: "finder", label: "Finder", icon: Search },
  { key: "market", label: "Market", icon: Store },
  { key: "history", label: "History", icon: History },
];

function resolveTab(t: TabKey | LegacyTab | undefined): TabKey {
  if (!t) return "deals";
  return (LEGACY as Record<string, TabKey>)[t] ?? (t as TabKey);
}

/**
 * The tab itself. In a football dynasty league, from the trade deadline until the rookie draft
 * is finished, this tab is the Scouting hub (lib/scouting-hub hubState) with Trade HQ behind a
 * Scouting / Trades switch. Everywhere else it is Trade HQ, unchanged. A link that names a
 * Trades tab (trade notifications, the offers strip) always lands on Trade HQ. The switch is
 * hidden while trading is locked, unless you arrived on the Trades side by such a link.
 */
function TradesTab() {
  const { activeLeagueId, activeLeague, leagues: myLeagues, switchLeague } = useActiveLeague();
  const search = Route.useSearch();
  // A link that names a league (the Agent HQ's offers) opens in that league.
  useEffect(() => {
    const l = search.league;
    if (l && l !== activeLeagueId && myLeagues.some((x) => x.id === l)) switchLeague(l);
  }, [search.league, activeLeagueId, myLeagues]); // eslint-disable-line react-hooks/exhaustive-deps
  const navigate = useNavigate();
  const eligible = Boolean(activeLeague?.isDynasty) && (activeLeague?.sport ?? "nfl") === "nfl";
  const hub = useQuery(scoutingHubQuery(activeLeagueId, eligible));
  const scouting = eligible && hub.data?.scouting === true;
  const trades = useQuery({ ...leagueTradesQuery(activeLeagueId), enabled: Boolean(activeLeagueId) && scouting });
  const tradeHub = useQuery({ ...tradeHubQuery(activeLeagueId), enabled: Boolean(activeLeagueId) && scouting });
  const [, bump] = useState(0);
  const sideKey = `bb-hub-side:${activeLeagueId}`;
  const hasTradeLink = Boolean(search.tab || search.team || search.with || search.send || search.receive || search.gp || search.pick);
  if (eligible && hub.isLoading && rememberedHub(activeLeagueId) !== false) return <LoadingLine>Loading…</LoadingLine>;
  // Hub sections open in any football dynasty league (the League menu reaches them all year);
  // only the tab's default screen depends on the time of year.
  const home = () => void navigate({ to: "/trades", search: scouting ? {} : { hub: "home" } });
  const go: HubGo = (next) => void navigate({ to: "/trades", search: next });
  const tradesOpen = hub.data?.tradesOpen === true;
  if (eligible && search.hub && !hasTradeLink) {
    if (search.hub === "board") return <RookieBoard onBack={home} />;
    if (search.hub === "picks") return <MyPicks onBack={home} canTrade={tradesOpen} />;
    if (search.hub === "teams") return <HubTeams onBack={home} />;
    if (search.hub !== "home") return <HubSection hub={search.hub} p={search.p} vs={search.vs} go={go} back={home} />;
    if (!scouting) return <ScoutingHubHome incomingOffers={0} onTrades={() => void navigate({ to: "/trades", search: { tab: "deals" } })} standalone />;
  }
  if (!scouting) return <TradeHqPage />;

  const stored = readSide(sideKey);
  const side = hubSide({ hasTradeLink, stored, now: Date.now() });
  const pick = (next: HubSide) => {
    try { sessionStorage.setItem(sideKey, JSON.stringify({ side: next, at: Date.now() })); } catch { /* storage unavailable */ }
    if (next === "scouting" && hasTradeLink) void navigate({ to: "/trades", search: {}, replace: true });
    bump((n) => n + 1);
  };
  const me = tradeHub.data?.myTeamId;
  const incoming = me ? (trades.data?.trades ?? []).filter((t) => t.status === "pending" && t.toTeamId === me).length : 0;
  const showSwitch = tradesOpen || side === "trades";
  return (
    <div className="space-y-3">
      {showSwitch && (
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2 p-1">
          {(["scouting", "trades"] as const).map((k) => (
            <button key={k} type="button" onClick={() => pick(k)} className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold uppercase tracking-wide ${side === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {k === "scouting" ? "Scouting" : "Trades"}
              {k === "trades" && incoming > 0 && <span className={`rounded-full px-1.5 text-[10px] leading-4 ${side === k ? "bg-primary-foreground/20" : "bg-primary text-primary-foreground"}`}>{incoming}</span>}
            </button>
          ))}
        </div>
      )}
      {side === "scouting" ? <ScoutingHubHome incomingOffers={incoming} onTrades={tradesOpen ? () => pick("trades") : null} /> : <TradeHqPage />}
    </div>
  );
}

function readSide(key: string): { side: HubSide; at: number } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) ?? "null") as { side?: unknown; at?: unknown } | null;
    if (v && (v.side === "trades" || v.side === "scouting") && typeof v.at === "number" && Number.isFinite(v.at)) return { side: v.side, at: v.at };
  } catch { /* nothing saved */ }
  return null;
}

function TradeHqPage() {
  const { activeLeagueId: leagueId, isCommish } = useActiveLeague();
  const hubQuery = useQuery(tradeHubQuery(leagueId));
  const tradesQuery = useQuery(leagueTradesQuery(leagueId));
  const target = useServerFn(toggleTargetFn);
  const search = Route.useSearch();
  const qc = useQueryClient();
  const navigate = useNavigate();

  // The tab lives in the URL so Back returns to the previous tab and a reload keeps it.
  const tab = resolveTab(search.tab);
  const setTab = (t: TabKey) => {
    if (t === tab) return;
    void navigate({ to: "/trades", search: ((prev: Record<string, unknown>) => ({ ...prev, tab: t })) as never });
  };
  const [market, setMarket] = useState<MarketView>(
    search.tab === "teams" || search.tab === "mine" || search.tab === "needs" ? search.tab : "block",
  );
  // Team needs → tap a team → its shop opens on that team.
  const [shopTeam, setShopTeam] = useState<string | null>(null);
  const [historyView, setHistoryView] = useState<HistoryView>(search.tab === "grades" ? "grades" : "trades");
  const [buildMode, setBuildMode] = useState<"two" | "multi">("two");
  // A deal opened from the Lab ("Offer this trade") starts filled in.
  // An unsent offer is kept on this device (per league) so flipping to Scores and back, or a
  // reload, doesn't lose it. Cleared when it is sent or reset, and dropped after 12 hours so
  // an offer started yesterday doesn't come back as if it were today's.
  const draftKey = `bb-trade-draft:${leagueId}`;
  const [draft, setDraftState] = useState<OfferDraft>(() => {
    const ids = (v?: string) => (v ?? "").split(",").filter(Boolean).slice(0, 8);
    if (search.with || search.send || search.receive || search.gp || search.pick) return { ...emptyDraft, otherTeam: search.with ?? "", send: ids(search.send), receive: ids(search.receive), sendPicks: search.pick ? [search.pick] : [], receivePicks: ids(search.gp) };
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? "null") as (OfferDraft & { at?: number }) | null;
      const fresh = !saved?.at || Date.now() - saved.at < 12 * 3_600_000;
      if (saved && fresh && typeof saved.otherTeam === "string" && Array.isArray(saved.send) && Array.isArray(saved.receive)) {
        return { otherTeam: saved.otherTeam, send: saved.send, receive: saved.receive, sendPicks: saved.sendPicks ?? [], receivePicks: saved.receivePicks ?? [] };
      }
      if (saved && !fresh) sessionStorage.removeItem(draftKey);
    } catch { /* no saved draft */ }
    return emptyDraft;
  });
  // The newest draft, kept outside render: clearing an offer changes four fields one after
  // another, and each change has to build on the one before it. They used to all start from
  // the same old copy, so only the last one stuck and a sent offer stayed in the builder.
  const draftNow = useRef(draft);
  const setDraft = (next: OfferDraft | ((prev: OfferDraft) => OfferDraft)) => {
    const value = typeof next === "function" ? next(draftNow.current) : next;
    draftNow.current = value;
    setDraftState(value);
    try {
      const empty = !value.send.length && !value.receive.length && !value.sendPicks.length && !value.receivePicks.length;
      if (empty) sessionStorage.removeItem(draftKey); else sessionStorage.setItem(draftKey, JSON.stringify({ ...value, at: Date.now() }));
    } catch { /* storage off: in-memory only */ }
  };

  const hub = hubQuery.data;
  const myTeam = hub?.myTeamId ?? null;

  const strip = useMemo(() => {
    const trades = tradesQuery.data?.trades ?? [];
    const open = trades.filter((t) => t.status === "pending" || t.status === "in_review");
    const needsMe = open.filter(
      (t) => t.status === "pending" && t.parties.some((p) => p.teamId === myTeam && !p.isProposer && !p.acceptedAt),
    ).length;
    const waiting = open.filter(
      (t) => t.status === "pending" && t.parties.some((p) => p.teamId === myTeam && p.acceptedAt) && t.parties.some((p) => !p.acceptedAt),
    ).length;
    const review = open.filter((t) => t.status === "in_review").length;
    return { needsMe, waiting, review };
  }, [tradesQuery.data, myTeam]);
  const window = tradesQuery.data?.window ?? null;

  if (!leagueId) {
    return <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">Pick a league first.</p>;
  }

  function openOffer(teamId: string, playerId: string) {
    setDraft({ ...emptyDraft, otherTeam: teamId, receive: [playerId] });
    setBuildMode("two");
    setTab("build");
  }

  function loadIdea(teamId: string, give: string[], get: string[]) {
    setDraft({ ...emptyDraft, otherTeam: teamId, send: give, receive: get });
    setBuildMode("two");
    setTab("build");
  }

  async function onTarget(playerId: string) {
    if (!hub?.myTeamId) return;
    try {
      const res = await target({ data: { leagueId: leagueId!, teamId: hub.myTeamId, playerId } });
      toast.success(res.targeting ? "Added to your targets" : "Removed from your targets");
      await qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work.");
    }
  }

  return (
    <div className="space-y-3">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-[image:var(--gradient-trade-hq)] p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary">League trade center</p>
            <h1 className="font-display text-2xl uppercase leading-none [html[data-design=premium]_&]:text-[34px]">Trade HQ</h1>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              {window
                ? window.deadlineWeek
                  ? window.open
                    ? `Open through Week ${window.deadlineWeek}`
                    : window.eliminatedOpen
                      ? `Deadline passed · teams that are out can trade with each other`
                      : `Deadline passed (Week ${window.deadlineWeek})`
                  : "No trade deadline"
                : "Loading trade window…"}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <button type="button" onClick={() => setTab("build")} className="rounded-full bg-primary px-3 py-1.5 text-[10px] font-bold uppercase text-primary-foreground shadow-sm">
              Build a trade
            </button>
            <Link to="/lab/trade" search={{ give: undefined, get: undefined }} className="rounded-full border border-lab/40 px-2.5 py-1 text-[10px] font-bold uppercase text-lab">
              Lab advice
            </Link>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {[
            { label: "Your answer", value: strip.needsMe, hot: strip.needsMe > 0, go: "deals" as TabKey, icon: Bell },
            { label: "Waiting", value: strip.waiting, hot: false, go: "deals" as TabKey, icon: Clock },
            { label: "Accepted", value: strip.review, hot: false, go: "deals" as TabKey, icon: Users },
            { label: "On block", value: hub?.counts.onBlock ?? 0, hot: false, go: "market" as TabKey, icon: Store },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setTab(c.go)}
              className={`rounded-xl border px-1.5 py-2 text-center ${c.hot ? "border-primary bg-primary/15" : "border-border bg-background/40"}`}
            >
              <p className={`num text-lg font-black leading-none [html[data-design=premium]_&]:font-display [html[data-design=premium]_&]:text-[26px] [html[data-design=premium]_&]:font-normal ${c.hot ? "text-primary" : ""}`}>{c.value}</p>
              <p className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground">{c.label}</p>
            </button>
          ))}
        </div>
      </header>

      <TradeDeadlineBanner leagueId={leagueId} />

      <nav className="grid grid-cols-5 gap-1 rounded-xl border border-border bg-surface-2 p-1 [html[data-design=premium]_&]:rounded-2xl [html[data-design=premium]_&]:bg-surface-2/50" aria-label="Trade HQ sections">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold uppercase [html[data-design=premium]_&]:rounded-xl ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.key === "deals" && strip.needsMe > 0 && !active && (
                <span className="absolute right-1.5 top-1 h-2 w-2 rounded-full bg-primary" aria-label="Needs your answer" />
              )}
            </button>
          );
        })}
      </nav>

      {!hub && hubQuery.isError ? (
        <div className="panel px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">The league didn't load. Check your connection.</p>
          <button type="button" onClick={() => void hubQuery.refetch()} className="mt-3 h-10 rounded-full bg-primary px-5 text-xs font-bold uppercase text-primary-foreground">Try again</button>
        </div>
      ) : !hub ? (
        <LoadingLine className="panel px-4 py-10 text-center text-sm text-muted-foreground">Loading the league…</LoadingLine>
      ) : tab === "deals" ? (
        <OffersTab
          leagueId={leagueId}
          hub={hub}
          onNew={() => setTab("build")}
          onCounter={(c) => {
            setDraft({ ...emptyDraft, otherTeam: c.otherTeam, send: c.send, receive: c.receive, sendPicks: c.sendPicks, receivePicks: c.receivePicks });
            setBuildMode("two");
            setTab("build");
          }}
        />
      ) : tab === "build" ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
            {(["two", "multi"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setBuildMode(m)} className={`h-8 rounded-md text-[11px] font-bold uppercase ${buildMode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
                {m === "two" ? "2 teams" : "3–4 teams"}
              </button>
            ))}
          </div>
          {buildMode === "multi" ? (
            hub.myTeamId && hub.teams.length >= 3 ? (
              <MultiTeamBuilder leagueId={leagueId} hub={hub} onSent={() => setTab("deals")} />
            ) : (
              <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">Multi-team deals need your own team and at least three teams in the league.</p>
            )
          ) : hub.myTeamId ? (
            <OfferBuilder leagueId={leagueId} myTeamId={hub.myTeamId} hub={hub} draft={draft} setDraft={setDraft} onSent={() => { setDraft((d) => ({ ...emptyDraft, otherTeam: d.otherTeam })); setTab("deals"); }} />
          ) : (
            <TradeCalculator showHeader={false} onSent={() => setTab("deals")} />
          )}
        </div>
      ) : tab === "finder" ? (
        <FinderTab hub={hub} onLoad={loadIdea} />
      ) : tab === "market" ? (
        <div className="space-y-3">
          <SubPills value={market} onChange={setMarket} options={[["block", "Trade block"], ["needs", "Team needs"], ["teams", "Team shops"], ["mine", "My block"]]} />
          {market === "block" ? (
            <BlockTab hub={hub} onOffer={openOffer} onTarget={onTarget} />
          ) : market === "needs" ? (
            <NeedsTab leagueId={leagueId} hub={hub} onOpenTeam={(id) => { setShopTeam(id); setMarket("teams"); }} />
          ) : market === "teams" ? (
            <TeamsTab key={shopTeam ?? "first"} hub={hub} onOffer={openOffer} onTarget={onTarget} initialTeamId={shopTeam} />
          ) : (
            <MyBlockTab leagueId={leagueId} hub={hub} />
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <SubPills value={historyView} onChange={setHistoryView} options={[["trades", "How trades aged"], ["grades", "Trade-day grades"], ["draft", "Draft what-if"]]} />
          {historyView !== "grades" ? (
            <HistoryTab view={historyView} leagueId={leagueId} myTeamId={hub.myTeamId ?? null} isCommish={isCommish} initialTeam={search.team} />
          ) : (
            <>
              <TradeNewsArchive mode="all" limit={30} />
              <p className="px-2 text-center text-[11px] text-muted-foreground">Each trade graded when it was made, using player values at that time. For how it actually turned out, see How trades aged.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SubPills<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
      {options.map(([k, label]) => (
        <button key={k} type="button" onClick={() => onChange(k)} className={`h-8 shrink-0 rounded-full px-3.5 text-[11px] font-semibold uppercase ${value === k ? "bg-foreground text-background [html[data-design=premium]_&]:bg-primary [html[data-design=premium]_&]:text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
