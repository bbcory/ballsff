/** Career — Season: where he stands, what's coming, and before the draft, where the draft world has him. */
import { HowHereLink } from "./how-here-page";
import { GuysCard, type GuyAct } from "./guys";
import { Fragment, useState } from "react";
import type { CareerSave, DraftView, SeasonView } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { mainStats, readStat, STAT_NAME } from "@/lib/career/stats";
import { Pills } from "@/components/rebuild/app/stage";
import { ChevronRight } from "lucide-react";
import { useArcade } from "./arcade-place";
import { clean } from "./bits";
import { BoxPage, StatTables } from "./box-score";
import "@/components/rebuild/gameday/small";

export function SeasonTab({ kit, save, onDraft, onGuy }: { kit: Kit; save: CareerSave; onDraft?: (() => void) | undefined; onGuy?: GuyAct | undefined }) {
  const p = save.player;
  const s = kit.world.season(save.world, p);
  const now = kit.world.now(save.world, p);
  const d = kit.world.draft(save.world, p);
  const [part, setPart] = useState<"games" | "stats" | "depth" | "draft">(d ? "draft" : "games");
  const gp = s.schedule.filter((g) => g.result).length;
  const [open, setOpen] = useState<number | null>(null);
  const arcade = useArcade();
  // Before the first game four zeros say nothing: the game itself stands there.
  const first = arcade && !gp ? s.schedule.find((g) => g.next) : undefined;
  const game = open === null ? undefined : s.schedule[open];
  const options = [{ v: "games", label: "Games" }, ...(s.team ? [{ v: "stats" as const, label: "Stats" }] : []), { v: "depth", label: "Team" }, ...(d ? [{ v: "draft" as const, label: "Draft" }] : [])] as const;
  const head = (
    <>
      <div className="mb-3 mt-1">
        <h1 className="font-display text-[2.6rem] leading-[0.9]">{now.season}</h1>
        <p className="mt-1.5 text-[14px] text-muted-foreground">{s.standing}</p>
      </div>
      {first ? (
        <section className="ar-first">
          <small>First game, {first.when}</small>
          <b>
            {first.home ? "" : "at "}
            {first.vs}
          </b>
        </section>
      ) : (
      <dl className="cr-stats">
        {mainStats(save.sport, p.pos).map((k) => (
          <div key={k}>
            <dd>{readStat(save.sport, k, s.stats[k] ?? 0, gp)}</dd>
            {/* (One of anything is one.) */}
            <dt>{arcade && String(readStat(save.sport, k, s.stats[k] ?? 0, gp)) === "1" ? STAT_NAME[k]?.replace(/ches$/, "ch").replace(/s$/, "") : STAT_NAME[k]}</dt>
          </div>
        ))}
      </dl>
      )}
    </>
  );
  const body = (
    <>
      <Pills label="Show" value={part} options={options} onPick={setPart} />
      {part === "games" && (
        <ol className="rx-panel rx-rows mt-3">
          {s.schedule.map((g, i) => {
            const row = (
              <>
                <span className="w-16 shrink-0 text-[13px] text-muted-foreground">{g.when}</span>
                <span className={`min-w-0 flex-1 py-1 leading-tight ${g.next ? "font-bold" : ""}`}>
                  {g.home ? "" : "at "}
                  {g.vs}
                </span>
                {g.result ? (
                  <span className="tabular-nums">
                    <b className={g.won ? "text-success" : "text-muted-foreground"}>{g.won ? "W" : g.result.startsWith("T ") ? "T" : "L"}</b> {g.result.replace(/^[WLT] (?=\d)/, "")}
                  </span>
                ) : g.next ? (
                  <span className="text-[13px] font-semibold text-primary">Next</span>
                ) : null}
              </>
            );
            // His week off has no game of its own: without a line the list jumps from one week to the one after next.
            const week = (x?: string) => Number(/^Week (\d+)$/.exec(x ?? "")?.[1]);
            const off = arcade && save.sport === "nfl" && week(g.when) - week(s.schedule[i - 1]?.when) === 2;
            return (
              <Fragment key={i}>
              {off && (
                <li className="flex min-h-[3.25rem] items-center gap-3 px-4 text-[15px] text-muted-foreground">
                  <span className="w-16 shrink-0 text-[13px]">Week {week(g.when) - 1}</span>
                  <span>Bye week</span>
                </li>
              )}
              <li data-next={g.next ? "1" : undefined}>
                {g.box ? (
                  <button type="button" onClick={() => setOpen(i)} aria-label={`Box score, ${g.when}, ${g.vs}`} className="flex min-h-[3.25rem] w-full items-center gap-3 pl-4 pr-2.5 text-left text-[15px]">
                    {row}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                ) : (
                  <div className="flex min-h-[3.25rem] items-center gap-3 px-4 text-[15px]">{row}</div>
                )}
              </li>
              </Fragment>
            );
          })}
          {!s.schedule.length && <li className="px-4 py-3 text-[15px] text-muted-foreground">No games on the calendar.</li>}
        </ol>
      )}
      {game?.box && <BoxPage sport={save.sport} box={game.box} us={now.team?.name ?? "Us"} them={game.vs} head={`${game.won ? "Won" : game.result?.startsWith("T ") ? "Tied" : "Lost"} ${(game.result ?? "").replace(/^[WLT] (?=\d)/, "")}${game.home ? "" : ` at ${game.vs}`}`} onBack={() => setOpen(null)} />}
      {part === "stats" && <StatTables sport={save.sport} lines={s.team ?? []} games empty="No games in the book yet. Everyone's stats show up here after the first one." />}
      {part === "depth" && (
        <>
          <h2 className="rx-h !mb-2">Your spot</h2>
          {s.spot && <p className="-mt-1 mb-2 px-1 text-[14px] leading-snug text-muted-foreground">{s.spot}</p>}
          <ol className="rx-panel rx-rows">
            {s.depth.map((x, i) => (
              <li key={i} className={`flex min-h-[3.25rem] items-center gap-3 px-4 text-[15px] ${x.me ? "font-bold" : ""}`}>
                <span className="w-5 font-display text-xl leading-none text-muted-foreground">{x.at === 0 ? "" : (x.at ?? i + 1)}</span>
                <span className="min-w-0 flex-1 truncate">{x.me ? `${p.first} ${p.last}` : x.name}</span>
                <span className="text-[13px] font-normal text-muted-foreground">{x.year}</span>
                <b className="tabular-nums">{x.ovr}</b>
              </li>
            ))}
          </ol>
          <GuysCard kit={kit} save={save} onAct={onGuy} />
          <h2 className="rx-h !mb-2">Trust</h2>
          <ul className="rx-panel grid gap-4 p-4">
            {s.trust.map((x) => (
              <li key={x.who}>
                <div className="flex justify-between text-[15px]">
                  <span className="font-semibold">{x.who}</span>
                  <span className="text-muted-foreground">{x.v >= 80 ? "All in on you" : x.v >= 60 ? "Believes in you" : x.v >= 40 ? "Watching" : x.v >= 20 ? "Not sure" : "Looking at somebody else"}</span>
                </div>
                <div className="cr-wear !mt-2" data-good="1">
                  <i style={{ width: `${Math.max(3, x.v)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {s.board && s.board.length > 0 && <Colleges rows={s.board} />}
          {!s.board && s.table && s.table.length > 0 && (
            <>
              <h2 className="rx-h !mb-2">{s.tableName ?? "Standings"}</h2>
              <ol className="rx-panel rx-rows">
                {s.table.map((x, i) => (
                  <li key={i} className={`flex min-h-12 items-center gap-3 px-4 text-[15px] ${x.me ? "font-bold" : ""}`}>
                    <span className="w-5 text-muted-foreground">{i + 1}</span>
                    <span className="flex-1 truncate">{x.name}</span>
                    <span className="tabular-nums">{x.rec}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {s.awards.length > 0 && (
            <>
              <h2 className="rx-h !mb-2">Awards</h2>
              <ul className="rx-panel rx-rows">
                {s.awards.map((a) => (
                  <li key={a.name} className="flex min-h-12 items-center justify-between px-4 text-[15px]">
                    <span>{a.name}</span>
                    <b>{a.odds}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {part === "draft" && d && <Draft d={d} />}
      {onDraft && part === "games" && (
        <button type="button" onClick={onDraft} className="rx-alt mt-4">
          Watch draft night again
        </button>
      )}
    </>
  );
  // (The two halves sit side by side when the arcade screen is sideways.)
  return arcade ? (
    <div className="ar-season">
      <div>
        {head}
        <HowHereLink save={save} className="rx-panel mb-3 flex min-h-12 w-full items-center justify-between px-4 text-left text-[15px] font-semibold" />
      </div>
      <div>{body}</div>
    </div>
  ) : (
    <>
      {head}
      {body}
    </>
  );
}

function Draft({ d }: { d: DraftView }) {
  const pts = d.line.filter((x) => x.pick !== null) as { when: string; pick: number }[];
  const worst = Math.max(60, ...pts.map((x) => x.pick));
  const X = (i: number) => (pts.length > 1 ? 8 + (i / (pts.length - 1)) * 304 : 160);
  const Y = (v: number) => 14 + ((v - 1) / (worst - 1)) * 96;
  const path = pts.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(x.pick).toFixed(1)}`).join(" ");
  const cur = pts.at(-1);
  return (
    <div className="mt-3">
      <div className="cr-proj">
        <small>Where they have you</small>
        <b>{d.proj ? (d.proj[0] === 1 && d.proj[1] <= 3 ? "Top three" : `${d.proj[0]} to ${d.proj[1]}`) : "Undrafted"}</b>
        {pts.length > 1 && (
          <svg viewBox="0 0 320 122" role="img" aria-label={`Projected pick by week, now ${cur?.pick}`}>
            <path d={`${path} L${X(pts.length - 1)} 122 L${X(0)} 122 Z`} className="cr-proj-fill" />
            <path d={path} className="cr-proj-line" />
            {cur && <circle cx={X(pts.length - 1)} cy={Y(cur.pick)} r="5" />}
          </svg>
        )}
        <div className="flex justify-between text-[12px] text-muted-foreground" hidden={pts.length < 2}>
          <span>{pts[0]?.when}</span>
          <span>{pts.length > 1 ? cur?.when : ""}</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(
          [
            ["Helping", d.up],
            ["Hurting", d.down],
          ] as const
        ).map(([t, xs]) => (
          <section key={t} className="rx-panel p-4">
            <h3 className="rx-set-h">{t}</h3>
            {xs.map((x) => (
              <p key={x} className="mt-2 text-[14px] leading-snug">
                {x}
              </p>
            ))}
            {!xs.length && <p className="mt-2 text-[14px] text-muted-foreground">Nothing yet</p>}
          </section>
        ))}
      </div>
      {d.teams.length > 0 && (
        <>
          <h2 className="rx-h !mb-2">Teams asking about you</h2>
          <ul className="rx-panel rx-rows">
            {d.teams.slice(0, 6).map((t) => (
              <li key={t.ab} className="flex min-h-14 items-center gap-3 px-4 text-[15px]">
                <i className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: clean(t.c) }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{t.name}</b>
                  <span className="block text-[13px] text-muted-foreground">{t.why}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** The colleges: offers first with their mark and each school's color, then the ones still looking. Short rows, to run an eye down. */
function Colleges({ rows }: { rows: NonNullable<SeasonView["board"]> }) {
  const parts = [
    { head: "Offers", list: rows.filter((r) => r.offer) },
    { head: "No offer yet", list: rows.filter((r) => !r.offer) },
  ].filter((x) => x.list.length);
  return (
    <>
      {parts.map((part) => (
        <section key={part.head}>
          <h2 className="rx-h !mb-2">{part.list[0]!.offer ? `${part.list.length} offer${part.list.length === 1 ? "" : "s"}` : part.head}</h2>
          <ul className="rx-panel rx-rows">
            {part.list.map((r) => (
              <li key={r.name} className={`flex min-h-11 items-center gap-2.5 py-1 pl-2.5 pr-3 ${r.me ? "font-bold" : ""}`}>
                <i className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: `color-mix(in oklab, ${clean(r.c)} 70%, var(--foreground))` }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[15px] leading-tight">{r.name}</b>
                  {r.sub && <span className="block text-[12px] leading-tight text-muted-foreground">{r.sub}</span>}
                </span>
                <span className={`shrink-0 text-[13px] ${r.word === "All in on you" ? "font-bold" : "text-muted-foreground"}`}>{r.word}</span>
                {r.offer && (
                  <em className="shrink-0 rounded-md border-2 px-1.5 text-[11px] font-bold uppercase not-italic leading-5" style={{ borderColor: `color-mix(in oklab, ${clean(r.c)} 60%, var(--foreground))` }}>
                    Offer
                  </em>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
