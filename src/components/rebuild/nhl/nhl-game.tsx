/**
 * Rebuild NHL — a game on screen: the box score, watching one back, and running the bench a period at
 * a time. Every plan is saved before its period is played, so a game can't be replayed for a better result.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useEffect, useMemo, useState } from "react";
import type { BenchPlan, Box, GEvent } from "@/lib/rebuild/nhl/engine";
import { finishLive, gameInterest, liveGame, liveSim, playNext } from "@/lib/rebuild/nhl/assistant";
import { playerOf, ROUND_NAME, type HSave } from "@/lib/rebuild/nhl/season";
import { shortDay } from "@/lib/rebuild/nhl/store";
import { clock, pts, type HGame, type HPlayer } from "@/lib/rebuild/nhl/types";
import { eventText, findGame, gameClock, lastName, seasonText, shortName, sv } from "@/lib/rebuild/nhl/view";
import type { Update } from "./use-nhl-save";
import { Chips, Cta, Empty, Face, finalText, Ghost, Mark, PeriodScore, Pick, Plate, Rink, Rule, Section, Sheet, spotOf } from "./nhl-ui";
import "./poster-nhl-games.css";

const nameIn = (save: HSave) => (id: string) => playerOf(save, id)?.n ?? "A former player";
const sum = (a: number[]) => a.reduce((x, y) => x + (y ?? 0), 0);
const titleOf = (save: HSave, g: HGame | undefined) => (g ? `${save.teams[g.a]?.ab} at ${save.teams[g.h]?.ab}` : "");

// ---------------------------------------------------------------- box score

export function BoxSheet({ save, id, onClose, openPlayer, watch }: { save: HSave; id: string | undefined; onClose: () => void; openPlayer: (id: string) => void; watch: (id: string) => void }) {
  const g = findGame(save, id);
  const box = id ? save.boxes[id] : undefined;
  return (
    <Sheet open={!!id} onClose={onClose} title={titleOf(save, g) || "Box score"} team={save.teams[save.team]}>
      {g && box ? (
        <BoxScore save={save} g={g} box={box} openPlayer={openPlayer} watch={watch} />
      ) : g?.hs != null ? (
        <>
          <Final save={save} g={g} />
          <Empty title="No box score for this one" hint="Full box scores are kept for your last 14 games." />
        </>
      ) : (
        <Empty title="This game hasn't been played" />
      )}
    </Sheet>
  );
}
function Final({ save, g }: { save: HSave; g: HGame }) {
  return (
    <div className="nh-box mb-3 p-3">
      {[g.a, g.h].map((t) => (
        <div key={t} className="flex items-center gap-3 py-1">
          <Mark team={save.teams[t]} size={30} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{save.teams[t]?.n}</span>
          <span className="nh-num text-3xl">{t === g.h ? g.hs : g.as}</span>
        </div>
      ))}
      <p className="mt-1.5 border-t border-border pt-2 text-xs text-muted-foreground">{shortDay(save, g.d)}. {finalText(save, g)}.</p>
    </div>
  );
}

function BoxScore({ save, g, box, openPlayer, watch }: { save: HSave; g: HGame; box: Box; openPlayer: (id: string) => void; watch: (id: string) => void }) {
  const [side, setSide] = useState<"0" | "1">(g.h === save.team ? "0" : "1");
  const s = Number(side) as 0 | 1;
  const goals = box.ev.map((e, i) => ({ e, i })).filter((x) => x.e.k === "g");
  const pens = box.ev.map((e, i) => ({ e, i })).filter((x) => x.e.k === "p" || x.e.k === "f");
  const rows = Object.entries(box.sk[s]).map(([id, l]) => ({ id, l, p: playerOf(save, id) })).filter((x) => (x.l.toi ?? 0) > 0);
  const f = rows.filter((x) => x.p?.p !== "D").sort((a, b) => pts(b.l) - pts(a.l) || (b.l.toi ?? 0) - (a.l.toi ?? 0));
  const d = rows.filter((x) => x.p?.p === "D").sort((a, b) => pts(b.l) - pts(a.l) || (b.l.toi ?? 0) - (a.l.toi ?? 0));
  const cell = "w-7 shrink-0 text-right tabular-nums";
  const compare: [string, number, number, string?][] = [
    ["Shots", sum(box.sog[1]), sum(box.sog[0])],
    ["Power play", box.tm[1].ppg, box.tm[0].ppg, "pp"],
    ["Hits", box.tm[1].hit, box.tm[0].hit],
    ["Blocks", box.tm[1].blk, box.tm[0].blk],
    ["Faceoffs won", box.tm[1].fow, box.tm[0].fow],
    ["Penalty minutes", box.tm[1].pim, box.tm[0].pim],
  ];
  const table = (list: typeof rows) => (
    <div className="nh-list">
      {list.map(({ id, l, p }) => (
        <button key={id} type="button" onClick={() => openPlayer(id)} className="flex w-full items-center gap-1 py-1.5 text-left text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{p ? shortName(p.n) : "–"}</span>
          {[l.g, l.a, l.sog].map((v, i) => <span key={i} className={`${cell} ${i < 2 && v ? "font-bold" : ""}`}>{v ?? 0}</span>)}
          <span className={cell}>{(l.pm ?? 0) > 0 ? `+${l.pm}` : (l.pm ?? 0)}</span>
          <span className={cell}>{l.hit ?? 0}</span>
          <span className="w-11 shrink-0 text-right tabular-nums text-muted-foreground">{clock(l.toi ?? 0)}</span>
        </button>
      ))}
    </div>
  );
  return (
    <>
      <PeriodScore save={save} a={g.a} h={g.h} per={box.per} score={box.score} shots={[sum(box.sog[0]), sum(box.sog[1])]} ot={box.ot} po={!!g.po} />
      <Ghost className="mt-3 w-full" onClick={() => watch(g.id)}>Watch it back</Ghost>
      <Section title="Three stars">
        <div className="grid grid-cols-3 gap-2">
          {box.stars.map((id, i) => {
            const p = playerOf(save, id);
            const l = box.sk[0][id] ?? box.sk[1][id] ?? box.gl[0][id] ?? box.gl[1][id];
            const t = box.sk[0][id] || box.gl[0][id] ? g.h : g.a;
            return (
              <button key={id} type="button" onClick={() => openPlayer(id)} className="nh-box flex min-w-0 flex-col items-center gap-1.5 px-1 py-2.5 text-center">
                <span className="nh-num text-lg text-primary">{i + 1}</span>
                {p && <Face p={p} team={save.teams[t]} size={44} />}
                <span className="w-full truncate text-xs font-semibold">{p ? lastName(p.n) : "–"}</span>
                <span className="text-[11px] text-muted-foreground">{l?.sa != null ? `${(l.sa ?? 0) - (l.ga ?? 0)} saves` : `${l?.g ?? 0} G, ${l?.a ?? 0} A`}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Goals">
        <Rink label="Where the goals came from">
          {goals.filter((x) => x.e.x != null && x.e.str !== "so").map(({ e, i }) => {
            const [x, y] = spotOf(e);
            const t = save.teams[e.s === 0 ? g.h : g.a];
            return <circle key={i} cx={x} cy={y} r="3" fill={t?.c} stroke={t?.c2} strokeWidth="1.1" />;
          })}
        </Rink>
        <div className="nh-list mt-2">
          {goals.map(({ e, i }) => (
            <div key={i} className="flex items-start gap-2.5 py-2 text-sm">
              <Mark team={save.teams[e.s === 0 ? g.h : g.a]} size={20} />
              <span className="min-w-0 flex-1 leading-snug">{eventText(save, g, e, i)}<span className="block text-[11px] text-muted-foreground">{gameClock(e.t, !!g.po)}</span></span>
              <span className="nh-num shrink-0 text-lg">{e.sc?.[1]}-{e.sc?.[0]}</span>
            </div>
          ))}
        </div>
      </Section>
      <Section title="The numbers">
        <div className="mb-1 flex justify-between"><Mark team={save.teams[g.a]} size={20} /><Mark team={save.teams[g.h]} size={20} /></div>
        {compare.map(([label, a, h, k]) => {
          const top = Math.max(1, a + h);
          return (
            <div key={label} className="py-1.5">
              <div className="flex items-baseline justify-between text-xs"><span className="nh-num text-lg">{k ? `${a}/${box.tm[1].ppn}` : a}</span><span className="text-muted-foreground">{label}</span><span className="nh-num text-lg">{k ? `${h}/${box.tm[0].ppn}` : h}</span></div>
              <div className="mt-1 flex h-1.5 gap-px bg-surface-2"><i style={{ width: `${(a / top) * 100}%`, background: save.teams[g.a]?.c }} /><i className="ml-auto" style={{ width: `${(h / top) * 100}%`, background: save.teams[g.h]?.c }} /></div>
            </div>
          );
        })}
      </Section>
      <div className="mt-5"><Chips value={side} onChange={setSide} options={[{ v: "1", label: save.teams[g.a]?.nick ?? "" }, { v: "0", label: save.teams[g.h]?.nick ?? "" }]} /></div>
      {[["Forwards", f], ["Defense", d]].map(([label, list]) => (
        <Section key={label as string} title={label as string}>
          <div className="flex gap-1 pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" />{["G", "A", "S", "+/-", "HIT"].map((h) => <span key={h} className={cell}>{h}</span>)}<span className="w-11 shrink-0 text-right">Ice</span></div>
          {table(list as typeof rows)}
        </Section>
      ))}
      <Section title="In goal">
        <div className="nh-list">
          {Object.entries(box.gl[s]).filter(([, l]) => (l.toi ?? 0) > 0).map(([id, l]) => (
            <button key={id} type="button" onClick={() => openPlayer(id)} className="flex w-full items-center gap-2 py-2 text-left text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{nameIn(save)(id)}</span>
              <span className="tabular-nums">{(l.sa ?? 0) - (l.ga ?? 0)} of {l.sa ?? 0}</span>
              <span className="nh-num w-12 text-right text-base">{sv(l)}</span>
            </button>
          ))}
        </div>
      </Section>
      {pens.length > 0 && (
        <Section title="Penalties">
          <div className="nh-list">
            {pens.map(({ e, i }) => (
              <div key={i} className="flex items-start gap-2.5 py-1.5 text-sm">
                <Mark team={save.teams[e.s === 0 ? g.h : g.a]} size={20} />
                <span className="min-w-0 flex-1 leading-snug">{eventText(save, g, e, i)}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{gameClock(e.t, !!g.po)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- the live board

/** The list of moments a replay shows: goals, big saves, penalties, period ends. */
const feedOf = (ev: GEvent[]) => ev.map((e, i) => ({ e, i }));
function LiveBoard({ save, g, t, score, event, over }: { save: HSave; g: HGame; t: number; score: [number, number]; event?: { e: GEvent; i: number } | undefined; over?: boolean }) {
  const e = event?.e;
  const mark = e && e.x != null && e.str !== "so" ? spotOf(e.k === "s" ? { ...e, s: e.s === 0 ? 1 : 0 } : e) : null;
  return (
    <div className="nh-box p-2.5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center gap-2"><Mark team={save.teams[g.a]} size={34} /><span key={`a${score[1]}`} className="nh-num nh-pop text-4xl">{score[1]}</span></div>
        <div className="text-center"><div className="nh-num text-xl">{over ? "Final" : gameClock(Math.max(0, t), !!g.po)}</div>{g.po && <div className="mt-1 text-[10px] text-muted-foreground">{ROUND_NAME[g.po - 1]}, game {g.gn}</div>}</div>
        <div className="flex items-center justify-end gap-2"><span key={`h${score[0]}`} className="nh-num nh-pop text-4xl">{score[0]}</span><Mark team={save.teams[g.h]} size={34} /></div>
      </div>
      <div className="mt-2">
        <Rink label="The ice">
          {mark && e && (
            <g key={event?.i} className="nh-pop">
              <circle cx={mark[0]} cy={mark[1]} r={e.k === "g" ? 5 : 3} fill={save.teams[(e.k === "s" ? e.s === 1 : e.s === 0) ? g.h : g.a]?.c} stroke={e.k === "g" ? "var(--destructive)" : "var(--foreground)"} strokeWidth="1.4" />
            </g>
          )}
        </Rink>
      </div>
    </div>
  );
}
function Feed({ save, g, rows }: { save: HSave; g: HGame; rows: { e: GEvent; i: number }[] }) {
  return (
    <div className="nh-list">
      {[...rows].reverse().slice(0, 16).map(({ e, i }, k) =>
        e.k === "e" ? (
          <div key={i} className="py-1.5 text-center text-[11px] font-semibold text-muted-foreground">End of {gameClock(Math.max(0, e.t - 1), !!g.po).split(" ")[0] === "1st" ? "the first" : e.t === 2400 ? "the second" : e.t === 3600 ? "the third" : "overtime"}</div>
        ) : (
          <div key={i} className={`flex items-start gap-2.5 py-2 text-sm ${k === 0 ? "nh-pop" : ""} ${e.k === "g" ? "" : "text-muted-foreground"}`}>
            <Mark team={save.teams[e.s === 0 ? g.h : g.a]} size={20} />
            <span className={`min-w-0 flex-1 leading-snug ${e.k === "g" ? "font-semibold" : ""}`}>{eventText(save, g, e, i)}<span className="block text-[11px] font-normal text-muted-foreground">{gameClock(e.t, !!g.po)}</span></span>
            {e.k === "g" && <span className="nh-num shrink-0 text-lg">{e.sc?.[1]}-{e.sc?.[0]}</span>}
          </div>
        ),
      )}
    </div>
  );
}
const scoreAt = (rows: { e: GEvent }[]): [number, number] => [...rows].reverse().find((x) => x.e.sc)?.e.sc ?? [0, 0];

