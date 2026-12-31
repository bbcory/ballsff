/**
 * Rebuild MLB — a game on screen: the box score, watching one back play by play, and managing one from
 * the dugout. Every answer you give is saved before the pitch is thrown, so a game can't be replayed for
 * a better result.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Ask, Play } from "@/lib/rebuild/mlb/engine";
import { getPlayer } from "@/lib/rebuild/mlb/roster";
import { finishManaged, openManaged, type BoxScore, type GameRec, type MlbSave } from "@/lib/rebuild/mlb/season";
import { avgOf, bigPlay, eraOf, inningText, ipOf, lastName, playText, seasonText, shortName } from "@/lib/rebuild/mlb/view";
import { B, PI, type MPlayer } from "@/lib/rebuild/mlb/types";
import type { Update } from "./use-mlb-save";
import { Chips, Cta, Empty, Face, Ghost, LineScore, Mark, Plate, Section, Sheet } from "./mlb-ui";

export const nameIn = (save: MlbSave) => (id: string) => getPlayer(save, id)?.n ?? "a former player";
const allGames = (save: MlbSave) => (save.post ? [...save.games, ...save.post.series.flatMap((s) => s.games)] : save.games);
export const findGame = (save: MlbSave, id: string | number | undefined): GameRec | undefined => (id == null ? undefined : allGames(save).find((g) => String(g.id) === String(id)));

// ---------------------------------------------------------------- box score

export function BoxSheet({ save, id, onClose, openPlayer, watch }: { save: MlbSave; id: string | undefined; onClose: () => void; openPlayer: (id: string) => void; watch: (id: string) => void }) {
  const box = id ? save.box[id] : undefined;
  const g = box?.g ?? findGame(save, id);
  return (
    <Sheet open={!!id} onClose={onClose} title={g ? `${save.teams[g.a]?.ab} at ${save.teams[g.h]?.ab}` : "Box score"} team={save.teams[save.team]}>
      {box ? <Box save={save} box={box} openPlayer={openPlayer} watch={watch} /> : g?.hs != null ? <Empty title={`${save.teams[g.a]?.nick} ${g.as}, ${save.teams[g.h]?.nick} ${g.hs}`} hint="Full box scores are kept for your own games this season." /> : <Empty title="No box score for this game" />}
    </Sheet>
  );
}

function Box({ save, box, openPlayer, watch }: { save: MlbSave; box: BoxScore; openPlayer: (id: string) => void; watch: (id: string) => void }) {
  const { g } = box;
  const [side, setSide] = useState<"0" | "1">(g.h === save.team ? "1" : "0");
  const s = Number(side) as 0 | 1;
  const nm = nameIn(save);
  const bats = [...box.order[s], ...Object.keys(box.bat[s]).filter((x) => !box.order[s].includes(x))].filter((x) => (box.bat[s][x]?.[B.pa] ?? 0) > 0);
  const cell = "w-7 text-right tabular-nums";
  return (
    <>
      <LineScore save={save} a={g.a} h={g.h} line={box.line} hits={box.hits} errors={box.errors} score={[g.as ?? 0, g.hs ?? 0]} />
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Win: {nm(g.wp ?? "")}. Loss: {nm(g.lp ?? "")}.{g.sv ? ` Save: ${nm(g.sv)}.` : ""}
      </p>
      {box.plays && <Ghost className="mt-3 w-full" onClick={() => watch(String(g.id))}>Watch it back</Ghost>}
      <div className="mt-4"><Chips value={side} onChange={setSide} options={[{ v: "0", label: save.teams[g.a]?.nick ?? "" }, { v: "1", label: save.teams[g.h]?.nick ?? "" }]} /></div>
      <Section title="Batting">
        <div className="flex pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" />{["AB", "R", "H", "BI", "BB", "K"].map((h) => <span key={h} className={cell}>{h}</span>)}</div>
        <div className="mb-list">
          {bats.map((x) => {
            const b = box.bat[s][x] as number[];
            const ex = [b[B.d] ? `${b[B.d]! > 1 ? b[B.d] + " " : ""}2B` : "", b[B.t] ? "3B" : "", b[B.hr] ? `${b[B.hr]! > 1 ? b[B.hr] + " " : ""}HR` : "", b[B.sb] ? "SB" : ""].filter(Boolean).join(", ");
            return (
              <button key={x} type="button" onClick={() => openPlayer(x)} className="flex w-full items-center py-1.5 text-left text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{shortName(nm(x))}</span>{ex && <span className="block text-[11px] font-semibold text-primary">{ex}</span>}</span>
                {[B.ab, B.r, B.h, B.rbi, B.bb, B.k].map((i) => <span key={i} className={cell}>{b[i]}</span>)}
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Pitching">
        <div className="flex pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" />{["IP", "H", "ER", "BB", "K", "P"].map((h) => <span key={h} className={h === "IP" ? "w-9 text-right" : cell}>{h}</span>)}</div>
        <div className="mb-list">
          {box.arms[s].map((x) => {
            const l = (box.pit[s][x] ?? []) as number[];
            return (
              <button key={x} type="button" onClick={() => openPlayer(x)} className="flex w-full items-center py-1.5 text-left text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{shortName(nm(x))}</span>
                <span className="w-9 text-right tabular-nums">{ipOf(l[PI.outs] ?? 0)}</span>
                {[PI.h, PI.er, PI.bb, PI.k, 16].map((i) => <span key={i} className={cell}>{l[i] ?? 0}</span>)}
              </button>
            );
          })}
        </div>
      </Section>
      {box.plays && (
        <Section title="Scoring">
          <div className="mb-list">
            {box.plays.filter((p) => p[7] > 0).map((p, i) => (
              <div key={i} className="flex gap-3 py-2 text-sm">
                <span className="w-14 shrink-0 text-xs text-muted-foreground">{inningText(p[0], p[1])}</span>
                <span className="min-w-0 flex-1 leading-snug">{playText(save, nm, p, i)}</span>
                <span className="mb-num shrink-0 text-base">{p[8]}-{p[9]}</span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- the live board

interface Live { inning: number; half: 0 | 1; outs: number; bases: [boolean, boolean, boolean]; score: [number, number] }
const lineUpTo = (plays: Play[], n: number): [number[], number[]] => {
  const line: [number[], number[]] = [[], []];
  for (let i = 0; i < n; i++) {
    const p = plays[i] as Play;
    line[p[1]][p[0] - 1] = (line[p[1]][p[0] - 1] ?? 0) + p[7];
  }
  return line;
};
const HITS = new Set(["1B", "2B", "3B", "HR"]);
const hitsUpTo = (plays: Play[], n: number): [number, number] => {
  const h: [number, number] = [0, 0];
  for (let i = 0; i < n; i++) { const p = plays[i] as Play; if (HITS.has(p[4])) h[p[1]]++; }
  return h;
};

function Board({ save, g, live, line, hits }: { save: MlbSave; g: GameRec; live: Live; line: [number[], number[]]; hits: [number, number] }) {
  return (
    <div className="mb-box p-2.5">
      <LineScore save={save} a={g.a} h={g.h} line={line} hits={hits} score={live.score} live={live} />
      <div className="mt-2.5 flex items-center gap-4">
        <div className="mb-bases" role="img" aria-label={`Runners: ${["first", "second", "third"].filter((_, i) => live.bases[i]).join(", ") || "none"}`}>
          <i style={{ right: 4, bottom: 4 }} data-on={live.bases[0] ? "1" : undefined} />
          <i style={{ left: "calc(50% - .525rem)", top: 2 }} data-on={live.bases[1] ? "1" : undefined} />
          <i style={{ left: 4, bottom: 4 }} data-on={live.bases[2] ? "1" : undefined} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl leading-none">{inningText(live.inning, live.half)}</div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground" style={{ "--lamp": "var(--destructive)" } as React.CSSProperties}>
            {[0, 1].map((i) => <i key={i} className="mb-lamp" data-on={live.outs > i ? "1" : "0"} />)}
            {live.outs} out{live.outs === 1 ? "" : "s"}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5"><Mark team={save.teams[live.half === 0 ? g.a : g.h]} size={26} /><span className="text-xs text-muted-foreground">batting</span></div>
      </div>
    </div>
  );
}
function PlayFeed({ save, plays, n, max = 12 }: { save: MlbSave; plays: Play[]; n: number; max?: number }) {
  const nm = nameIn(save);
  const from = Math.max(0, n - max);
  const rows = plays.slice(from, n).map((p, i) => ({ p, i: from + i })).reverse();
  return (
    <div className="mb-list">
      {rows.map(({ p, i }, k) => (
        <div key={i} className={`flex gap-3 py-2 text-sm ${k === 0 ? "mb-pop" : "text-muted-foreground"}`}>
          <span className="w-9 shrink-0 pt-0.5 text-[11px] tabular-nums text-muted-foreground">{p[1] === 0 ? "▲" : "▼"} {p[0]}</span>
          <span className={`min-w-0 flex-1 leading-snug ${p[7] > 0 ? "font-semibold text-foreground" : ""}`}>{playText(save, nm, p, i)}</span>
          {p[7] > 0 && <span className="mb-num shrink-0 text-base text-foreground">{p[8]}-{p[9]}</span>}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- watch

export function WatchSheet({ save, id, onClose, openBox }: { save: MlbSave; id: string | undefined; onClose: () => void; openBox: (id: string) => void }) {
  const box = id ? save.box[id] : undefined;
  const plays = box?.plays;
  return (
    <Sheet open={!!id} onClose={onClose} title={box ? `${save.teams[box.g.a]?.ab} at ${save.teams[box.g.h]?.ab}` : "Watch"} team={save.teams[save.team]}>
      {box && plays ? <Watch key={id} save={save} box={box} plays={plays} onBox={() => openBox(String(box.g.id))} /> : <Empty title="This game can't be watched back" hint="Play-by-play is kept for your three newest games." />}
    </Sheet>
  );
}
function Watch({ save, box, plays, onBox }: { save: MlbSave; box: BoxScore; plays: Play[]; onBox: () => void }) {
  const [n, setN] = useState(0);
  const [speed, setSpeed] = useState<"1" | "3" | "0">("1");
  const done = n >= plays.length;
  useEffect(() => {
    if (done || speed === "0") return;
    const last = plays[n - 1];
    const wait = (last && bigPlay(last) ? 1500 : 850) / Number(speed);
    const t = window.setTimeout(() => setN((x) => x + 1), n === 0 ? 400 : wait);
    return () => window.clearTimeout(t);
  }, [n, speed, done, plays]);
  const cur = plays[Math.max(0, n - 1)] as Play;
  const live: Live = n === 0 ? { inning: 1, half: 0, outs: 0, bases: [false, false, false], score: [0, 0] } : { inning: cur[0], half: cur[1], outs: cur[5], bases: [!!(cur[6] & 1), !!(cur[6] & 2), !!(cur[6] & 4)], score: [cur[8], cur[9]] };
  const nextBig = () => { let i = n; while (i < plays.length && !bigPlay(plays[i] as Play)) i++; setN(Math.min(plays.length, i + 1)); };
  return (
    <>
      <Board save={save} g={box.g} live={live} line={lineUpTo(plays, n)} hits={hitsUpTo(plays, n)} />
      <div className="mb-chips mt-3 grid grid-cols-4 gap-1.5">
        {([["0", "Pause"], ["1", "Play"], ["3", "Fast"]] as const).map(([v, l]) => (
          <button key={v} type="button" onClick={() => setSpeed(v)} disabled={done} aria-pressed={speed === v} className={`h-11 border text-sm font-semibold disabled:opacity-40 ${speed === v ? "border-foreground bg-foreground text-background" : "border-border"}`}>{l}</button>
        ))}
        <button type="button" onClick={nextBig} disabled={done} className="h-11 border border-border text-sm font-semibold disabled:opacity-40">Big play</button>
      </div>
      <div className="mt-3">{done ? <Cta onClick={onBox} sub={`Final: ${save.teams[box.g.a]?.nick} ${box.g.as}, ${save.teams[box.g.h]?.nick} ${box.g.hs}`}>See the box score</Cta> : <Ghost className="w-full" onClick={() => setN(plays.length)}>Skip to the final</Ghost>}</div>
      <Section title="Play by play"><PlayFeed save={save} plays={plays} n={n} max={14} /></Section>
    </>
  );
}

// ---------------------------------------------------------------- manage

/** Manage today's game. `save.call` holds the answers; leaving early lets your bench finish it. */
export function ManageSheet({ save, open, onClose, update, onFinal }: { save: MlbSave; open: boolean; onClose: () => void; update: Update; onFinal: (gid: string) => void }) {
  const g = findGame(save, save.call?.gid);
  return (
    <Sheet open={open && !!g} onClose={onClose} title={g ? `${save.teams[g.a]?.ab} at ${save.teams[g.h]?.ab}` : ""} team={save.teams[save.team]}>
      {g && save.call && g.hs == null && <Manage save={save} g={g} update={update} onFinal={onFinal} />}
    </Sheet>
  );
}

