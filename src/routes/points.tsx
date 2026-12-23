import { useEffect, useRef, useState } from "react";
import { rememberHere } from "@/lib/growth";
import { InviteFriendsCard } from "@/components/growth/invite-card";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Flame, Layers, Target, Trophy } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { smartBack } from "@/lib/nav-history";
import { AppTopBar } from "@/components/app-top-bar";
import { LoadingLine } from "@/components/loading";
import { getPointsHub } from "@/lib/points.functions";
import { DAILY_CAP, EARN_GUIDE, pointsReasonGroup, pointsReasonLabel } from "@/lib/points";
import { BoardTab } from "@/components/points/board";
import { GoalsTab } from "@/components/points/goals";
import { LevelsTab } from "@/components/points/levels";
import { Head, PointsToday, type Hub } from "@/components/points/today";
import { Pills } from "@/components/rebuild/app/stage";
import { GAME_PARTS, GamesInLevels, type GamePart } from "@/components/games/hub";
import { MATCH_PAY } from "@/lib/gameday/pay";
import { CHAMPION_PAY, SEASON_MIN, TIERS } from "@/lib/gameday/ranked";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { announcePoints } from "@/components/points-pill";

const GAMEDAY_GUIDE: (typeof EARN_GUIDE)[number] = {
  group: "Gameday",
  rows: [
    ["Play a real person", `${MATCH_PAY.play} a game, +${MATCH_PAY.win} for a win, first ${MATCH_PAY.perDay} each day`],
    ["Finish a ranked season", `${TIERS[0]!.pay} in Bronze up to ${TIERS[TIERS.length - 1]!.pay.toLocaleString("en-US")} in Elite, after ${SEASON_MIN} ranked games`],
    ["Win a ranked season", `+${CHAMPION_PAY.toLocaleString("en-US")} and the champion title`],
  ],
};
const TABS = [
  { key: "overview", label: "Today" },
  { key: "games", label: "Games" },
  { key: "levels", label: "Levels" },
  { key: "goals", label: "Goals" },
  { key: "board", label: "Board" },
  { key: "earn", label: "Earn" },
  { key: "history", label: "History" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export const Route = createFileRoute("/points")({
  validateSearch: (search: { tab?: string; part?: string }): { tab?: Tab | undefined; part?: GamePart | undefined } => ({
    tab: TABS.some((t) => t.key === search["tab"]) ? (search["tab"] as Tab) : undefined,
    ...(GAME_PARTS.includes(search["part"] as GamePart) ? { part: search["part"] as GamePart } : {}),
  }),
  head: () => ({
    meta: [
      { title: `BB Points | ${APP_NAME}` },
      { name: "description", content: "Your BB Points and BB Level, 100 levels of rewards, daily challenges, weekly quests and milestones." },
    ],
  }),
  component: PointsPage,
});

export const pointsHubQuery = () => queryOptions({ queryKey: ["points", "hub"], queryFn: () => getPointsHub(), staleTime: 20_000 });

const fmt = (n: number) => n.toLocaleString("en-US");

function when(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const m = Math.round((Date.now() - t) / 60_000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function PointsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const search = Route.useSearch();
  // The games live here once Rebuild has their spot in the main tabs.
  const games = useRebuildAccess().allowed;
  const tab: Tab = search.tab === "games" && !games ? "overview" : (search.tab ?? "overview");
  const setTab = (next: Tab) => void router.navigate({ to: "/points", search: next === "overview" ? {} : { tab: next }, replace: true }).then(() => window.scrollTo({ top: 0 }));
  const setPart = (part: GamePart) => void router.navigate({ to: "/points", search: { tab: "games", ...(part === "today" ? {} : { part }) }, replace: true });
  const hub = useQuery({ ...pointsHubQuery(), enabled: Boolean(user) });

  // Anything this visit paid (a finished challenge, a level) is shown once.
  const shown = useRef(new Set<string>());
  useEffect(() => {
    const ev = hub.data?.events ?? [];
    const fresh = ev.filter((e) => !shown.current.has(`${e.kind}:${e.label}`));
    for (const e of fresh) shown.current.add(`${e.kind}:${e.label}`);
    if (fresh.length) {
      announcePoints(fresh);
      void qc.invalidateQueries({ queryKey: ["points", "me"] });
    }
  }, [hub.data, qc]);

  // Seven tabs don't fit across a phone: keep the open one in view.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = tabs.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && tabs.current) tabs.current.scrollTo({ left: el.offsetLeft - tabs.current.clientWidth / 2 + el.clientWidth / 2 });
  }, [tab, user]);

  const d = hub.data;
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div className="sticky top-0 z-20">
        <AppTopBar title="BB Points" subtitle={d ? `Level ${d.level.level} · ${d.level.tier}` : "Earn, level up, spend"} onBack={() => smartBack(router, () => void router.navigate({ to: "/" }))} settingsTo="/live/settings" />
      </div>
      <main className="mx-auto box-border w-full max-w-xl flex-1 px-3 pb-[max(2.5rem,calc(1rem+var(--safe-bottom,0px)))] pt-1 desk:max-w-2xl">
        {!user && games && <GamesInLevels part={search.part ?? "today"} setPart={setPart} />}
        {!user ? (
          <section className="pt-6 text-center">
            <img src="/gameday/coin.webp" alt="" className="rx-obj mx-auto h-48 w-48" />
            <h1 className="mt-3 font-display text-[2.6rem] leading-[0.92]">Play, earn, level up</h1>
            <p className="mx-auto mt-2 max-w-[20rem] text-[15px] leading-snug text-muted-foreground">Fantasy wins, live games, cards and daily games all pay BB Points. 100 levels, and something new at every one.</p>
            <Link to="/login" onClick={rememberHere} className="rx-cta mt-5">Sign in</Link>
          </section>
        ) : (
          <>
            <nav ref={tabs} aria-label="BB Points" className="rx-sports pt-tabs" data-no-pull data-no-swipe-back>
              {TABS.filter((x) => games || x.key !== "games").map((x) => (
                <button key={x.key} type="button" aria-pressed={tab === x.key} onClick={() => setTab(x.key)}>
                  {x.label}
                </button>
              ))}
            </nav>
            {!d ? (
              hub.isError ? <p className="rx-note mt-4" data-tone="bad">Couldn't load your BB Points. Pull down to try again.</p> : <LoadingLine className="py-10 text-center text-[13px] text-muted-foreground">Loading your BB Points…</LoadingLine>
            ) : (
              <>
                {/* The stage sits against the tabs, so Today has no gap of its own. */}
                {tab === "overview" && <div className="pt-3"><PointsToday d={d} onLevels={() => setTab("levels")} onGoals={() => setTab("goals")} /></div>}
                {tab === "games" && <div className="pt-2"><GamesInLevels part={search.part ?? "today"} setPart={setPart} /></div>}
                {tab === "levels" && <LevelsTab info={d.level} />}
                {tab === "goals" && <GoalsTab d={d} />}
                {tab === "board" && <BoardTab />}
                {tab === "earn" && <><InviteFriendsCard className="mt-3" /><EarnGuide /></>}
                {tab === "history" && <History rows={d.history} />}
              </>
            )}
            <p className="mt-6 px-4 text-center text-[11px] leading-snug text-muted-foreground">BB Points are free, have no cash value, can't be bought, and never change fantasy or live results.</p>
          </>
        )}
      </main>
    </div>
  );
}

