import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { PredictShell } from "@/components/predict/predict-shell";
import { DAILY_EARN_CAP, DAILY_RISK_CAP, FREE_PICK_REWARD_CAP, MIN_STAKE } from "@/lib/predict-config";

export const Route = createFileRoute("/predict/how")({
  head: () => ({
    meta: [
      { title: `How Points Work | ${APP_NAME}` },
      {
        name: "description",
        content: "Where points come from, what a free pick pays, how streaks build and what a points play returns.",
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
            Points are free. You earn them by showing up and calling games right, and you spend them on plays, mini
            games and cosmetics. They have no cash value and can't be bought, sold or cashed out.
          </p>
        </Block>

        <Block title="Earning">
          <p>Daily check-in pays 20, 25, 30, 40 then 60 as your streak builds. Miss a day and it resets.</p>
          <p>
            Free picks pay when they hit — 8 points early in a streak, up to 50 once you're rolling, plus milestone
            bonuses at 3, 5, 7, 10, 15 and 20 in a row.
          </p>
          <p>
            You can earn up to {DAILY_EARN_CAP} points a day, with a little overflow room for milestone bonuses. The
            first {FREE_PICK_REWARD_CAP} free picks each day are the ones that pay; after that they still count for your
            streak.
          </p>
        </Block>

        <Block title="Points plays">
          <p>
            A play risks points for a bigger return. Minimum {MIN_STAKE}, maximum is 200 or 20% of your balance,
            whichever is smaller — so you can never dump everything on one game.
          </p>
          <p>
            Most lines return 1.85x. Win streaks add a boost up to 1.20x total, including the boost you get for picking
            a player on your own fantasy roster.
          </p>
          <p>You can put at most {DAILY_RISK_CAP} points at risk per day.</p>
        </Block>

        <Block title="The BB Line">
          <p>
            Every line on the board is ours. We build it from our own season data and BB Scores. It is not a sportsbook
            line and it isn't meant to be one.
          </p>
          <p>If a game is postponed, or a player never takes the field, the pick is voided and any points come back.</p>
        </Block>

        <Block title="Streaks and Sharp Score">
          <p>Free and play records are tracked separately, so a cold streak on one doesn't drag the other down.</p>
          <p>
            Sharp Score reads "Building" until you have 8 graded picks in the last 30 days, then it blends your hit rate,
            volume and net points into one number.
          </p>
        </Block>

        <Block title="Mini games">
          <p>
            Five short games: Quick Snap (4 calls off tonight's slate), Start/Sit (two players, who goes off), Drive
            (three reads on one game), Streak (one pick a day) and Hot Take (five quick questions).
          </p>
          <p>
            Entries come out of your bank and payouts go back in, both on the ledger. Fifteen entries per game per day.
            If a question gets voided the thresholds drop with it, and if too few survive your entry comes back.
          </p>
          <p>
            Payouts count toward the daily earn cap. If a return would break the cap we pay what's left and tell you
            straight out.
          </p>
          <p>Play any game on back-to-back days and you pick up a bonus at 5 days and again at 10.</p>
        </Block>

        <Block title="Bank">
          <p>
            Bank is where points turn into something people can see: frames, titles, banners and pick-ticket skins.
            Nothing in there changes a fantasy or Predict result.
          </p>
          <p>
            Titles are limited per league each week and expire after seven days. The Bank Crown isn't for sale — it goes
            to whoever holds the most points when the week flips Monday morning.
          </p>
          <p>You can hide your exact number from the league and still wear the frame and the title.</p>
        </Block>

        <Block title="Badges">
          <p>
            Picks, streaks and mini games all feed badges, and badges live on your account — earn one in any league and
            it shows on your profile.
          </p>
        </Block>
      </div>
    </PredictShell>
  );
}