// ---------------------------------------------------------------- watch

export function WatchSheet({ save, id, onClose, openBox }: { save: HSave; id: string | undefined; onClose: () => void; openBox: (id: string) => void }) {
  const g = findGame(save, id);
  const box = id ? save.boxes[id] : undefined;
  return (
    <Sheet open={!!id} onClose={onClose} title={titleOf(save, g) || "Watch"} team={save.teams[save.team]}>
      {g && box ? <Watch key={id} save={save} g={g} box={box} onBox={() => openBox(g.id)} /> : <Empty title="This game can't be watched back" hint="Replays are kept for your last 14 games." />}
    </Sheet>
  );
}
function Watch({ save, g, box, onBox }: { save: HSave; g: HGame; box: Box; onBox: () => void }) {
  const all = useMemo(() => feedOf(box.ev), [box]);
  const [n, setN] = useState(0);
  const [speed, setSpeed] = useState<"0" | "1" | "3">("1");
  const done = n >= all.length;
  useEffect(() => {
    if (done || speed === "0") return;
    const last = all[n - 1]?.e;
    const wait = (last?.k === "g" ? 2200 : last?.k === "e" ? 1200 : 1000) / Number(speed);
    const t = window.setTimeout(() => setN((x) => x + 1), n === 0 ? 500 : wait);
    return () => window.clearTimeout(t);
  }, [n, speed, done, all]);
  const seen = all.slice(0, n);
  const cur = seen[seen.length - 1];
  const nextGoal = () => {
    let i = n;
    while (i < all.length && all[i]?.e.k !== "g") i++;
    setN(Math.min(all.length, i + 1));
  };
  return (
    <>
      <LiveBoard save={save} g={g} t={cur?.e.t ?? 0} score={scoreAt(seen)} event={cur} over={done} />
      <div className="nh-chips mt-3 grid grid-cols-4 gap-1.5">
        {([["0", "Pause"], ["1", "Play"], ["3", "Fast"]] as const).map(([v, l]) => <button key={v} type="button" onClick={() => setSpeed(v)} disabled={done} aria-pressed={speed === v} className={`h-11 border text-sm font-semibold disabled:opacity-40 ${speed === v ? "border-foreground bg-foreground text-background" : "border-border"}`}>{l}</button>)}
        <button type="button" onClick={nextGoal} disabled={done} className="h-11 border border-border text-sm font-semibold disabled:opacity-40">Next goal</button>
      </div>
      <div className="mt-3">{done ? <Cta onClick={onBox} sub={finalText(save, g)}>See the box score</Cta> : <Ghost className="w-full" onClick={() => setN(all.length)}>Skip to the final</Ghost>}</div>
      <Section title="As it happened"><Feed save={save} g={g} rows={seen} /></Section>
    </>
  );
}