function Manage({ save, g, update, onFinal }: { save: MlbSave; g: GameRec; update: Update; onFinal: (gid: string) => void }) {
  const answers = save.call?.answers ?? [];
  const n = answers.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { game, ask } = useMemo(() => openManaged(save, g, answers, save.call?.from), [g.id, n]);
  const plays = useMemo(() => game.result().plays ?? [], [game]);
  const seen = useRef(0);
  const [shown, setShown] = useState(() => plays.length);
  const [list, setList] = useState<"pen" | "bench" | null>(null);
  // New plays roll in one at a time after each call.
  useEffect(() => {
    if (shown >= plays.length) { seen.current = plays.length; return; }
    const left = plays.length - shown;
    const t = window.setTimeout(() => setShown((x) => Math.min(plays.length, x + 1)), left > 12 ? 60 : bigPlay(plays[shown] as Play) ? 700 : 260);
    return () => window.clearTimeout(t);
  }, [shown, plays]);
  const rolling = shown < plays.length;
  const answer = (a: string) => { setList(null); update((s) => void s.call?.answers.push(a)); };
  const end = () => { const id = String(g.id); update((s) => void finishManaged(s)); onFinal(id); };
  const cur = plays[shown - 1];
  const live: Live = !rolling && ask ? { inning: ask.inning, half: ask.half, outs: ask.outs, bases: [!!ask.bases[0], !!ask.bases[1], !!ask.bases[2]], score: ask.score } : cur ? { inning: cur[0], half: cur[1], outs: cur[5], bases: [!!(cur[6] & 1), !!(cur[6] & 2), !!(cur[6] & 4)], score: [cur[8], cur[9]] } : { inning: 1, half: 0, outs: 0, bases: [false, false, false], score: [0, 0] };
  return (
    <>
      <Board save={save} g={g} live={live} line={lineUpTo(plays, shown)} hits={hitsUpTo(plays, shown)} />
      <div className="mt-3">
        {rolling ? (
          <Ghost className="w-full" onClick={() => setShown(plays.length)}>Skip ahead</Ghost>
        ) : ask ? (
          <Moment save={save} ask={ask} list={list} setList={setList} answer={answer} line={game.result().pit[ask.half === 0 ? 1 : 0][ask.pitcher]} />
        ) : (
          <Cta onClick={end} sub={`Final: ${save.teams[g.a]?.nick} ${game.score[0]}, ${save.teams[g.h]?.nick} ${game.score[1]}`}>Head to the clubhouse</Cta>
        )}
      </div>
      {!rolling && ask && <Ghost className="mt-2 w-full text-muted-foreground" onClick={end}>Let your bench coach finish the game</Ghost>}
      <Section title="Play by play"><PlayFeed save={save} plays={plays} n={shown} /></Section>
    </>
  );
}

