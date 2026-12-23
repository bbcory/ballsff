/** BB Points, Today: where you are, your streak, and everything left to do today and this week. */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, Layers, Package, ShieldCheck, Sparkles, Store } from "lucide-react";
import { CountUp } from "@/components/count-up";
import { Stage } from "@/components/rebuild/app/stage";
import { DAILY_CAP, EARN, MAX_LEVEL, MAX_SAVERS, WEEKLY_BONUS_DAYS, goalStatus, levelRewards, streakPay } from "@/lib/points";
import type { getPointsHub } from "@/lib/points.functions";
import { LevelBadge, LevelBar, tierKey } from "./level-badge";
import { RewardPreview } from "./level-ladder";

export type Hub = Awaited<ReturnType<typeof getPointsHub>>;
const fmt = (n: number) => n.toLocaleString("en-US");
/** "/points?tab=earn" as a link the router understands. */
export function GoLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const [path, query] = to.split("?");
  return (
    <Link to={path as "/"} search={(query ? Object.fromEntries(new URLSearchParams(query)) : undefined) as never} className={className}>
      {children}
    </Link>
  );
}

export function PointsToday({ d, onLevels, onGoals }: { d: Hub; onLevels: () => void; onGoals: () => void }) {
  const packs = d.bonusPacks + Object.values(d.vaultPacks).reduce((n: number, v) => n + Number(v ?? 0), 0);
  const owed = (d.milestones ?? []).reduce((n, m) => n + m.owed, 0);
  const lv = d.level;
  const next = lv.level < MAX_LEVEL ? levelRewards(lv.level + 1) : [];
  const goals = goalStatus(d.history);
  return (
    <>
      <div data-lv={tierKey(lv.tier)}>
        <Stage kind="franchise" a="var(--lv)" className="!pt-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img src="/gameday/coin-s.webp" alt="" width={46} height={46} className="rx-obj" style={{ width: 46, height: 46 }} />
              <div>
                <p className="font-display text-[2rem] leading-none tabular-nums">
                  <CountUp value={d.balance} format={(n) => fmt(Math.round(n))} />
                </p>
                <p className="mt-0.5 text-[12px] font-semibold text-muted-foreground">BB Points</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-display text-[1.45rem] leading-none tabular-nums text-primary">+{fmt(d.todayEarned)}</p>
              <p className="mt-1 text-[12px] font-semibold text-muted-foreground">today, +{fmt(d.weekEarned)} this week</p>
            </div>
          </div>
          <button type="button" onClick={onLevels} className="block w-full text-center" aria-label={`Level ${lv.level}, ${lv.tier}. See every level.`}>
            <span className="rx-solo !mt-0">
              <LevelBadge level={lv.level} px={236} />
            </span>
            <span className="-mt-1 block font-display text-[2.9rem] leading-[0.9]">{lv.tier}</span>
            <LevelBar progress={lv.progress} tier={lv.tier} className="mt-3.5" />
            <span className="mt-2 flex justify-between text-[13px] font-semibold">
              <span>Level {lv.level}</span>
              <span className="tabular-nums text-muted-foreground">{lv.next == null ? "The top. There's no higher level." : `${fmt(lv.next - lv.earned)} to Level ${lv.level + 1}`}</span>
            </span>
          </button>
        </Stage>
      </div>

      {next.length > 0 && (
        <button type="button" onClick={onLevels} className="rx-panel mt-4 block w-full p-3.5 text-left">
          <span className="flex items-center justify-between text-[13px] font-semibold">
            <span className="text-muted-foreground">Level {lv.level + 1} gives you</span>
            <span className="flex items-center text-primary">
              All {MAX_LEVEL} levels <ChevronRight className="h-4 w-4" aria-hidden />
            </span>
          </span>
          <span className="lv-gifts mt-3">
            {next.map((r, i) => (
              <RewardPreview key={i} reward={r} />
            ))}
          </span>
        </button>
      )}

      {packs > 0 && (
        <Link to="/cards" search={{ view: "packs" } as never} className="rx-cta mt-3">
          <Package className="h-5 w-5" aria-hidden />
          Open your {packs === 1 ? "pack" : `${packs} packs`}
        </Link>
      )}
      {owed > 0 && (
        <button type="button" onClick={onGoals} className="rx-panel rx-row mt-3">
          <img src="/gameday/trophy-s.webp" alt="" width={44} height={44} className="rx-obj h-11 w-11 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Milestones to collect</span>
            <span className="block text-[13px] text-muted-foreground">You've already done these. Pick up the points.</span>
          </span>
          <span className="font-display text-xl leading-none text-primary">+{fmt(owed)}</span>
        </button>
      )}

      <Streak d={d} />

      <Head title="Today's challenges" right={`${d.challenges.filter((c) => c.done).length} of ${d.challenges.length}`} />
      <ul className="rx-panel rx-rows">
        {d.challenges.map((c) => (
          <li key={c.key}>
            <GoLink to={c.to} className="rx-row">
              <Tick on={c.done} />
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-semibold ${c.done ? "text-muted-foreground" : ""}`}>{c.label}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{c.how}</span>
              </span>
              <Pay n={EARN.challenge} on={c.done} />
            </GoLink>
          </li>
        ))}
        <li className="rx-row">
          <Tick on={d.sweepPaid} />
          <span className="min-w-0 flex-1 text-[15px] font-semibold">All {d.challenges.length}</span>
          <Pay n={EARN.challengeSweep} on={d.sweepPaid} />
        </li>
        <li className="px-3.5 py-3">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-semibold">All {d.challenges.length} on {WEEKLY_BONUS_DAYS} days this week</span>
            <Pay n={EARN.weeklyBonus} on={d.weekly.paid} />
          </div>
          <div className="pt-steps mt-2" role="img" aria-label={`${Math.min(d.weekly.days, d.weekly.need)} of ${d.weekly.need} days`}>
            {Array.from({ length: d.weekly.need }, (_, i) => (
              <i key={i} data-s={i < d.weekly.days ? "got" : undefined} />
            ))}
          </div>
        </li>
      </ul>
      <p className="mt-2 px-1 text-[12px] leading-snug text-muted-foreground">New ones at midnight Eastern. They pay the next time you open the app after doing them.</p>

      {d.quests && (
        <>
          <Head title="This week's quests" right="Ends Monday night" />
          <ul className="rx-panel rx-rows">
            {d.quests.list.map((q) => (
              <li key={q.key}>
                <GoLink to={q.to} className="rx-row">
                  <Tick on={q.done} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`text-[15px] font-semibold ${q.done ? "text-muted-foreground" : ""}`}>{q.label}</span>
                      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-muted-foreground">
                        {fmt(q.have)} of {fmt(q.need)}
                      </span>
                    </span>
                    <LevelBar progress={q.have / q.need} className="mt-1.5 !h-1.5" />
                    <span className="mt-1.5 block text-[13px] leading-snug text-muted-foreground">{q.how}</span>
                  </span>
                  <Pay n={EARN.quest} on={q.done} />
                </GoLink>
              </li>
            ))}
            <li className="rx-row">
              <Tick on={d.quests.sweepPaid} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">All {d.quests.list.length}</span>
                <span className="block text-[13px] text-muted-foreground">Plus a pack with a Chrome or better</span>
              </span>
              <Pay n={EARN.questSweep} on={d.quests.sweepPaid} />
            </li>
          </ul>
        </>
      )}

      <Head title="In your leagues" right={`${goals.filter((g) => g.done).length} of ${goals.length}`} />
      <ul className="rx-panel rx-rows">
        {goals.map((g) => (
          <li key={g.key}>
            <GoLink to={g.to} className="rx-row">
              <Tick on={g.done} />
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-semibold ${g.done ? "text-muted-foreground" : ""}`}>{g.label}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{g.how}</span>
              </span>
              <Pay n={g.amount} on={g.done} />
            </GoLink>
          </li>
        ))}
      </ul>
      <p className="mt-2 px-1 text-[12px] leading-snug text-muted-foreground">Each week, in up to 3 leagues with 4 or more teams. Paid when you open the league. Winning it all pays {fmt(EARN.fantasyTitle)}.</p>

      <Head title="Spend them" />
      <div className="grid grid-cols-2 gap-2.5">
        <Spend to="/cards" Icon={Package} title="Packs" sub="250, Defense 175" />
        <Spend to="/shop?section=cards" Icon={Layers} title="Player Cards" sub="400 each" />
        <Spend to="/shop?section=moments" Icon={Sparkles} title="Moments" sub="1,000 to 3,000" />
        <Spend to="/shop?section=rewards" Icon={Store} title="Rewards shop" sub="Frames, titles, taunts" />
      </div>
      <p className="mt-3 px-1 text-[12px] leading-snug text-muted-foreground">Everyday rewards stop at {DAILY_CAP} a day. Wins, titles, quests, milestones, streak bonuses and level rewards don't count toward that.</p>
    </>
  );
}

