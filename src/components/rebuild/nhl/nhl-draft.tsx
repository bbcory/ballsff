/** Rebuild NHL — Draft: next summer's class, your picks, and draft night. */
import { useState } from "react";
import { toast } from "sonner";
import { celebrate } from "../ui";
import { board, draftOf, makePick, onClock, simDraft } from "@/lib/rebuild/nhl/draft";
import { RULE_TEXT } from "@/lib/rebuild/nhl/rules";
import { playerOf, type HSave } from "@/lib/rebuild/nhl/season";
import { potentialRead } from "@/lib/rebuild/nhl/traits";
import { isF, type HPlayer } from "@/lib/rebuild/nhl/types";
import { ordinal } from "@/lib/rebuild/nhl/view";
import type { Update } from "./use-nhl-save";
import { Chips, Empty, Flag, Ghost, Mark, Plate, PlayerRow, RowBtn, Rule, Section, Tabs } from "./nhl-ui";

export const DRAFT_VIEWS = ["board", "picks", "results"] as const;
export type DraftView = (typeof DRAFT_VIEWS)[number];
interface P { save: HSave; update: Update; openPlayer: (id: string) => void }

export function DraftTab({ save, view, setView, update, openPlayer }: P & { view: DraftView; setView: (v: DraftView) => void }) {
  const d = draftOf(save);
  const done = !!d?.log.length;
  // Once the draft is over there is no board to show: what happened comes first.
  if (view === "board" && d?.done && done && save.phase === "offseason") view = "results";
  return (
    <>
      <Tabs value={view === "results" && !done ? "board" : view} onChange={setView} options={[...(d?.done && save.phase === "offseason" ? [] : [{ v: "board" as const, label: "Board" }]), { v: "picks", label: "Your picks" }, ...(done ? [{ v: "results" as const, label: "Results" }] : [])]} />
      {view === "picks" ? <Picks save={save} /> : view === "results" && done ? <Results save={save} openPlayer={openPlayer} /> : <Board save={save} update={update} openPlayer={openPlayer} />}
    </>
  );
}

function Board({ save, update, openPlayer }: P) {
  const [pos, setPos] = useState<"all" | "F" | "D" | "G" | "watch">("all");
  const [n, setN] = useState(32);
  const d = draftOf(save);
  const live = save.off?.stage === "draft" && !!d && !d.done;
  const year = live || (save.off && !d?.done) ? (save.off?.ended ?? save.season) : save.season;
  const all = board(save, year);
  const list = all.filter((p) => pos === "all" || (pos === "watch" ? save.watch?.includes(p.id) : pos === "F" ? isF(p.p) : p.p === pos));
  const pk = live ? onClock(save) : undefined;
  const mine = pk?.t === save.team;
  const take = (p: HPlayer) => {
    update((s) => {
      makePick(s, p.id);
      simDraft(s);
    });
    celebrate({ tag: `Pick ${pk?.n}`, title: p.n, sub: p.club });
  };
  if (!all.length) return <Empty title={d?.done ? "The draft is over" : "No class yet"} hint={d?.done ? "Next year's class shows up on opening night." : "Next year's class shows up on opening night."} />;
  return (
    <>
      {live ? (
        <Section title={pk ? `Round ${pk.r}, pick ${pk.n}` : "The draft"}>
          <div className="nh-box flex items-center gap-3 p-3"><Mark team={save.teams[pk?.t ?? 0]} size={34} /><span className="min-w-0 flex-1 text-sm font-semibold">{mine ? "You're on the clock." : `${save.teams[pk?.t ?? 0]?.n} are on the clock.`}</span></div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {!mine && <Ghost onClick={() => update((s) => simDraft(s))}>To my next pick</Ghost>}
            <Ghost className={mine ? "col-span-2" : ""} onClick={() => { update((s) => simDraft(s, true)); toast("Your scouts made the rest of your picks."); }}>Let my scouts finish</Ghost>
          </div>
        </Section>
      ) : (
        <Section title={`The ${year} class`}>
          <p className="text-sm text-muted-foreground">Your scouts see more every week. Watch a player and they'll see more of him.</p>
        </Section>
      )}
      <div className="mt-3"><Chips value={pos} onChange={(v) => { setPos(v); setN(32); }} options={[{ v: "all", label: "Everyone" }, { v: "F", label: "Forwards" }, { v: "D", label: "Defense" }, { v: "G", label: "Goalies" }, { v: "watch", label: `Watching${save.watch?.length ? ` (${list.length && pos === "watch" ? list.length : all.filter((p) => save.watch?.includes(p.id)).length})` : ""}` }]} /></div>
      <div className="nh-list">
        {list.slice(0, n).map((p) => {
          const r = potentialRead(save, p);
          const w = save.watch?.includes(p.id);
          return (
            <div key={p.id} className="flex items-center gap-2">
              <span className="nh-num w-7 shrink-0 text-right text-lg text-muted-foreground">{p.rk}</span>
              <div className="min-w-0 flex-1"><PlayerRow save={save} p={p} onClick={() => openPlayer(p.id)} tag={w ? <Flag tone="gold">Watching</Flag> : undefined} sub={`${p.age + 1} by draft day · ${p.club ?? ""}`} note={`Could be ${r.text}`} right={<><Plate v={p.ovr} />{mine ? <RowBtn onClick={() => take(p)}>Draft</RowBtn> : !live && <RowBtn quiet onClick={() => update((s) => void (s.watch = w ? (s.watch ?? []).filter((x) => x !== p.id) : [...(s.watch ?? []), p.id]))}>{w ? "Drop" : "Watch"}</RowBtn>}</>} /></div>
            </div>
          );
        })}
      </div>
      {!list.length && <Empty title={pos === "watch" ? "You aren't watching anyone" : "Nobody here"} />}
      {list.length > n && <Ghost className="mt-2 w-full" onClick={() => setN(n + 40)}>Show more</Ghost>}
      <Rule>{RULE_TEXT.rights}</Rule>
    </>
  );
}

