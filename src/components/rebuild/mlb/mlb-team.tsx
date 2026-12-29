/** Rebuild MLB — Team: the manager's card on the diamond, the rotation and bullpen, and the roster desk. */
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { AlertRow } from "../ui";
import { rosterProblem } from "@/lib/rebuild/mlb/flow";
import { cardProblems, gloveAt, isActive, LINEUP_POS, lineupValue, type PenRole, type TeamCard } from "@/lib/rebuild/mlb/lineup";
import { habitLines, TRUST_WORD, trustOf } from "@/lib/rebuild/mlb/people";
import { activeLimit, activeList, fortyCount, getPlayer, orgOf, pitcherLimit, playerMap, refreshCard } from "@/lib/rebuild/mlb/roster";
import { dateLabel, RULES } from "@/lib/rebuild/mlb/rules";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import { ageOf, contractText, lastName, optionText, seasonText } from "@/lib/rebuild/mlb/view";
import { isPitcherPos, LEVEL_SHORT, type MPlayer, type MPos } from "@/lib/rebuild/mlb/types";
import type { Update } from "./use-mlb-save";
import { Hard } from "../hard";
import { Chips, Empty, Flag, Ghost, Plate, PlayerRow, RowBtn, Rule, Section, Sheet, StatRow, Tabs } from "./mlb-ui";

export type TeamView = "lineup" | "pitching" | "roster" | "staff";
export const TEAM_VIEWS: TeamView[] = ["lineup", "pitching", "roster", "staff"];

export function TeamTab({ save, view, setView, update, openPlayer }: { save: MlbSave; view: TeamView; setView: (v: TeamView) => void; update: Update; openPlayer: (id: string) => void }) {
  const bad = rosterProblem(save);
  return (
    <>
      <Tabs value={view} onChange={setView} options={[{ v: "lineup", label: "Lineup" }, { v: "pitching", label: "Pitching" }, { v: "roster", label: "Roster" }, { v: "staff", label: "Clubhouse" }]} />
      {bad && <div className="mb-3"><AlertRow tone="bad" title={bad} {...(view !== "roster" ? { onClick: () => setView("roster") } : {})} /></div>}
      {view === "lineup" && <Lineup save={save} update={update} openPlayer={openPlayer} />}
      {view === "pitching" && <Pitching save={save} update={update} openPlayer={openPlayer} />}
      {view === "roster" && <Roster save={save} openPlayer={openPlayer} />}
      {view === "staff" && <Clubhouse save={save} openPlayer={openPlayer} />}
    </>
  );
}

const SPOTS: Record<string, [number, number]> = { CF: [50, 13], LF: [18, 26], RF: [82, 26], SS: [35, 47], "2B": [65, 47], "3B": [15, 63], "1B": [85, 63], C: [50, 90], DH: [87, 90] };

