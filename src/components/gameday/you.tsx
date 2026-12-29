/** Gameday, You: your ranks, the games you've played, and every season you've finished. */
import type { CSSProperties } from "react";
import type { HomeView } from "@/lib/gameday/core.server";
import { MATCH_PAY } from "@/lib/gameday/pay";
import { POINTS_PER, RANKED_SPORTS, type RankedSport } from "@/lib/gameday/ranked";
import { SPORTS } from "@/lib/rebuild/app";
import { TeamObject } from "@/components/rebuild/app/stage";
import { teamOf } from "./parts";
import { RankMark } from "./rank-mark";
import "./poster-gameday.css";

const MODE = { ranked: "Ranked", casual: "Online", friend: "Friend" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function YouTab({ home, signedIn, onRank, onSignIn }: { home: HomeView | null; signedIn: boolean; onRank: (s: RankedSport) => void; onSignIn: () => void }) {
  if (!signedIn)
    return (
      <section className="pt-2">
        <div className="rx-solo !mt-0">
          <RankMark rank={null} size={210} />
        </div>
        <h1 className="text-center font-display text-[2.4rem] leading-[0.92]">Your record starts with a name</h1>
        <p className="mt-2 text-center text-[15px] leading-snug text-muted-foreground">Sign in to keep your rank, your results and what you win.</p>
        <button type="button" onClick={onSignIn} className="rx-cta mt-4">
          Sign in
        </button>
      </section>
    );
  if (!home) return <div className="h-64 animate-pulse rounded-2xl bg-surface" />;
  const titles = home.past.filter((p) => p.champion);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {RANKED_SPORTS.map((k) => {
          const r = home.ranks[k];
          return (
            <button key={k} type="button" onClick={() => onRank(k)} className="rx-tile flex-col items-center px-3 pb-4 pt-1 !text-center" data-tier={r.rank?.tier ?? "none"} style={{ "--rx-a": "var(--gmd-tier)" } as CSSProperties}>
              <RankMark rank={r.rank} size={132} className="rx-flow" />
              <span className="text-[13px] font-semibold text-muted-foreground">{SPORTS[k].name}</span>
              <span className="font-display text-[1.7rem] leading-none">{r.rank?.name ?? "Unranked"}</span>
              <span className="mt-1 text-[13px]">{r.rank ? `${r.wins} won, ${r.losses} lost` : `${r.left} placement ${r.left === 1 ? "game" : "games"} left`}</span>
            </button>
          );
        })}
      </div>

      {titles.length > 0 && (
        <ul className="rx-panel rx-rows mt-4">
          {titles.map((t) => (
            <li key={`${t.sport}${t.season}`} className="rx-row">
              <img src="/gameday/trophy-s.webp" alt="" width={48} height={48} className="rx-obj h-12 w-12 shrink-0" />
              <span className="font-display text-xl leading-none">
                {SPORTS[t.sport].name} champion, {t.label}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="rx-h">Recent games</h2>
      {home.recent.length === 0 ? (
        <p className="px-1 text-[15px] text-muted-foreground">
          Nothing yet. Playing a real person pays {MATCH_PAY.play} BB Points and {MATCH_PAY.win} more for a win, for your first {MATCH_PAY.perDay} each day.
        </p>
      ) : (
        <ul className="rx-panel rx-rows">
          {home.recent.map((g) => {
            const word = !g.score ? "No result" : g.won === null ? "Tied" : g.won ? "Won" : "Lost";
            return (
              <li key={g.id} className="rx-row">
                <TeamObject sport={g.sport} ab={teamOf(g.sport, g.teams[1])?.ab} left small size={44} className="-ml-1 shrink-0" />
                <span className={`w-11 shrink-0 font-display text-xl leading-none ${g.won ? "text-primary" : g.won === false && g.score ? "text-foreground" : "text-muted-foreground"}`}>{g.score ? word : "None"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">
                    {teamOf(g.sport, g.teams[0])?.ab} against {g.foe}, {teamOf(g.sport, g.teams[1])?.ab}
                  </span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {MODE[g.mode]}, {day(g.at)}
                    {g.why === "forfeit" ? (g.won ? ", they left" : ", you left") : g.why === "void" ? ", no result" : ""}
                  </span>
                </span>
                <span className="text-right">
                  {g.score && (
                    <span className="block font-display text-xl leading-none tabular-nums">
                      {g.score[0]}-{g.score[1]}
                    </span>
                  )}
                  {g.move !== null && g.move !== 0 && <span className="mt-0.5 block text-[13px] font-semibold tabular-nums text-muted-foreground">{`${g.move > 0 ? "+" : "-"}${Math.abs(g.move) * POINTS_PER}`}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {home.past.length > 0 && (
        <>
          <h2 className="rx-h">Past seasons</h2>
          <ul className="rx-panel rx-rows">
            {home.past.map((p) => (
              <li key={`${p.sport}${p.season}`} className="rx-row">
                <RankMark rank={p.rank} size={48} className="-mx-1" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">
                    {p.rank.name}, #{p.place}
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {SPORTS[p.sport].name}, {p.label}, {p.wins}-{p.losses}
                  </span>
                </span>
                {p.points > 0 && <span className="text-[13px] font-semibold">+{p.points.toLocaleString("en-US")}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
