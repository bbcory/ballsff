/** Career — Legacy: every season, everything won, and what it adds up to. */
import { GuysCard, type GuyAct } from "./guys";
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { CareerSave, SeasonLine, Squad } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { eachTitleOnce, hallMore, legacyOf } from "@/lib/career/math";
import { mainStats, readStat, STAT_SHORT } from "@/lib/career/stats";
import { bigNights, endingOn } from "@/lib/career/ending";
import { useArcade } from "./arcade-place";
import { SquadPage } from "./box-score";
import { HowHereLink } from "./how-here-page";
import { HisFigure } from "./his-figure";

const STRONG = 74;
const STAGE: Record<string, string> = { hs: "High school", college: "College", pro: "Pro", predraft: "Before the draft", retired: "After" };

export function LegacyTab({ kit, save, colors, onGuy }: { kit: Kit; save: CareerSave; colors: { c: string; c2: string; word: string }; onGuy?: GuyAct | undefined }) {
  const p = save.player;
  const arcade = useArcade();
  const lines = kit.world.history(save.world);
  const squads = kit.world.squads?.(save.world) ?? [];
  const [squad, setSquad] = useState<Squad | null>(null);
  const leg = useMemo(() => legacyOf(save.facts, lines), [save.facts, lines]);
  const pick = save.facts.filter((f) => f.k === "draft.pick").at(-1);
  const undrafted = save.facts.some((f) => f.k === "draft.undrafted");
  const cols = mainStats(save.sport, p.pos);
  const BAR = STRONG + hallMore(save.world);
  const pct = Math.min(100, (leg.score / BAR) * 100);
  // (His career is over: nothing is said as if more could come.)
  const done = save.facts.some((f) => f.k === "retire");
  const total = (stage: SeasonLine["stage"]) => {
    const xs = lines.filter((l) => l.stage === stage);
    return { gp: xs.reduce((n, l) => n + l.gp, 0), v: (k: string) => xs.reduce((n, l) => n + (l.stats[k] ?? 0), 0), n: xs.length };
  };
  // The big things, newest first. A plain result isn't a moment, and one season keeps its three best nights.
  const nights: Record<number, number> = {};
  const mended = endingOn();
  const head = mended ? (save.world as { h2h?: { n: string; w: number; l: number } }).h2h : undefined;
  const filed = eachTitleOnce(save.facts);
  const moments = (mended ? bigNights(filed) : filed).filter((f) => f.t && ["commit", "draft.pick", "draft.undrafted", "award", "title", "allpro", "allstar", "mvp", "record", "milestone", "transfer", "trade", "captain", "hof", "retire", "game.big"].includes(f.k)).filter((f) => f.k !== "game.big" || (f.t!.length > 14 && (nights[f.s] = (nights[f.s] ?? 0) + 1) <= 3)).reverse();
  const score = (
    <section className="cr-legacy">
      <div className="cr-legacy-ring" style={{ "--p": `${pct}%` } as React.CSSProperties}>
        <b>{leg.score}</b>
      </div>
      <div className="min-w-0 flex-1">
        <h2>{pct >= 100 ? "Hall of Fame career" : pct >= 70 ? "In the conversation" : pct >= 35 ? "A real career" : pct > 0 ? (done ? "It's in the book" : "A good start") : "Nothing in the book yet"}</h2>
        <p>{pct >= 100 ? "The rest is about how high." : done ? `${Math.max(0, BAR - leg.score)} short of a strong case for the Hall of Fame.` : `${Math.max(0, BAR - leg.score)} more for a strong case for the Hall of Fame.`}</p>
      </div>
    </section>
  );
  return (
    <>
      <h1 className="mb-3 mt-1 font-display text-[2.6rem] leading-[0.9]">Legacy</h1>
      {/* Arcade: the proud page. He stands over what it all adds up to. */}
      {arcade ? (
        <div className="ar-honor">
          <div className="ar-proud">
            <HisFigure kit={kit} save={save} colors={colors} className="ar-fig" />
          </div>
          {score}
        </div>
      ) : (
        score
      )}
      {leg.parts.length > 0 && (
        <ul className="rx-panel rx-rows mt-3">
          {/* These are points toward the vote, not how many of each he has. */}
          {mended && <li className="flex min-h-11 items-center px-4 text-[13px] text-muted-foreground">Points toward the Hall of Fame. {BAR} is a strong case.</li>}
          {leg.parts.map((x) => (
            <li key={x.t} className="flex min-h-12 items-center justify-between px-4 text-[15px]">
              <span>{x.t}</span>
              <b className="tabular-nums">{mended ? `+${x.v}` : x.v}</b>
            </li>
          ))}
        </ul>
      )}
      {(pick || undrafted) && (
        <section className="cr-pickcard">
          <small>{pick ? "Overall pick" : "The draft"}</small>
          <b>{pick ? String(pick.v) : "Undrafted"}</b>
          <span>
            {p.first} {p.last}
          </span>
        </section>
      )}
      {/* (Him and his rival, once they have shared a floor.) */}
      {head && (
        <section className="rx-panel mt-3 flex min-h-14 items-center justify-between gap-3 px-4 text-[15px] font-semibold">
          <span className="min-w-0 truncate">You and {head.n}</span>
          <b className="shrink-0 tabular-nums">{head.w}-{head.l}</b>
        </section>
      )}
      <HowHereLink save={save} className="rx-panel mt-3 flex min-h-14 w-full items-center justify-between px-4 text-left text-[15px] font-semibold" />
      <h2 className="rx-h !mb-2">Season by season</h2>
      {lines.length ? (
        <div className="cr-table" data-no-swipe-back>
          <table>
            <thead>
              <tr>
                <th>Year</th>
                <th>Team</th>
                <th>G</th>
                {cols.map((k) => (
                  <th key={k}>{STAT_SHORT[k] ?? k}</th>
                ))}
                <th>OVR</th>
              </tr>
            </thead>
            <tbody>
              {[...lines].reverse().map((l) => (
                <tr key={`${l.season}${l.stage}${l.ab}`}>
                  <td>{l.season}</td>
                  <td>{l.ab}</td>
                  <td>{l.gp}</td>
                  {cols.map((k) => (
                    <td key={k}>{readStat(save.sport, k, l.stats[k] ?? 0, l.gp)}</td>
                  ))}
                  <td>{l.ovr}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {(["pro", "college"] as const).map((s) => {
                const t = total(s);
                return t.n ? (
                  <tr key={s}>
                    <td colSpan={2}>{STAGE[s]}</td>
                    <td>{t.gp}</td>
                    {cols.map((k) => (
                      <td key={k}>{readStat(save.sport, k, t.v(k), t.gp)}</td>
                    ))}
                    <td />
                  </tr>
                ) : null;
              })}
            </tfoot>
          </table>
        </div>
      ) : (
        <p className="cr-empty">Your first season goes here when it's over.</p>
      )}
      <GuysCard kit={kit} save={save} onAct={onGuy} />
      {squads.length > 0 && (
        <>
          <h2 className="rx-h !mb-2">Your teams</h2>
          <ul className="rx-panel rx-rows">
            {[...squads].reverse().map((q) => (
              <li key={`${q.season}${q.stage}${q.ab}`}>
                <button type="button" onClick={() => setSquad(q)} className="flex min-h-14 w-full items-center gap-3 pl-4 pr-2.5 text-left text-[15px]">
                  <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{q.season}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate">{q.team}</b>
                    <span className="block text-[13px] text-muted-foreground">
                      {q.record} · everyone's stats
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {squad && <SquadPage sport={save.sport} squad={squad} onBack={() => setSquad(null)} />}
      {moments.length > 0 && (
        <>
          <h2 className="rx-h !mb-2">Moments</h2>
          <ol className="cr-time">
            {moments.slice(0, 60).map((f, i) => (
              <li key={i}>
                <small>{f.s}</small>
                <span>{f.t}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