function Lineup({ save, update, openPlayer }: { save: MlbSave; update: Update; openPlayer: (id: string) => void }) {
  const [vs, setVs] = useState<"vr" | "vl">("vr");
  const [spot, setSpot] = useState<MPos | null>(null);
  const card = save.cards[save.team] as TeamCard;
  const list = card[vs];
  const probs = cardProblems(card, playerMap(save), save.team);
  const hand: 0 | 1 = vs === "vl" ? 0 : 1;
  const edit = (fn: (l: [string, MPos][]) => void) => update((s) => { const c = s.cards[s.team] as TeamCard; fn(c[vs]); c.hand = { ...c.hand, lu: 1 }; });
  const move = (i: number, d: number) => edit((l) => { const j = i + d; if (j < 0 || j >= l.length) return; const a = l[i]!, b = l[j]!; l[i] = b; l[j] = a; });
  const put = (pos: MPos, id: string) =>
    edit((l) => {
      const i = l.findIndex((x) => x[1] === pos);
      const j = l.findIndex((x) => x[0] === id);
      if (i < 0) return;
      const old = l[i]![0];
      l[i] = [id, pos];
      if (j >= 0 && j !== i) l[j] = [old, l[j]![1]];
    });
  const bench = activeList(save, save.team).filter((p) => !isPitcherPos(p.p) && !list.some(([id]) => id === p.id));
  return (
    <>
      <Chips value={vs} onChange={setVs} options={[{ v: "vr", label: "Against right-handers" }, { v: "vl", label: "Against left-handers" }]} />
      {probs.length > 0 && <div className="mt-2 space-y-1.5">{probs.map((x) => <AlertRow key={x} tone="bad" title={x} />)}</div>}
      <div className="mb-field mt-2">
        <svg viewBox="0 0 100 92" preserveAspectRatio="none" aria-hidden>
          <path className="mb-grass" d="M50 90 L4 44 Q50 -34 96 44 Z" />
          <path className="mb-dirt" d="M50 90 L22 62 Q50 20 78 62 Z" />
          <path className="mb-grass" d="M50 80 L33.5 63.5 L50 47 L66.5 63.5 Z" />
          <path className="mb-chalk" strokeWidth=".7" d="M50 88 L4 44 M50 88 L96 44" />
          <circle className="mb-dirt" cx="50" cy="65" r="3" />
          {[[50, 86.5], [67.5, 63.5], [50, 46], [32.5, 63.5]].map(([x, y]) => <rect key={`${x}${y}`} className="mb-bag" x={x! - 1.1} y={y! - 1.1} width="2.2" height="2.2" transform={`rotate(45 ${x} ${y})`} />)}
        </svg>
        {list.map(([id, pos]) => {
          const p = getPlayer(save, id);
          const at = SPOTS[pos];
          if (!p || !at) return null;
          return (
            <button key={pos} type="button" onClick={() => setSpot(pos)} className="mb-spot" style={{ left: `${at[0]}%`, top: `${at[1]}%` }} aria-label={`${pos}: ${p.n}. Change`}>
              <span className="flex items-center gap-1"><span className="font-display text-sm leading-none text-muted-foreground">{pos}</span><Plate v={p.ovr} size="sm" /></span>
              <span className="mb-spot-n">{lastName(p.n)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-center text-[11px] text-muted-foreground">Tap a spot to change who plays there.</p>
      <Section title="Batting order">
        <div className="mb-list">
          {list.map(([id, pos], i) => {
            const p = getPlayer(save, id);
            if (!p) return null;
            return (
              <div key={id} className="flex items-center gap-1">
                <span className="mb-num w-5 shrink-0 text-center text-xl text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1"><PlayerRow save={save} p={p} pos={pos} onClick={() => openPlayer(id)} sub={`${p.b === "S" ? "Switch" : p.b === "L" ? "Left" : "Right"}${pos !== "DH" ? ` · glove ${gloveAt(p, pos)}` : ""}${seasonText(save, p) ? ` · ${seasonText(save, p)}` : ""}`} right={<Plate v={p.ovr} size="sm" />} /></div>
                <span className="flex shrink-0">
                  <button type="button" aria-label={`Move ${p.n} up`} disabled={i === 0} onClick={() => move(i, -1)} className="flex h-10 w-8 items-center justify-center text-muted-foreground disabled:opacity-25"><ChevronUp className="h-5 w-5" /></button>
                  <button type="button" aria-label={`Move ${p.n} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)} className="flex h-10 w-8 items-center justify-center text-muted-foreground disabled:opacity-25"><ChevronDown className="h-5 w-5" /></button>
                </span>
              </div>
            );
          })}
        </div>
      </Section>
      <Section title="Bench"><div className="mb-list">{bench.length ? bench.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={[p.p, ...(p.ps ?? [])].join(", ")} right={<Plate v={p.ovr} size="sm" />} />) : <p className="py-2 text-sm text-muted-foreground">No bench bats on the active roster.</p>}</div></Section>
      <div className="mt-3">{card.hand?.lu ? <Ghost className="w-full" onClick={() => update((s) => { const c = s.cards[s.team] as TeamCard; if (c.hand) delete c.hand.lu; refreshCard(s, s.team); })}>Hand the lineup back to your manager</Ghost> : <Rule>Your manager writes this card and rests regulars about once a week. Change anything and it stays your way until someone in it can't play.</Rule>}</div>
      <SpotSheet save={save} pos={spot} hand={hand} current={list} onClose={() => setSpot(null)} onPick={(id) => { if (spot) put(spot, id); setSpot(null); }} />
    </>
  );
}

function SpotSheet({ save, pos, hand, current, onClose, onPick }: { save: MlbSave; pos: MPos | null; hand: 0 | 1; current: [string, MPos][]; onClose: () => void; onPick: (id: string) => void }) {
  const rows = pos ? activeList(save, save.team).filter((p) => !isPitcherPos(p.p) && !p.inj).map((p) => ({ p, v: lineupValue(p, pos, hand, save.env) })).sort((a, b) => b.v - a.v) : [];
  return (
    <Sheet open={!!pos} onClose={onClose} title={`Who plays ${pos ?? ""}?`} team={save.teams[save.team]}>
      <p className="mb-2 text-xs text-muted-foreground">Best fits first, counting bat, glove and the pitcher's hand.</p>
      <div className="mb-list">
        {rows.map(({ p }) => {
          const now = current.find(([id]) => id === p.id)?.[1];
          return <PlayerRow key={p.id} save={save} p={p} sub={`${pos !== "DH" && pos ? `Glove at ${pos}: ${gloveAt(p, pos)} · ` : ""}${now ? `now ${now}` : "on the bench"}`} right={<><Plate v={p.ovr} size="sm" /><RowBtn quiet={now === pos} disabled={now === pos} onClick={() => onPick(p.id)}>{now === pos ? "Here now" : now ? "Swap" : "Play him"}</RowBtn></>} />;
        })}
      </div>
    </Sheet>
  );
}

const ROLE: Record<PenRole, string> = { SP: "Starter", CL: "Closer", SU: "Setup", MID: "Middle", LONG: "Long" };

function Pitching({ save, update, openPlayer }: { save: MlbSave; update: Update; openPlayer: (id: string) => void }) {
  const card = save.cards[save.team] as TeamCard;
  const move = (i: number, d: number) => update((s) => { const c = s.cards[s.team] as TeamCard; const j = i + d; const a = c.rot[i], b = c.rot[j]; if (!a || !b) return; c.rot[i] = b; c.rot[j] = a; c.hand = { ...c.hand, rot: 1 }; });
  const swap = (penId: string) => update((s) => { const c = s.cards[s.team] as TeamCard; const k = c.rot.length - 1; const out = c.rot[k]; const i = c.pen.findIndex(([id]) => id === penId); if (!out || i < 0) return; c.rot[k] = penId; c.pen[i] = [out, "LONG"]; c.hand = { ...c.hand, rot: 1, pen: 1 }; });
  const setRole = (id: string, r: PenRole) => update((s) => { const c = s.cards[s.team] as TeamCard; const i = c.pen.findIndex((x) => x[0] === id); if (i < 0) return; if (r === "CL") c.pen = c.pen.map(([x, q]) => [x, q === "CL" ? "SU" : q]); c.pen[i] = [id, r]; c.hand = { ...c.hand, pen: 1 }; });
  return (
    <>
      <Section title="Rotation">
        <div className="mb-list">
          {card.rot.map((id, i) => {
            const p = getPlayer(save, id);
            if (!p) return null;
            return (
              <div key={id} className="flex items-center gap-1">
                <span className="mb-num w-5 shrink-0 text-center text-xl text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1"><PlayerRow save={save} p={p} onClick={() => openPlayer(id)} tag={i === card.next ? <Flag tone="gold">Next</Flag> : undefined} sub={seasonText(save, p) || `${p.th === "L" ? "Left" : "Right"}-hander · age ${ageOf(save, p)}`} right={<Plate v={p.ovr} size="sm" />} /></div>
                <span className="flex shrink-0">
                  <button type="button" aria-label={`Move ${p.n} up`} disabled={i === 0} onClick={() => move(i, -1)} className="flex h-10 w-8 items-center justify-center text-muted-foreground disabled:opacity-25"><ChevronUp className="h-5 w-5" /></button>
                  <button type="button" aria-label={`Move ${p.n} down`} disabled={i === card.rot.length - 1} onClick={() => move(i, 1)} className="flex h-10 w-8 items-center justify-center text-muted-foreground disabled:opacity-25"><ChevronDown className="h-5 w-5" /></button>
                </span>
              </div>
            );
          })}
        </div>
      </Section>
      <Section title="Bullpen">
        <div className="mb-list">
          {card.pen.map(([id, r]) => {
            const p = getPlayer(save, id);
            if (!p) return null;
            return (
              <div key={id} className="pb-2">
                <PlayerRow save={save} p={p} pos={p.th === "L" ? "LHP" : "RHP"} onClick={() => openPlayer(id)} sub={seasonText(save, p) || `Age ${ageOf(save, p)}`} right={<>{p.p === "SP" && <RowBtn quiet onClick={() => swap(id)}>Start him</RowBtn>}<Plate v={p.ovr} size="sm" /></>} />
                <div className="grid grid-cols-4 gap-1 pl-[2.7rem]">
                  {(["CL", "SU", "MID", "LONG"] as const).map((x) => <button key={x} type="button" aria-pressed={r === x} onClick={() => setRole(id, x)} className={`h-8 border text-[11px] font-semibold ${r === x ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>{ROLE[x]}</button>)}
                </div>
              </div>
            );
          })}
        </div>
      </Section>
      <div className="mt-3">{card.hand?.rot || card.hand?.pen ? <Ghost className="w-full" onClick={() => update((s) => { const c = s.cards[s.team] as TeamCard; if (c.hand) { delete c.hand.rot; delete c.hand.pen; } refreshCard(s, s.team); })}>Hand the pitching back to your manager</Ghost> : <Rule>Starters need four days between starts. A reliever who worked hard the last two days sits.</Rule>}</div>
    </>
  );
}

function Roster({ save, openPlayer }: { save: MlbSave; openPlayer: (id: string) => void }) {
  const [sort, setSort] = useState<"pos" | "ovr" | "age">("pos");
  const org = orgOf(save, save.team);
  const act = activeList(save, save.team);
  const order = (p: MPlayer) => (p.p === "SP" ? 20 : p.p === "RP" ? 21 : LINEUP_POS.indexOf(p.p));
  const by = (a: MPlayer, b: MPlayer) => (sort === "ovr" ? b.ovr - a.ovr : sort === "age" ? a.bd < b.bd ? 1 : -1 : order(a) - order(b) || b.ovr - a.ovr);
  const il = org.filter((p) => p.inj?.il);
  const down = org.filter((p) => p.r40 && p.lv > 0 && !p.inj?.il);
  const dfa = org.filter((p) => p.dfa != null);
  const row = (p: MPlayer) => (
    <PlayerRow
      key={p.id}
      save={save}
      p={p}
      onClick={() => openPlayer(p.id)}
      tag={p.td ? <Flag tone="bad">Wants out</Flag> : p.inj ? <Flag tone="bad">{p.inj.il ? `${p.inj.il}-day` : "Day to day"}</Flag> : p.lv === 0 && p.opt <= 0 && p.sv < RULES.serviceYear * 5 ? <><Flag>No options</Flag><Hard w="mlb.options" now="Sending him down now means other clubs may take him." /></> : undefined}
      sub={`Age ${ageOf(save, p)} · ${contractText(save, p)}`}
      note={p.inj ? `${p.inj.n}, ${p.inj.d > 0 ? `${p.inj.d} days` : "healthy now"}` : p.lv > 0 ? `${LEVEL_SHORT[p.lv]} · ${optionText(p, save.season)}` : undefined}
      right={<Plate v={p.ovr} />}
    />
  );
  const arms = act.filter((p) => isPitcherPos(p.p)).length;
  const lim = save.phase === "season" || save.phase === "post" ? activeLimit(save) : RULES.active;
  return (
    <>
      <StatRow cells={[{ label: "Active roster", v: `${act.length}/${lim}`, tone: act.length > lim ? "bad" : undefined }, { label: "Pitchers", v: `${arms}/${pitcherLimit(save)}`, tone: arms > pitcherLimit(save) ? "bad" : undefined }, { label: <>40-man<Hard w="mlb.forty" /></>, v: `${fortyCount(save, save.team)}/40`, tone: fortyCount(save, save.team) > 40 ? "bad" : undefined }]} />
      <Rule>Tap a player to call him up, send him down, put him on the injured list, trade him or let him go.</Rule>
      <div className="mt-3"><Chips value={sort} onChange={setSort} options={[{ v: "pos", label: "By position" }, { v: "ovr", label: "Best first" }, { v: "age", label: "Youngest" }]} /></div>
      <Section title="Active roster"><div className="mb-list">{[...act].sort(by).map(row)}</div></Section>
      {dfa.length > 0 && <Section title="Designated for assignment"><div className="mb-list">{dfa.map(row)}</div><Rule>Seven days to trade him. Then every club gets a chance to claim him, worst record first.</Rule></Section>}
      {il.length > 0 && <Section title="Injured list"><div className="mb-list">{[...il].sort(by).map(row)}</div></Section>}
      <Section title="On the 40-man, in the minors">{down.length ? <div className="mb-list">{[...down].sort(by).map(row)}</div> : <Empty title="Nobody down right now" />}</Section>
      <Claims save={save} />
    </>
  );
}

function Claims({ save }: { save: MlbSave }) {
  const moves = save.moves.filter((m) => m.t === save.team).slice(-12).reverse();
  if (!moves.length) return null;
  return (
    <Section title="Recent moves">
      <div className="mb-list">
        {moves.map((m, i) => (
          <div key={i} className="flex gap-3 py-2 text-sm"><span className="w-12 shrink-0 text-xs text-muted-foreground">{m.d > 0 && m.y === save.season ? dateLabel(save.day0, m.d) : m.y}</span><span className="min-w-0 flex-1 leading-snug"><b>{getPlayer(save, m.id)?.n ?? "A player"}.</b> {m.note}</span></div>
        ))}
      </div>
    </Section>
  );
}

function Clubhouse({ save, openPlayer }: { save: MlbSave; openPlayer: (id: string) => void }) {
  const c = save.coaches[save.team];
  const team = orgOf(save, save.team).filter((p) => p.r40 && (isActive(p, save.team) || p.td)).sort((a, b) => trustOf(a) - trustOf(b));
  return (
    <>
      {c && <Section title="The manager"><div className="text-sm font-semibold">{c.n}</div><ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">{habitLines(c).map((x) => <li key={x}>{x}</li>)}</ul><Rule>His habits decide how your games are run when you don't manage them. You can change managers at the start of each winter.</Rule></Section>}
      <Section title="How they feel" action={<span className="text-[11px] text-muted-foreground">Unhappiest first</span>}>
        <div className="mb-list">
          {team.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${TRUST_WORD(trustOf(p))}${p.pm?.y === save.season ? " · has a promise" : ""}`} right={<span className="block h-1.5 w-16 bg-surface-2"><i className="block h-full" style={{ width: `${trustOf(p)}%`, background: trustOf(p) < 30 ? "var(--destructive)" : "var(--tm-ink)" }} /></span>} />)}
        </div>
      </Section>
    </>
  );
}
