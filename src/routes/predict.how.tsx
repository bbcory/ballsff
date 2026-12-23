import { createFileRoute, Link } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { PredictShell } from "@/components/predict/predict-shell";
import { DAILY_CAP, EARN_GUIDE } from "@/lib/points";

export const Route = createFileRoute("/predict/how")({
  head: () => ({
    meta: [
      { title: `How Points Work | ${APP_NAME}` },
      {
        name: "description",
        content: "Where BB Points come from, what levels give you and what you can spend them on.",
      },
      { property: "og:title", content: `How Points Work | ${APP_NAME}` },
      { property: "og:description", content: "The whole points system in one page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HowPage,
});

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
      <h2 className="font-display text-[15px] uppercase">{title}</h2>
      <div className="mt-1.5 space-y-1.5 text-[12px] leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

function HowPage() {
  return (
    <PredictShell title="How points work" back="/predict">
      <div className="space-y-3 pb-4">
        <Block title="The short version">
          <p>
            BB Points are free. You earn them by playing in your leagues, following live games, clearing daily
            challenges and leveling up. You spend them on card packs, Player Cards and items for your profile. They
            have no cash value and can't be bought, sold or cashed out.
          </p>
          <p>Everyday earning tops out at {DAILY_CAP} points a day. Big one-time rewards (a title, a level-up) don't count toward it.</p>
        </Block>
        {EARN_GUIDE.map((g) => (
          <Block key={g.group} title={g.group}>
            <ul className="space-y-1.5">
              {g.rows.map(([what, pays]) => (
                <li key={what} className="flex items-baseline justify-between gap-3">
                  <span>{what}</span>
                  <span className="shrink-0 text-right text-[12px] font-semibold text-foreground">{pays}</span>
                </li>
              ))}
            </ul>
          </Block>
        ))}
        <Block title="Levels">
          <p>
            Everything you earn counts toward your BB Level — 100 levels, each with its own reward: points, bonus packs,
            guaranteed Vault packs, Set Points, level-only items and extra daily packs.{" "}
            <Link to="/points" search={{ tab: "levels" }} className="font-semibold text-primary">See the ladder</Link>
          </p>
        </Block>
        <Block title="Live Picks and mini games">
          <p>
            Live Picks and mini games are free calls. A right call earns points and a wrong one costs nothing — nothing
            is ever put at risk.
          </p>
        </Block>
        <Block title="Spending points">
          <p>
            Cards: extra packs, Player Cards and Moments, with every pack's odds shown before you open it. The Bank:
            frames, titles, banners, chat styles and taunts. Everything you buy is yours for good, and nothing there
            changes a fantasy result.
          </p>
        </Block>
      </div>
    </PredictShell>
  );
}
