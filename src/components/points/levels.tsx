/** BB Points, Levels: all 100, a tier at a time, with everything each one gives. */
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Stage } from "@/components/rebuild/app/stage";
import { MAX_LEVEL, ladderTotals, levelBoughtPacks, levelCheckinBonus, levelFreePacks, levelRewards, levelThreshold, tierSpans, type LevelInfo } from "@/lib/points";
import { LevelBadge, tierKey } from "./level-badge";
import { RewardPreview } from "./level-ladder";
import { Head } from "./today";

const fmt = (n: number) => n.toLocaleString("en-US");
const TIERS = tierSpans();

export function LevelsTab({ info }: { info: LevelInfo }) {
  const mine = TIERS.findIndex((t) => info.level >= t.from && info.level <= t.to);
  // On the last level of a tier, what's next is in the one after.
  const [at, setAt] = useState(info.level === TIERS[mine]!.to && mine < TIERS.length - 1 ? mine + 1 : mine);
  const t = TIERS[at]!;
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && strip.current) strip.current.scrollTo({ left: el.offsetLeft - strip.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [at]);
  const levels = Array.from({ length: t.to - t.from + 1 }, (_, i) => t.from + i);
  const totals = ladderTotals();
  const reached = info.level >= t.from;
  const wear = levels.some((n) => n <= info.level && levelRewards(n).some((r) => r.type === "item"));
  return (
    <>
      <div ref={strip} className="lv-strip mt-2" role="group" aria-label="Tiers">
        {TIERS.map((x, i) => (
          <button key={x.name} type="button" aria-pressed={i === at} data-lv={tierKey(x.name)} onClick={() => setAt(i)}>
            <LevelBadge level={x.from} px={64} dim={info.level < x.from} />
            {x.name}
          </button>
        ))}
      </div>

      <div data-lv={tierKey(t.name)}>
        <Stage kind="franchise" a="var(--lv)" className="!mt-0 !pt-2">
          <div className="flex items-center gap-1">
            <LevelBadge level={i0(info.level, t)} px={168} dim={!reached} className="-ml-3" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-[2.7rem] leading-[0.88]">{t.name}</h1>
              <p className="mt-2 text-[15px] font-semibold">{t.from === t.to ? `Level ${t.from}` : `Levels ${t.from} to ${t.to}`}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                {info.level > t.to ? "Finished" : reached ? "You're here" : `${fmt(levelThreshold(t.from) - info.earned)} more points to get in`}
              </p>
            </div>
          </div>
        </Stage>
        {wear && (
          <Link to="/shop" search={{ section: "rewards" } as never} className="rx-alt mt-3">
            Wear what you've unlocked
          </Link>
        )}
        <ol className="lv-road mt-6">
          {levels.map((n) => {
            const done = info.level >= n;
            const next = info.level + 1 === n;
            const gifts = levelRewards(n);
            return (
              <li key={n} className="lv-step" data-done={info.level > n ? "1" : undefined}>
                <LevelBadge level={n} px={58} dim={!done && !next} />
                <div className={`rx-panel p-3.5 ${next ? "!shadow-[inset_0_0_0_1.5px_var(--lv)]" : done ? "" : "opacity-80"}`}>
                  <p className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                    <span className="tabular-nums text-muted-foreground">{n === 1 ? "Where everyone starts" : `${fmt(levelThreshold(n))} points earned`}</span>
                    {done ? <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={3} aria-label="Reached" /> : next ? <span className="shrink-0 tabular-nums">{fmt(levelThreshold(n) - info.earned)} to go</span> : null}
                  </p>
                  {gifts.length > 0 && (
                    <div className="lv-gifts mt-3">
                      {gifts.map((r, i) => (
                        <RewardPreview key={i} reward={r} />
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {at < TIERS.length - 1 && (
        <button type="button" onClick={() => (setAt(at + 1), window.scrollTo({ top: 0 }))} className="rx-alt">
          On to {TIERS[at + 1]!.name}
        </button>
      )}

      <Head title="What your level does every day" />
      <dl className="rx-panel rx-rows">
        {(
          [
            ["Extra free packs", levelFreePacks(info.level), "1 at Level 15, 2 at 25, 3 at 30, 4 at 50, 5 at 100"],
            ["Extra packs you can buy", levelBoughtPacks(info.level), "1 at Level 20, 2 at 60"],
            ["Added to your check-in", levelCheckinBonus(info.level), "10 at Level 40, 20 at 70, 30 at 90"],
          ] as const
        ).map(([k, v, when]) => (
          <div key={k} className="rx-row">
            <dt className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{k}</span>
              <span className="block text-[13px] text-muted-foreground">{when}</span>
            </dt>
            <dd className={`font-display text-2xl leading-none ${v ? "text-primary" : "text-muted-foreground"}`}>+{v}</dd>
          </div>
        ))}
      </dl>

      <Head title="How levels work" />
      <ul className="gmd-rules rx-panel rx-rows">
        <li>Every BB Point you earn by playing moves you up. Spending never moves you down.</li>
        <li>
          All {MAX_LEVEL} levels together pay {fmt(totals.points)} BB Points, {totals.vault} guaranteed packs, {totals.packs} bonus packs and {totals.items} things to wear that can't be bought.
        </li>
        <li>A guaranteed pack's best card is at least what it says, from Chrome up to a Black 1/1. Open them any time; they don't use up your free pack.</li>
        <li>Points that level rewards pay you don't count toward the next level. Points the site gives out count up to Level 30.</li>
      </ul>
    </>
  );
}
/** The number on the big crest: your own level when it's your tier, otherwise where the tier starts. */
const i0 = (level: number, t: { from: number; to: number }) => (level >= t.from && level <= t.to ? level : t.from);