function Picks({ save }: { save: HSave }) {
  const own = save.picks.filter((p) => p.t === save.team).sort((a, b) => a.y - b.y || a.r - b.r);
  const gone = save.picks.filter((p) => p.o === save.team && p.t !== save.team && p.r <= 3).sort((a, b) => a.y - b.y || a.r - b.r);
  const years = [...new Set(own.map((p) => p.y))];
  return (
    <>
      {years.map((y) => <Section key={y} title={`${y} draft`}><div className="grid grid-cols-2 gap-1.5">{own.filter((p) => p.y === y).map((p) => <div key={`${p.r}${p.o}`} className="flex items-center gap-2.5 border border-border p-2"><Mark team={save.teams[p.o]} size={24} /><span className="text-sm font-semibold leading-tight">{ordinal(p.r)} round<span className="block text-[11px] font-normal text-muted-foreground">{p.n ? `No. ${p.n}` : p.o === save.team ? "Yours" : `From ${save.teams[p.o]?.nick}`}</span></span></div>)}</div></Section>)}
      {!own.length && <Empty title="You don't have any picks" hint="Trade for some at the trade desk." />}
      {gone.length > 0 && <Section title="Picks you've traded away"><div className="nh-list">{gone.map((p) => <div key={`${p.y}${p.r}`} className="flex items-center gap-2.5 py-2 text-sm"><Mark team={save.teams[p.t]} size={22} /><span>{p.y} {ordinal(p.r)} round</span></div>)}</div></Section>}
      <Rule>{RULE_TEXT.lottery}</Rule>
    </>
  );
}

function Results({ save, openPlayer }: Omit<P, "update">) {
  const d = draftOf(save)!;
  const [r, setR] = useState("1");
  const log = d.log.filter((x) => Math.ceil(x.n / 32) === Number(r));
  return (
    <>
      <Chips value={r} onChange={setR} options={["1", "2", "3", "4", "5", "6", "7"].map((v) => ({ v, label: `Round ${v}` }))} />
      <div className="nh-list">{log.map((x) => { const p = playerOf(save, x.id); return p ? <button key={x.n} type="button" onClick={() => openPlayer(p.id)} className={`flex w-full items-center gap-2.5 py-2 text-left ${x.t === save.team ? "bg-surface" : ""}`}><span className="nh-num w-8 text-right text-lg text-muted-foreground">{x.n}</span><Mark team={save.teams[x.t]} size={24} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.n}</span><span className="block truncate text-xs text-muted-foreground">{p.p === "D" ? "D" : p.p === "G" ? "G" : p.p === "C" ? "C" : "W"} · {p.club} · ranked {p.rk}</span></span>{x.t === save.team && <Flag tone="gold">Yours</Flag>}</button> : null; })}</div>
      {!log.length && <Empty title="This round hasn't started" />}
    </>
  );
}
