import { useEffect, useMemo, useRef, useState } from "react";
import { rememberHere } from "@/lib/growth";
import { InviteFriendsCard } from "@/components/growth/invite-card";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Coins, Flame, Layers, Package, Sparkles, Store, Target, Trophy } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { smartBack } from "@/lib/nav-history";
import { AppTopBar } from "@/components/app-top-bar";
import { CountUp } from "@/components/count-up";
import { LoadingLine } from "@/components/loading";
import { getPointsHub } from "@/lib/points.functions";
import {
  DAILY_CAP, EARN, EARN_GUIDE, WEEKLY_BONUS_DAYS, goalStatus, pointsReasonGroup, pointsReasonLabel, streakPay,
} from "@/lib/points";
import { LevelCard, LevelLadder } from "@/components/points/level-ladder";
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
      { name: "description", content: "Your BB Points, BB Level, daily streak and challenges, and every way to earn." },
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
  const setTab = (next: Tab) => void router.navigate({ to: "/points", search: next === "overview" ? {} : { tab: next }, replace: true });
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

  const d = hub.data;
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div className="sticky top-0 z-20">
        <AppTopBar title="BB Points" subtitle={d ? `Level ${d.level.level} · ${d.level.tier}` : "Earn, level up, spend"} onBack={() => smartBack(router, () => void router.navigate({ to: "/" }))} settingsTo="/live/settings" />
      </div>
      <main className="mx-auto w-full max-w-3xl desk:max-w-5xl flex-1 space-y-3 px-3 pb-[max(2rem,var(--safe-bottom))] pt-3">
        {!user && games && <GamesInLevels part={search.part ?? "today"} setPart={setPart} />}
        {!user ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            <Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link> to earn BB Points and level up.
          </p>
        ) : !d ? (
          <LoadingLine className="py-10 text-center text-[12px] text-muted-foreground">Loading your BB Points…</LoadingLine>
        ) : (
          <>
            {/* Balance (the games get the top of the screen to themselves) */}
            {tab !== "games" && <section className="relative overflow-hidden rounded-2xl border border-warning/40 bg-[radial-gradient(140%_100%_at_0%_0%,color-mix(in_oklab,var(--warning)_22%,transparent),transparent_55%)] bg-surface-1 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-warning">Balance</p>
              <p className="mt-1 flex items-center gap-2 font-display text-[44px] leading-none tabular-nums">
                <Coins className="h-8 w-8 text-warning" />
                <CountUp value={d.balance} format={(n) => fmt(Math.round(n))} />
              </p>
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                <Stat label="Today" value={`+${fmt(d.todayEarned)}`} sub={`of ${DAILY_CAP} daily`} />
                <Stat label="This week" value={`+${fmt(d.weekEarned)}`} />
                <Stat label="Packs waiting" value={String(d.bonusPacks + Object.values(d.vaultPacks).reduce((n: number, v) => n + Number(v ?? 0), 0))} to="/cards" />
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">Wins, titles, streak bonuses and level rewards don't count toward the daily {DAILY_CAP}.</p>
            </section>}

            <div className="flex gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
              {TABS.filter((x) => games || x.key !== "games").map((x) => (
                <button key={x.key} type="button" onClick={() => setTab(x.key)}
                  className={`h-9 flex-1 rounded-md ${tab === x.key ? "bg-warning text-warning-foreground" : "text-muted-foreground"}`}>
                  {x.label}
                </button>
              ))}
            </div>

            {tab === "overview" && <Overview d={d} onLevels={() => setTab("levels")} />}
            {tab === "games" && <GamesInLevels part={search.part ?? "today"} setPart={setPart} />}
            {tab === "levels" && <LevelLadder info={d.level} />}
            {tab === "earn" && <><InviteFriendsCard className="mb-3" /><EarnGuide /></>}
            {tab === "history" && <History rows={d.history} />}

            <p className="pt-1 text-center text-[10px] text-muted-foreground">
              BB Points are free, have no cash value, can't be bought, and never change fantasy or live results.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

type Hub = Awaited<ReturnType<typeof getPointsHub>>;

function Overview({ d, onLevels }: { d: Hub; onLevels: () => void }) {
  const goals = useMemo(() => goalStatus(d.history), [d.history]);
  const goalsDone = goals.filter((g) => g.done).length;
  const challengesDone = d.challenges.filter((c) => c.done).length;
  return (
    <div className="space-y-3">
      <button type="button" onClick={onLevels} className="block w-full text-left">
        <LevelCard info={d.level} />
      </button>

      <StreakCard streak={d.streak} />

      <section className="rounded-2xl border border-border bg-surface-1 p-3">
        <Header icon={<Target className="h-4 w-4" />} title="Today's challenges" right={`${challengesDone}/${d.challenges.length}`} />
        <ul className="mt-2 space-y-1.5">
          {d.challenges.map((c) => (
            <li key={c.key}>
              <Link to={c.to} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${c.done ? "border-success/30 bg-success/5" : "border-border bg-surface-2/60"}`}>
                <Tick on={c.done} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] font-semibold ${c.done ? "text-muted-foreground line-through decoration-muted-foreground/50" : ""}`}>{c.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{c.how}</span>
                </span>
                <span className={`shrink-0 text-[12px] font-bold tabular-nums ${c.done ? "text-success" : "text-warning"}`}>+{EARN.challenge}</span>
                {!c.done && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-[11px]">
          <span className="font-semibold">Clear all {d.challenges.length}</span>
          <span className={`font-bold tabular-nums ${d.sweepPaid ? "text-success" : "text-warning"}`}>{d.sweepPaid ? "Done" : `+${EARN.challengeSweep}`}</span>
        </div>
        <div className="mt-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold">Weekly bonus · clear them on {WEEKLY_BONUS_DAYS} days</span>
            <span className={`font-bold tabular-nums ${d.weekly.paid ? "text-success" : "text-warning"}`}>{d.weekly.paid ? `+${EARN.weeklyBonus} paid` : `${Math.min(d.weekly.days, d.weekly.need)}/${d.weekly.need} · +${EARN.weeklyBonus}`}</span>
          </div>
          <div className="mt-1 flex gap-1">
            {Array.from({ length: d.weekly.need }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < d.weekly.days ? "bg-warning" : "bg-surface-3"}`} />
            ))}
          </div>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">New challenges every day at midnight Eastern. They're checked from what you actually did — they pay as soon as you open the app after.</p>
      </section>

      <section className="rounded-2xl border border-border bg-surface-1 p-3">
        <Header icon={<Trophy className="h-4 w-4" />} title="This week in your leagues" right={`${goalsDone}/${goals.length}`} />
        <ul className="mt-2 divide-y divide-border/60">
          {goals.map((g) => (
            <li key={g.key}>
              <Link to={g.to} className="flex items-center gap-3 py-2">
                <Tick on={g.done} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] font-semibold ${g.done ? "text-muted-foreground" : ""}`}>{g.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{g.how}</span>
                </span>
                <span className={`shrink-0 text-[12px] font-bold tabular-nums ${g.done ? "text-success" : "text-warning"}`}>+{g.amount}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[10px] text-muted-foreground">Each league counts on its own (up to 3 leagues, 4+ teams). Paid when you open the league home. League champion pays {fmt(EARN.fantasyTitle)}.</p>
      </section>

      <section className="grid grid-cols-2 gap-2">
        <Spend to="/cards" icon={<Package className="h-5 w-5" />} title="Packs" sub="250 · Defense 175" />
        <Spend to="/shop" search={{ section: "cards" }} icon={<Layers className="h-5 w-5" />} title="Player Cards" sub="400 each" />
        <Spend to="/shop" search={{ section: "moments" }} icon={<Sparkles className="h-5 w-5" />} title="Moments" sub="1,000 – 3,000" />
        <Spend to="/shop" search={{ section: "rewards" }} icon={<Store className="h-5 w-5" />} title="Rewards shop" sub="Frames, titles, taunts" />
      </section>
    </div>
  );
}

function StreakCard({ streak }: { streak: Hub["streak"] }) {
  const cur = streak.current;
  // A 7-day strip: where this week of the streak sits and what each day pays.
  const start = cur > 0 ? Math.floor((cur - (streak.checkedIn ? 1 : 0)) / 7) * 7 + 1 : 1;
  const days = Array.from({ length: 7 }, (_, i) => start + i);
  const toNext = Math.max(0, streak.next.at - cur);
  return (
    <section className="rounded-2xl border border-border bg-surface-1 p-3">
      <div className="flex items-center gap-3">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${cur > 0 ? "bg-warning/15 text-warning" : "bg-surface-3 text-muted-foreground"}`}>
          <Flame className="h-7 w-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-none">{cur} day{cur === 1 ? "" : "s"}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {streak.checkedIn ? "Checked in today" : "Open the app today to keep it"} · best {streak.best}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-lg leading-none text-warning">+{fmt(streak.next.amount)}</p>
          <p className="text-[10px] text-muted-foreground">{toNext === 0 ? "today" : `in ${toNext} day${toNext === 1 ? "" : "s"}`}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {days.map((n) => {
          const done = n <= cur;
          return (
            <div key={n} className={`rounded-lg border px-0.5 py-1.5 text-center ${done ? "border-warning/50 bg-warning/10" : "border-border bg-surface-2/60"}`}>
              <p className="text-[9px] font-bold uppercase text-muted-foreground">Day {n}</p>
              <p className={`font-display text-[15px] leading-none tabular-nums ${done ? "text-warning" : ""}`}>{streakPay(n)}</p>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">Miss a day and it starts over. +150 at 7 days, +600 every 30.</p>
    </section>
  );
}

function EarnGuide() {
  // Members don't hear about Gameday until they can open it.
  const gameday = useRebuildAccess().allowed;
  const guide = gameday ? [...EARN_GUIDE, GAMEDAY_GUIDE] : EARN_GUIDE;
  return (
    <div className="space-y-3">
      {guide.map((g) => (
        <section key={g.group} className="rounded-2xl border border-border bg-surface-1 p-3">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-warning">{g.group}</h3>
          <ul className="mt-1.5 divide-y divide-border/60">
            {g.rows.map(([k, v]) => (
              <li key={k} className="flex items-start justify-between gap-3 py-2">
                <span className="text-[13px] font-semibold">{k}</span>
                <span className="max-w-[60%] text-right text-[12px] text-muted-foreground">{v}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-[11px] text-muted-foreground">Everyday rewards stop at {DAILY_CAP} a day. Fantasy rewards count in up to 3 leagues a week, in leagues with 4 or more teams.</p>
    </div>
  );
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "in", label: "Earned" },
  { key: "out", label: "Spent" },
] as const;

function History({ rows }: { rows: Hub["history"] }) {
  const [f, setF] = useState<(typeof FILTERS)[number]["key"]>("all");
  const list = rows.filter((h) => (f === "all" ? true : f === "in" ? h.amount > 0 : h.amount < 0));
  return (
    <section>
      <div className="flex gap-1">
        {FILTERS.map((x) => (
          <button key={x.key} type="button" onClick={() => setF(x.key)}
            className={`h-8 flex-1 rounded-md text-[11px] font-semibold uppercase ${f === x.key ? "bg-warning text-warning-foreground" : "bg-surface-2 text-muted-foreground"}`}>
            {x.label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-border px-3 py-6 text-center text-[12px] text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-surface-1">
          {list.map((h) => (
            <li key={h.id} className="flex items-center gap-3 px-3 py-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
                <GroupIcon reason={h.reason} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px]">{pointsReasonLabel(h.reason)}</span>
                <span className="block text-[10px] text-muted-foreground">{when(h.at)}</span>
              </span>
              <span className={`shrink-0 text-[13px] font-semibold tabular-nums ${h.amount >= 0 ? "text-success" : "text-muted-foreground"}`}>{h.amount >= 0 ? "+" : ""}{fmt(h.amount)}</span>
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

function Header({ icon, title, right }: { icon: React.ReactNode; title: string; right?: string }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground"><span className="text-warning">{icon}</span>{title}</h3>
      {right && <span className="text-[11px] font-semibold tabular-nums text-warning">{right}</span>}
    </div>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${on ? "border-success/50 bg-success/15 text-success" : "border-border text-muted-foreground"}`}>
      {on ? <Check className="h-3.5 w-3.5" /> : null}
    </span>
  );
}

function Stat({ label, value, sub, to }: { label: string; value: string; sub?: string; to?: string }) {
  const body = (
    <>
      <p className="font-display text-xl leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}{sub ? ` · ${sub}` : ""}</p>
    </>
  );
  const cls = "block rounded-xl border border-border bg-background/50 px-2 py-2 text-center";
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

function Spend({ to, search, icon, title, sub }: { to: "/cards" | "/shop"; search?: { section: "cards" | "moments" | "rewards" }; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <Link to={to} search={search as never} className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-1 p-3">
      <span className="text-warning">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{sub}</span>
      </span>
    </Link>
  );
}
