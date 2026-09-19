import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { PredictShell } from "@/components/predict/predict-shell";
import { DAILY_EARN_CAP, MIN_STAKE } from "@/lib/predict-config";

export const Route = createFileRoute("/predict/how")({
  head: () => ({
    meta: [
      { title: `How Points Work | ${APP_NAME}` },
      {
        name: "description",
        content: "Where points come from, what picks pay, and what the Bank is.",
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
            Points are free. You earn them by showing up and calling games right, and you spend them on plays and
            stuff in the Bank. They have no cash value and can't be bought, sold or cashed out.
          </p>
        </Block>

        <Block title="Earning">
          <p>Daily check-in pays 20, 25, 30, 40 then 60 as your streak builds. Miss a day and it resets.</p>
          <p>Every correct Free Pick pays 15.</p>
          <p>
            Mini games are free to play and only ever add points — Quick Snap, Start/Sit, Drive, Streak and Hot Take,
            up to 3 of each per day.
          </p>
          <p>You can earn up to {DAILY_EARN_CAP} points a day.</p>
        </Block>

        <Block title="Points plays">
          <p>
            A play risks points for a bigger return. Minimum {MIN_STAKE}, and it scales with your bank — the sheet
            shows exactly what you win before you lock in. Miss and the stake is gone.
          </p>
          <p>If a game is postponed or a player never takes the field, the pick is voided and any points come back.</p>
        </Block>

        <Block title="Streaks and Sharp Score">
          <p>Free and play records are tracked separately, so a cold streak on one doesn't drag the other down.</p>
          <p>
            Sharp Score reads "Building" until you have 8 graded picks in the last 30 days, then it blends your hit
            rate, volume and net points into one number.
          </p>
        </Block>

        <Block title="Bank">
          <p>
            Bank is where points turn into something people can see: frames, titles, banners and ticket skins.
            Everything you buy is yours for good, and nothing there changes a fantasy or Predict result.
          </p>
          <p>You can hide your exact number from the league and still wear the frame and the title.</p>
        </Block>

        <Block title="Badges">
          <p>
            Picks, streaks and mini games all feed badges, and badges live on your account — earn one anywhere and it
            shows on your profile.
          </p>
        </Block>
      </div>
    </PredictShell>
  );
}