function PersonLine({ save, p, label, text }: { save: MlbSave; p: MPlayer | undefined; label: string; text: string }) {
  if (!p) return null;
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <Face p={p} team={save.teams[p.t]} size={40} />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold text-muted-foreground">{label}</div>
        <div className="truncate text-sm font-semibold">{p.n}</div>
        <div className="text-xs text-muted-foreground">{text}</div>
      </div>
      <Plate v={p.ovr} />
    </div>
  );
}

function Moment({ save, ask, list, setList, answer, line }: { save: MlbSave; ask: Ask; list: "pen" | "bench" | null; setList: (v: "pen" | "bench" | null) => void; answer: (a: string) => void; line: number[] | undefined }) {
  const bat = getPlayer(save, ask.batter);
  const pit = getPlayer(save, ask.pitcher);
  const nm = nameIn(save);
  const s = ask.suggest;
  const idea = s.startsWith("pc:") ? `Your pitching coach would bring in ${nm(s.slice(3))}.` : s.startsWith("ph:") ? `Your bench coach would send up ${nm(s.slice(3))} to hit.` : ask.side === "field" ? "New inning, close game. Stay with him or go to the bullpen?" : "Runner on first, close game. Run, bunt, or let him hit?";
  const hand = (p: MPlayer | undefined, pitching: boolean) => (!p ? "" : pitching ? (p.th === "L" ? "Left-hander" : "Right-hander") : p.b === "S" ? "Switch hitter" : p.b === "L" ? "Bats left" : "Bats right");
  if (list) {
    const ids = list === "pen" ? ask.pen : ask.bench;
    return (
      <div className="mb-box p-3">
        <div className="flex items-center justify-between"><span className="font-display text-lg">{list === "pen" ? "Bullpen" : "Bench"}</span><button type="button" onClick={() => setList(null)} className="min-h-9 px-2 text-xs font-semibold text-muted-foreground">Back</button></div>
        {ids.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nobody left who can play.</p>}
        <div className="mb-list">
          {ids.map((id) => {
            const p = getPlayer(save, id);
            if (!p) return null;
            return (
              <button key={id} type="button" onClick={() => answer(`${list === "pen" ? "pc" : "ph"}:${id}`)} className="flex w-full items-center gap-2.5 py-2 text-left">
                <span className="mb-pos">{p.p}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.n}</span><span className="block text-xs text-muted-foreground">{hand(p, list === "pen")}{seasonText(save, p) ? ` · ${seasonText(save, p)}` : ""}</span></span>
                <Plate v={p.ovr} />
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <div className="mb-box p-3">
      <p className="text-sm font-semibold leading-snug">{idea}</p>
      <div className="mb-list mt-1.5">
        <PersonLine save={save} p={bat} label="At the plate" text={`${hand(bat, false)}${bat && save.bat[bat.id] ? ` · ${avgOf(save.bat[bat.id]!)}, ${save.bat[bat.id]![B.hr]} HR` : ""}`} />
        <PersonLine save={save} p={pit} label="On the mound" text={`${ask.pitches} pitches${line ? ` · ${ipOf(line[PI.outs] ?? 0)} IP, ${line[PI.er] ?? 0} ER, ${line[PI.k] ?? 0} K today` : ""}${pit && save.pit[pit.id] ? ` · ${eraOf(save.pit[pit.id]!)} ERA` : ""}`} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => answer("go")} className="min-h-11 bg-foreground px-2 text-sm font-semibold text-background">{ask.side === "field" ? "Stay with him" : "Let him hit"}</button>
        {s && <button type="button" onClick={() => answer(s)} className="min-h-11 border border-foreground px-2 text-sm font-semibold leading-tight">{s.startsWith("pc:") ? `Bring in ${lastName(nm(s.slice(3)))}` : `Send up ${lastName(nm(s.slice(3)))}`}</button>}
        {ask.side === "field" ? (
          <>
            <Ghost onClick={() => setList("pen")}>Bullpen ({ask.pen.length})</Ghost>
            <Ghost onClick={() => answer("ibb")}>Walk him on purpose</Ghost>
          </>
        ) : (
          <>
            {ask.canSteal && <Ghost onClick={() => answer("steal")}>Steal second</Ghost>}
            {ask.canBunt && <Ghost onClick={() => answer("bunt")}>Bunt</Ghost>}
            <Ghost onClick={() => setList("bench")}>Pinch-hit ({ask.bench.length})</Ghost>
          </>
        )}
      </div>
    </div>
  );
}
