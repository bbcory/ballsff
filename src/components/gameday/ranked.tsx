/** Gameday, Ranked: where you are, the season, everyone else, and how it works. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CHAMPION_PAY, PLACE_BACK, PLACE_NEW, rankOf, SEASON_MIN, TIERS, type RankedSport } from "@/lib/gameday/ranked";
import type { HomeView } from "@/lib/gameday/core.server";
import { boardQuery } from "./data";
import { Pills, Stage } from "@/components/rebuild/app/stage";
import { PointsBar } from "./parts";
import { RankMark } from "./rank-mark";

const PARTS = [
  { v: "table", label: "Standings" },
  { v: "ranks", label: "Ranks" },
  { v: "how", label: "How it works" },
] as const;

export function RankedTab({ sport, home, signedIn, onPlay, onSignIn }: { sport: RankedSport; home: HomeView | null; signedIn: boolean; onPlay: () => void; onSignIn: () => void }) {
  const [part, setPart] = useState<(typeof PARTS)[number]["v"]>("table");
  const board = useQuery({ ...boardQuery(sport), enabled: signedIn && !!home });
  const r = home?.ranks[sport];
  const s = home?.season;
  const b = board.data;
  const left = r ? r.need - r.left : 0;
  return (
    <>
      <div data-tier={r?.rank?.tier ?? "none"}>
      <Stage kind="gameday" a="var(--gmd-tier)" className="!pt-0">
        <div className="rx-solo !mt-0">
          <RankMark rank={r?.rank ?? null} size={220} />
        </div>
        <h1 className="text-center font-display text-[3.2rem] leading-[0.9]">{r?.rank?.name ?? "Unranked"}</h1>
        {r?.rank ? (
          <div className="mt-3 w-full">
            <PointsBar rating={r.rating} />
            <div className="mt-2 flex justify-between text-[13px] font-semibold">
              <span>{r.rank.tier === "elite" ? `${r.rank.points} points` : `${r.rank.points} of 100 points`}</span>
              <span>
                {r.wins} won, {r.losses} lost{r.draws ? `, ${r.draws} tied` : ""}
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-3 w-full">
            <div className="flex gap-1.5" role="img" aria-label={`${left} of ${r?.need ?? PLACE_NEW} placement games played`}>
              {Array.from({ length: r?.need ?? PLACE_NEW }, (_, i) => (
                <i key={i} className={`h-2.5 flex-1 rounded-full ${i < left ? "bg-primary" : "bg-surface-3"}`} />
              ))}
            </div>
            <p className="mt-2 text-center text-[15px]">{r && left > 0 ? `${r.left} more placement ${r.left === 1 ? "game" : "games"} to get your rank.` : `Play ${r?.need ?? PLACE_NEW} placement games to get your rank.`}</p>
          </div>
        )}
        <button type="button" onClick={signedIn ? onPlay : onSignIn} className="rx-cta mt-5">
          {signedIn ? (r?.rank ? "Find a ranked game" : "Play a placement game") : "Sign in to play"}
        </button>
      </Stage>
      </div>

      {s && (
        <p className="mt-4 px-1 text-[15px] leading-snug text-muted-foreground">
          {s.preseason ? <strong className="text-foreground">Preseason.</strong> : <strong className="text-foreground">{s.label} season.</strong>} {s.daysLeft === 1 ? "Last day." : `${s.daysLeft} days left.`}{" "}
          {s.preseason ? "Ranks are real, but nothing is won yet. The first full season starts on the 1st." : `Play ${SEASON_MIN} ranked games to be paid at the end.`}
        </p>
      )}

      <div className="mb-3 mt-6">
        <Pills label="Show" value={part} options={PARTS} onPick={setPart} />
      </div>
      {part === "table" && (!signedIn ? (
        <p className="px-1 text-[15px] text-muted-foreground">Sign in to see who is on top.</p>
      ) : !b ? (
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      ) : b.rows.length === 0 ? (
        <p className="px-1 text-[15px] text-muted-foreground">Nobody has finished their placement games yet. First one in goes on top.</p>
      ) : (
        <>
          {b.you && b.you.place > b.rows.length && (
            <p className="mb-3 px-1 text-[15px] font-semibold">
              You're #{b.you.place} of {b.total}.
            </p>
          )}
          <ol className="rx-panel rx-rows">
            {b.rows.map((x) => (
              <li key={x.place} className={`flex h-[3.25rem] items-center gap-2.5 px-3 ${x.you ? "bg-primary/10 font-bold" : ""}`}>
                <span className="w-6 text-right font-display text-xl leading-none tabular-nums text-muted-foreground">{x.place}</span>
                <RankMark rank={x.rank} size={36} className="-mx-1" />
                <span className="min-w-0 flex-1 truncate text-[15px]">{x.name}</span>
                <span className="text-[13px] tabular-nums text-muted-foreground">
                  {x.wins}-{x.losses}
                </span>
                <span className="w-[5.4rem] text-right text-[13px] font-semibold tabular-nums">{x.rank.tier === "elite" ? `Elite ${x.rank.points}` : x.rank.name}</span>
              </li>
            ))}
          </ol>
        </>
      ))}

      {part === "ranks" && <ul className="rx-panel rx-rows">
        {[...TIERS].reverse().map((t) => (
          <li key={t.key} className="flex h-16 items-center gap-3 px-3">
            <RankMark rank={rankOf(t.key === "elite" ? t.min : t.key === "bronze" ? 920 : t.min + 110)} size={52} />
            <span className="flex-1 text-[15px] font-semibold">{t.label}</span>
            <span className="text-[13px] text-muted-foreground">{t.pay.toLocaleString("en-US")} BB Points a season</span>
          </li>
        ))}
      </ul>}

      {part === "how" && <ul className="gmd-rules rx-panel rx-rows">
        <li>Each sport has its own rank. Your first season takes {PLACE_NEW} placement games; after that it's {PLACE_BACK}.</li>
        <li>You're matched with people near your rank. The longer you wait, the wider it looks.</li>
        <li>Play as any team. Winning with a weaker team earns more points, and losing with a stronger one costs more.</li>
        <li>Quitting is a loss. If your phone drops out, you have about half a minute to get back.</li>
        <li>If the two phones don't agree on the score, nobody's rank moves.</li>
        <li>A season is one month. Everyone who played {SEASON_MIN} ranked games is paid for where they finished, and first place gets the champion title and {CHAMPION_PAY.toLocaleString("en-US")} more. Then every rank moves halfway back to the middle.</li>
      </ul>}
    </>
  );
}