function Streak({ d }: { d: Hub }) {
  const s = d.streak;
  const cur = s.current;
  // This seven-day stretch: the last day of each one pays a pack.
  const start = cur > 0 ? Math.floor((cur - (s.checkedIn ? 1 : 0)) / 7) * 7 + 1 : 1;
  const days = Array.from({ length: 7 }, (_, i) => start + i);
  const left = Math.max(0, s.next.at - cur);
  return (
    <section>
      <Head title={`${cur}-day streak`} right={`Best ${s.best}`} />
      <div className="rx-panel p-3.5">
        <div className="pt-days">
          {days.map((n) => {
            const on = n <= cur;
            return (
              <span key={n} data-on={on ? "1" : undefined} data-today={n === cur + (s.checkedIn ? 0 : 1) ? "1" : undefined}>
                <i>{on ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : n % 7 === 0 ? <Package className="h-4 w-4 text-primary" aria-hidden /> : streakPay(n) + d.checkinBonus}</i>
                {n}
              </span>
            );
          })}
        </div>
        <p className="mt-3.5 text-[15px] leading-snug">
          {s.checkedIn ? "You're in for today." : "Checking you in."}{" "}
          <span className="text-muted-foreground">
            +{fmt(s.next.amount)} {left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}, and a pack every 7th day.
          </span>
        </p>
        <div className="mt-3 flex items-center gap-3 border-t border-foreground/10 pt-3">
          <span className="flex gap-1" role="img" aria-label={`${d.savers} of ${MAX_SAVERS} streak savers`}>
            {Array.from({ length: MAX_SAVERS }, (_, i) => (
              <ShieldCheck key={i} className={`h-5 w-5 ${i < d.savers ? "text-primary" : "text-foreground/15"}`} aria-hidden />
            ))}
          </span>
          <span className="min-w-0 flex-1 text-[13px] leading-snug text-muted-foreground">
            {d.savers ? `${d.savers} streak ${d.savers === 1 ? "saver" : "savers"}. Miss a day and one gets used instead of your streak.` : "Streak savers cover a day you miss. You get one every 30 days, and from levels."}
          </span>
        </div>
      </div>
    </section>
  );
}

export function Head({ title, right }: { title: string; right?: string }) {
  return (
    <div className="mb-3 mt-8 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-2xl leading-none">{title}</h2>
      {right && <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{right}</span>}
    </div>
  );
}
export function Tick({ on }: { on: boolean }) {
  return <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${on ? "bg-success text-background" : "shadow-[inset_0_0_0_2px_color-mix(in_oklab,var(--foreground)_24%,transparent)]"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="Done" />}</span>;
}
function Pay({ n, on }: { n: number; on: boolean }) {
  return <span className={`shrink-0 font-display text-lg leading-none tabular-nums ${on ? "text-muted-foreground" : "text-primary"}`}>+{fmt(n)}</span>;
}
function Spend({ to, Icon, title, sub }: { to: string; Icon: typeof Package; title: string; sub: string }) {
  return (
    <GoLink to={to} className="rx-tile h-24 flex-col justify-end p-3.5">
      <Icon className="absolute right-3 top-3 h-6 w-6 text-primary" aria-hidden />
      <span className="font-display text-xl leading-none">{title}</span>
      <span className="mt-1 text-[12px] text-muted-foreground">{sub}</span>
    </GoLink>
  );
}