function EarnGuide() {
  // Members don't hear about Gameday until they can open it.
  const gameday = useRebuildAccess().allowed;
  const guide = gameday ? [...EARN_GUIDE, GAMEDAY_GUIDE] : EARN_GUIDE;
  return (
    <>
      {guide.map((g) => (
        <section key={g.group}>
          <Head title={g.group} />
          <ul className="rx-panel rx-rows">
            {g.rows.map(([k, v]) => (
              <li key={k} className="px-3.5 py-3">
                <span className="block text-[15px] font-semibold">{k}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{v}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-3 px-1 text-[12px] leading-snug text-muted-foreground">Everyday rewards stop at {DAILY_CAP} a day. Fantasy rewards count in up to 3 leagues a week, in leagues with 4 or more teams.</p>
    </>
  );
}

const FILTERS = [
  { v: "all", label: "All" },
  { v: "in", label: "Earned" },
  { v: "out", label: "Spent" },
] as const;

function History({ rows }: { rows: Hub["history"] }) {
  const [f, setF] = useState<(typeof FILTERS)[number]["v"]>("all");
  const list = rows.filter((h) => (f === "all" ? true : f === "in" ? h.amount > 0 : h.amount < 0));
  return (
    <section>
      <div className="mt-3">
        <Pills label="Show" value={f} options={FILTERS} onPick={setF} />
      </div>
      {list.length === 0 ? (
        <p className="px-3 py-10 text-center text-[15px] text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="rx-panel rx-rows mt-3">
          {list.map((h) => (
            <li key={h.id} className="rx-row">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-primary">
                <GroupIcon reason={h.reason} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{pointsReasonLabel(h.reason)}</span>
                <span className="block text-[13px] text-muted-foreground">{when(h.at)}</span>
              </span>
              <span className={`shrink-0 font-display text-lg leading-none tabular-nums ${h.amount >= 0 ? "text-success" : "text-muted-foreground"}`}>{h.amount >= 0 ? "+" : ""}{fmt(h.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GroupIcon({ reason }: { reason: string }) {
  const g = pointsReasonGroup(reason);
  if (g === "fantasy") return <Trophy className="h-3.5 w-3.5" />;
  if (g === "daily") return <Flame className="h-3.5 w-3.5" />;
  if (g === "cards") return <Layers className="h-3.5 w-3.5" />;
  if (g === "live") return <Target className="h-3.5 w-3.5" />;
  return <Coins className="h-3.5 w-3.5" />;
}

