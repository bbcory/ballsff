/** Rebuild NBA — the Cup and All-Star weekend (League tab), deadline day (Home) and the talk card (player page). */
import { useState } from "react";
import { Empty, Flag } from "../ui";
import { NbBadge, NbClock, NbRow, NbSection } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import { DAY, dateText } from "@/lib/rebuild/nba/cba";
import { ASG_NAMED, CUP, cupTable } from "@/lib/rebuild/nba/extras";
import { answerTalk, talkChoices } from "@/lib/rebuild/nba/people";
import { byId, type NbaSave } from "@/lib/rebuild/nba/save";
import { deadlineHour, DL_HOURS } from "@/lib/rebuild/nba/trade";
import type { NGame, NPlayer } from "@/lib/rebuild/nba/types";

export function CupView({ save, openGame, openPlayer }: { save: NbaSave; openGame: (id: number) => void; openPlayer: (id: string) => void }) {
  const cup = save.cup;
  if (!cup) return <Empty title="No Cup in this save yet" hint={save.lg.cupOn ? "This season's Cup was already played when you took over. The next one starts in November." : "The league voted the Cup out."} />;
  const ko = save.games.filter((g) => g.k === "cupko" || g.k === "cupf");
  const rounds: [string, NGame[]][] = [
    ["Quarterfinals", ko.filter((g) => g.k === "cupko" && g.rd === 1)],
    ["Semifinals", ko.filter((g) => g.k === "cupko" && g.rd === 2)],
    ["Final", ko.filter((g) => g.k === "cupf")],
  ];
  const champ = cup.champ !== undefined ? save.teams[cup.champ] : undefined;
  const mvp = byId(save, cup.mvp);
  return (
    <div>
      {champ && (
        <div className="mb-5 flex items-center gap-4 rounded-md border-2 border-primary p-4">
          <NbBadge team={champ} size={56} />
          <div className="min-w-0">
            <div className="font-display text-2xl leading-none">{champ.n} win the Cup</div>
            {mvp && (
              <button type="button" onClick={() => openPlayer(mvp.id)} className="mt-1 text-[12px] text-muted-foreground">
                MVP: <b className="text-foreground">{mvp.n}</b>
              </button>
            )}
          </div>
        </div>
      )}
      {ko.length > 0 && (
        <NbSection title="Knockout week">
          {rounds
            .filter(([, l]) => l.length)
            .map(([label, list]) => (
              <div key={label} className="mb-3">
                <div className="text-[11px] font-semibold text-muted-foreground">
                  {label} · {dateText(save.season, list[0]!.d)}
                </div>
                <ul className="nb-list">
                  {list.map((g) => {
                    const done = g.hs !== undefined;
                    const hw = done && g.hs! > g.as!;
                    const mine = g.h === save.team || g.a === save.team;
                    const row = (t: number, s: number | undefined, w: boolean) => (
                      <span className={`flex items-center gap-2 ${done && !w ? "text-muted-foreground" : "font-semibold"}`}>
                        <NbBadge team={save.teams[t]} size={20} />
                        <span className="flex-1 text-sm">{save.teams[t]!.n}</span>
                        {done && <span className="nb-num text-lg">{s}</span>}
                      </span>
                    );
                    return (
                      <li key={g.id}>
                        <button type="button" disabled={!done || !(mine || g.k === "cupf")} onClick={() => openGame(g.id)} className={`w-full space-y-0.5 py-2 text-left ${mine ? "border-l-2 border-[var(--tm-ink)] pl-2" : ""}`}>
                          {row(g.a, g.as, !hw)}
                          {row(g.h, g.hs, hw)}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
        </NbSection>
      )}
      <NbSection title="Groups">
        <p className="mb-2 text-[12px] leading-snug text-muted-foreground">
          One game against everyone in your group, {dateText(save.season, CUP.from)} to {dateText(save.season, CUP.to)}. Group winners and the best second-place team in each conference go through. Every game but the final counts in the standings.
        </p>
        <div className="space-y-4">
          {cup.groups.map((g, i) => (
            <div key={i}>
              <div className="flex text-[11px] text-muted-foreground">
                <span className="flex-1 font-semibold text-foreground">
                  {i < 3 ? "East" : "West"} {["A", "B", "C"][i % 3]}
                </span>
                <span className="w-12 text-right">W-L</span>
                <span className="w-12 text-right">Points</span>
              </div>
              <ul className="nb-list">
                {cupTable(save, g).map((r) => (
                  <li key={r.t} className={`flex items-center gap-2 py-1.5 text-sm ${r.t === save.team ? "font-semibold text-[var(--tm-ink)]" : ""}`}>
                    <NbBadge team={save.teams[r.t]} size={22} />
                    <span className="flex-1 truncate">{save.teams[r.t]!.n}</span>
                    <span className="nb-num w-12 text-right">
                      {r.w}-{r.l}
                    </span>
                    <span className="w-12 text-right text-[12px] text-muted-foreground">{r.pd > 0 ? `+${r.pd}` : r.pd}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </NbSection>
    </div>
  );
}

export function AllStarView({ save, openPlayer }: { save: NbaSave; openPlayer: (id: string) => void }) {
  const asg = save.asg;
  if (!asg) return <Empty title="Teams aren't out yet" hint={save.phase === "reg" && save.day < ASG_NAMED ? `The All-Stars are named ${dateText(save.season, ASG_NAMED)}. The game is ${dateText(save.season, DAY.asgFrom + 2)}.` : "All-Star weekend comes around in February."} />;
  const win: [string, { id: string; x: string } | undefined][] = [
    ["Game MVP", asg.mvp],
    ["Three-Point Contest", asg.three],
    ["Dunk Contest", asg.dunk],
  ];
  return (
    <div>
      {asg.score && (
        <>
          <div className="flex items-center justify-center gap-6 py-2 text-center">
            {(["East", "West"] as const).map((n, i) => (
              <div key={n}>
                <div className="text-sm font-semibold">{n}</div>
                <div className={`nb-num text-6xl ${asg.score![i]! > asg.score![1 - i]! ? "" : "text-muted-foreground"}`}>{asg.score![i]}</div>
              </div>
            ))}
          </div>
          <NbSection title="The weekend">
            <ul className="nb-list">
              {win.map(([label, w]) => {
                const p = byId(save, w?.id);
                if (!p || !w) return null;
                return (
                  <li key={label}>
                    <NbRow p={p} team={save.teams[p.t]} size={34} sub={label} note={w.x} onClick={() => openPlayer(p.id)} />
                  </li>
                );
              })}
            </ul>
          </NbSection>
        </>
      )}
      {asg.teams.map((ids, i) => (
        <NbSection key={i} title={i === 0 ? "East" : "West"}>
          <ul className="nb-list">
            {ids.map((id, k) => {
              const p = byId(save, id);
              if (!p) return null;
              return (
                <li key={id}>
                  <NbRow p={p} team={save.teams[p.t]} size={30} tone={p.t === save.team ? "team" : undefined} tag={k < 5 ? <Flag tone="gold">Starter</Flag> : undefined} sub={`${save.teams[p.t]?.n ?? "Free agent"} · ${(p.s.pts / Math.max(1, p.s.gp)).toFixed(1)} points a game`} onClick={() => openPlayer(id)} />
                </li>
              );
            })}
          </ul>
        </NbSection>
      ))}
    </div>
  );
}

/** Deadline day on Home: the phones, hour by hour, until the three o'clock bell. */
export function DeadlineDesk({ save, update, goTrade }: { save: NbaSave; update: NbaUpdate; goTrade: () => void }) {
  if (save.league || save.phase !== "reg" || save.day !== DAY.deadline) return null;
  const dl = save.dl?.s === save.season ? save.dl : { h: 0, log: [] as string[] };
  const over = dl.h >= DL_HOURS.length;
  return (
    <NbSection title="Deadline day">
      <div className="flex items-center gap-3">
        <NbClock v={over ? "0" : DL_HOURS.length - dl.h} calm={dl.h < 3} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{over ? "The deadline has passed" : dl.h === 0 ? "It's 10 AM. Phones are open until 3." : `It's ${DL_HOURS[dl.h]}. ${DL_HOURS.length - dl.h === 1 ? "Last calls." : `${DL_HOURS.length - dl.h - 1} hour${DL_HOURS.length - dl.h - 1 === 1 ? "" : "s"} left.`}`}</div>
          <div className="text-[11px] text-muted-foreground">{save.offers.length ? `${save.offers.length} offer${save.offers.length === 1 ? "" : "s"} on your desk. They're gone at the bell.` : "Nobody has called you yet."}</div>
        </div>
      </div>
      {!over && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => update((s) => deadlineHour(s))} className="h-11 rounded-md bg-foreground text-sm font-semibold text-background">
            {dl.h === DL_HOURS.length - 1 ? "Let the bell ring" : "Work the phones an hour"}
          </button>
          <button type="button" onClick={goTrade} className="h-11 rounded-md border border-border text-sm font-semibold">
            Trade desk{save.offers.length ? ` (${save.offers.length})` : ""}
          </button>
        </div>
      )}
      {dl.log.length > 0 && (
        <ul className="nb-list mt-2">
          {dl.log.map((l, i) => (
            <li key={i} className="py-2 text-[13px] leading-snug">
              {l}
            </li>
          ))}
        </ul>
      )}
      {dl.h > 0 && dl.log.length === 0 && <p className="mt-2 text-[12px] text-muted-foreground">No deals yet. Teams are waiting each other out.</p>}
    </NbSection>
  );
}

/** A player in your office: what he says, and your choices. */
export function TalkCard({ save, p, update }: { save: NbaSave; p: NPlayer; update: NbaUpdate }) {
  const [said, setSaid] = useState<string | null>(null);
  const t = p.t === save.team ? talkChoices(save, p) : null;
  if (said) return <p className="mt-3 border-l-2 border-[var(--tm-ink)] py-1 pl-3 text-sm leading-snug">{said}</p>;
  if (!t) {
    if (p.prom && p.t === save.team)
      return (
        <p className="mt-3 border-l-2 border-warning py-1 pl-3 text-[13px] leading-snug">
          You promised him {p.prom.k === "min" ? `about ${Math.round(p.prom.v)} minutes a night` : "help"} by {dateText(save.season, Math.min(p.prom.by, DAY.close))}.
          {p.prom.k === "min" && p.s.gp > p.prom.g ? ` He's getting ${((p.s.min - p.prom.m) / (p.s.gp - p.prom.g)).toFixed(0)} since.` : ""}
        </p>
      );
    return null;
  }
  return (
    <div className="mt-3 rounded-md border-2 border-[var(--tm-ink)] p-3">
      <p className="text-[15px] leading-snug">{t.say}</p>
      <ul className="mt-3 space-y-2">
        {t.list.map((c) => (
          <li key={c.k}>
            <button
              type="button"
              onClick={() => {
                let r = "";
                update((s) => {
                  r = answerTalk(s, p.id, c.k);
                }, ["talk", p.id, c.k]);
                setSaid(r);
              }}
              className="w-full rounded-md border border-border px-3 py-2 text-left active:bg-surface-2"
            >
              <span className="block text-sm font-semibold">{c.label}</span>
              <span className="block text-[11px] leading-snug text-muted-foreground">{c.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