// ---------------------------------------------------------------- behind the bench

export function BenchSheet({ save, open, onClose, update, onFinal, openPlayer }: { save: HSave; open: boolean; onClose: () => void; update: Update; onFinal: (id: string) => void; openPlayer: (id: string) => void }) {
  const g = liveGame(save);
  return (
    <Sheet open={open && !!g} onClose={onClose} title={g ? titleOf(save, g) : ""} team={save.teams[save.team]}>
      {g && <BenchGame save={save} g={g} update={update} onFinal={onFinal} openPlayer={openPlayer} />}
    </Sheet>
  );
}

const NEXT = ["first period", "second period", "third period", "overtime"];
function BenchGame({ save, g, update, onFinal, openPlayer }: { save: HSave; g: HGame; update: Update; onFinal: (id: string) => void; openPlayer: (id: string) => void }) {
  const plans = save.call[g.id] ?? [];
  const n = plans.length;
  const me: 0 | 1 = g.h === save.team ? 0 : 1;
  const them: 0 | 1 = me === 0 ? 1 : 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sim = useMemo(() => liveSim(save, g), [g.id, n]);
  const box = useMemo(() => sim.box(), [sim]);
  const all = useMemo(() => feedOf(box.ev), [box]);
  const [shown, setShown] = useState(() => all.length);
  const [plan, setPlan] = useState<BenchPlan>(() => plans[n - 1] ?? { ride: "normal", pace: "normal", pull: 120 });
  useEffect(() => {
    if (shown >= all.length) return;
    const e = all[shown - 1]?.e;
    const t = window.setTimeout(() => setShown((x) => Math.min(all.length, x + 1)), shown === 0 ? 400 : e?.k === "g" ? 1300 : 620);
    return () => window.clearTimeout(t);
  }, [shown, all]);
  const rolling = shown < all.length;
  const seen = all.slice(0, shown);
  const cur = seen[seen.length - 1];
  const score = scoreAt(seen);
  const up = score[me] - score[them];
  const go = (p: BenchPlan) => update((s) => void playNext(s, g, p));
  const end = () => {
    const id = g.id;
    update((s) => void finishLive(s));
    onFinal(id);
  };
  const next = NEXT[Math.min(3, sim.period)] as string;
  const starter = playerOf(save, Object.keys(box.gl[me]).slice(-1)[0] ?? "");
  const line = starter ? box.gl[me][starter.id] : undefined;
  const backup = playerOf(save, save.lines.g.find((x) => x !== starter?.id) ?? "");
  const swapped = Object.keys(box.gl[me]).length > 1;
  const best = Object.entries(box.sk[them]).map(([id, l]) => ({ p: playerOf(save, id), l })).filter((x) => x.p).sort((a, b) => pts(b.l) - pts(a.l) || (b.p?.ovr ?? 0) - (a.p?.ovr ?? 0))[0];
  const idea = n === 0 ? gameInterest(save, g).why || `The ${save.teams[g.h === save.team ? g.a : g.h]?.nick} are in tonight.` : up < 0 ? "You're chasing. Pushing gets more shots, and gives up more." : up > 0 ? "You're ahead. Sitting back slows it down at both ends." : "All square.";
  return (
    <>
      <LiveBoard save={save} g={g} t={rolling ? (cur?.e.t ?? 0) : Math.min(sim.period, 3) * 1200} score={score} event={cur} over={sim.done && !rolling} />
      <div className="mt-3">
        {rolling ? (
          <Ghost className="w-full" onClick={() => setShown(all.length)}>Skip ahead</Ghost>
        ) : sim.done ? (
          <Cta onClick={end} sub={`${save.teams[g.a]?.nick} ${box.score[1]}, ${save.teams[g.h]?.nick} ${box.score[0]}`}>Into the room</Cta>
        ) : (
          <div className="nh-box p-3">
            <p className="text-sm font-semibold leading-snug">{idea}</p>
            {n > 0 && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Shots {sum(box.sog[me])} to {sum(box.sog[them])}. {starter ? `${lastName(starter.n)} has stopped ${(line?.sa ?? 0) - (line?.ga ?? 0)} of ${line?.sa ?? 0}.` : ""} {best && pts(best.l) > 0 ? `${lastName(best.p?.n ?? "")} has ${pts(best.l)} point${pts(best.l) === 1 ? "" : "s"} for them.` : ""}
              </p>
            )}
            <Pick label="Ice time" value={plan.ride ?? "normal"} onChange={(v) => setPlan({ ...plan, ride: v })} options={[{ v: "roll", label: "Roll four lines" }, { v: "normal", label: "Usual" }, { v: "ride", label: "Ride the top two" }]} />
            <Pick label="How to play" value={plan.pace ?? "normal"} onChange={(v) => setPlan({ ...plan, pace: v })} options={[{ v: "sit", label: "Sit back" }, { v: "normal", label: "Usual" }, { v: "push", label: "Push" }]} />
            {sim.period === 2 && <Pick label="Pull the goalie, if you're behind" value={String(plan.pull ?? 120) as "0" | "120" | "180" | "240"} onChange={(v) => setPlan({ ...plan, pull: Number(v) })} options={[{ v: "0", label: "Never" }, { v: "120", label: "2:00 left" }, { v: "180", label: "3:00 left" }, { v: "240", label: "4:00 left" }]} />}
            {g.h === save.team && sim.period < 3 && <Pick label="You have the last change. Who faces their top line?" value={String(plan.match ?? -1) as "-1" | "0" | "1" | "2" | "3"} onChange={(v) => { const { match: _m, ...rest } = plan; void _m; setPlan(v === "-1" ? rest : { ...rest, match: Number(v) }); }} options={[{ v: "-1", label: "Anyone" }, { v: "0", label: "Line 1" }, { v: "1", label: "Line 2" }, { v: "2", label: "Line 3" }, { v: "3", label: "Line 4" }]} />}
            {n > 0 && backup && !swapped && <Pick label="In goal" value={plan.swap ? "b" : "s"} onChange={(v) => { const { swap: _s, ...rest } = plan; void _s; setPlan(v === "b" ? { ...rest, swap: true } : rest); }} options={[{ v: "s", label: `Stay with ${lastName(starter?.n ?? "him")}` }, { v: "b", label: `Put in ${lastName(backup.n)}` }]} />}
            <div className="mt-2"><Cta onClick={() => go(plan)}>{n === 0 ? "Drop the puck" : `Start ${next === "overtime" ? next : `the ${next}`}`}</Cta></div>
          </div>
        )}
      </div>
      {!rolling && !sim.done && <Ghost className="mt-2 w-full text-muted-foreground" onClick={end}>Let your coach finish the game</Ghost>}
      {n === 0 ? <Tonight save={save} g={g} openPlayer={openPlayer} /> : <Section title="As it happened"><Feed save={save} g={g} rows={seen} /></Section>}
      {n === 0 && <Rule>Each period is locked in when you start it. {arcadeOn() ? "Close it any time: the game waits for you." : "Leave early and your coach runs the rest."}</Rule>}
    </>
  );
}
function Tonight({ save, g, openPlayer }: { save: HSave; g: HGame; openPlayer: (id: string) => void }) {
  const them = g.h === save.team ? g.a : g.h;
  const top = (t: number) => save.players.filter((p) => p.t === t && p.st === "nhl" && !p.inj && p.p !== "G").sort((a, b) => b.ovr - a.ovr).slice(0, 3);
  const goalie = (t: number) => save.players.filter((p) => p.t === t && p.st === "nhl" && !p.inj && p.p === "G").sort((a, b) => b.ovr - a.ovr)[0];
  const row = (p: HPlayer) => (
    <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 py-1.5 text-left">
      <Face p={p} team={save.teams[p.t]} size={30} />
      <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{shortName(p.n)}</span><span className="block truncate text-[11px] text-muted-foreground">{seasonText(save, p)}</span></span>
      <Plate v={p.ovr} size="sm" />
    </button>
  );
  return (
    <Section title="Who to watch">
      <div className="grid grid-cols-2 gap-4">
        {[save.team, them].map((t) => {
          const gl = goalie(t);
          return <div key={t} className="min-w-0"><Mark team={save.teams[t]} size={24} /><div className="nh-list mt-1">{top(t).map(row)}{gl && row(gl)}</div></div>;
        })}
      </div>
    </Section>
  );
}
