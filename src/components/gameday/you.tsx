/** Gameday, You: your ranks, the games you've played, and every season you've finished. */
import { Trophy } from "lucide-react";
import type { HomeView } from "@/lib/gameday/core.server";
import { MATCH_PAY } from "@/lib/gameday/pay";
import { POINTS_PER, RANKED_SPORTS, type RankedSport } from "@/lib/gameday/ranked";
import { SPORTS } from "@/lib/rebuild/app";
import { Pennant } from "./pennant";
import { teamOf } from "./parts";

const MODE = { ranked: "Ranked", casual: "Online", friend: "Friend" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function YouTab({ home, signedIn, onRank, onSignIn }: { home: HomeView | null; signedIn: boolean; onRank: (s: RankedSport) => void; onSignIn: () => void }) {
  if (!signedIn)
    return (
      <section className="pt-4">
        <h1 className="font-display text-[2.6rem] leading-[0.92]">Your record starts with a name</h1>
        <p className="mt-2 text-[15px] leading-snug">Sign in to keep your rank, your results and what you win.</p>
        <button type="button" onClick={onSignIn} className="gmd-cta mt-4">
          Sign in
        </button>
      </section>
    );
  if (!home) return <div className="h-64 animate-pulse bg-surface" />;
  const titles = home.past.filter((p) => p.champion);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {RANKED_SPORTS.map((k) => {
          const r = home.ranks[k];
          return (
            <button key={k} type="button" onClick={() => onRank(k)} className="gmd-hero !items-start !p-3 text-left" data-tier={r.rank?.tier ?? "none"}>
              <Pennant rank={r.rank} size={46} />
              <span className="mt-2 text-[13px] font-semibold">{SPORTS[k].name}</span>
              <span className="font-display text-[1.7rem] leading-none">{r.rank?.name ?? "Unranked"}</span>
              <span className="mt-1 text-[13px]">{r.rank ? `${r.wins} won, ${r.losses} lost` : `${r.left} placement ${r.left === 1 ? "game" : "games"} left`}</span>
            </button>
          );
        })}
      </div>

      {titles.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {titles.map((t) => (
            <li key={`${t.sport}${t.season}`} className="flex items-center gap-3 bg-primary p-3 text-primary-foreground">
              <Trophy className="h-6 w-6 shrink-0" aria-hidden />
              <span className="font-display text-xl leading-none">
                {SPORTS[t.sport].name} champion, {t.label}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 font-display text-2xl leading-none">Recent games</h2>
      {home.recent.length === 0 ? (
        <p className="mt-2 text-[15px] text-muted-foreground">
          Nothing yet. Playing a real person pays {MATCH_PAY.play} BB Points and {MATCH_PAY.win} more for a win, for your first {MATCH_PAY.perDay} each day.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {home.recent.map((g) => {
            const word = !g.score ? "No result" : g.won === null ? "Tied" : g.won ? "Won" : "Lost";
            return (
              <li key={g.id} className="flex min-h-14 items-center gap-3 py-2">
                <span className={`w-12 shrink-0 font-display text-xl leading-none ${g.won ? "text-primary" : g.won === false && g.score ? "text-foreground" : "text-muted-foreground"}`}>{g.score ? word : "None"}</span>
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
          <h2 className="mt-8 font-display text-2xl leading-none">Past seasons</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {home.past.map((p) => (
              <li key={`${p.sport}${p.season}`} className="flex min-h-14 items-center gap-3 py-2">
                <Pennant rank={p.rank} size={28} className="shrink-0" />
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
