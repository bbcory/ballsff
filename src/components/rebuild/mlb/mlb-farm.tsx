/** Rebuild MLB — Farm: the ladder from rookie ball to the majors, and the July draft. */
import { portionsOf } from "@/lib/rebuild/portions";
import { useMemo, useState } from "react";
import { celebrate } from "../ui";
import { boardValue, canDraft, draftClass, draftPlayer, myNextPick, onTheClock, runDraft, draftSteps } from "@/lib/rebuild/mlb/draft";
import { draftDue } from "@/lib/rebuild/mlb/flow";
import { fmtMoney } from "@/lib/rebuild/mlb/money";
import { rule5Eligible } from "@/lib/rebuild/mlb/offseason";
import { getPlayer, orgOf } from "@/lib/rebuild/mlb/roster";
import { dateLabel, keyDays } from "@/lib/rebuild/mlb/rules";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import { traitRead, traitText } from "@/lib/rebuild/mlb/traits";
import { ageOf } from "@/lib/rebuild/mlb/view";
import { isPitcherPos, LEVEL_NAME, type MPlayer } from "@/lib/rebuild/mlb/types";
import type { Update, Work } from "./use-mlb-save";
import { ceilText } from "./mlb-player";
import { Chips, Cta, Empty, Flag, Ghost, Mark, Plate, PlayerRow, RowBtn, Rule, Section, StatRow, Tabs } from "./mlb-ui";

export type FarmView = "ladder" | "draft";

export function FarmTab({ save, view, setView, update, work, busy, openPlayer }: { save: MlbSave; view: FarmView; setView: (v: FarmView) => void; update: Update; work: Work; busy: string | null; openPlayer: (id: string) => void }) {
  return (
    <>
      <Tabs value={view} onChange={setView} options={[{ v: "ladder", label: "Farm system" }, { v: "draft", label: "Draft" }]} />
      {view === "ladder" ? <Ladder save={save} openPlayer={openPlayer} /> : <Draft save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} />}
    </>
  );
}

const sub = (save: MlbSave, p: MPlayer) => `Age ${ageOf(save, p)} · ceiling ${ceilText(save, p)} · ${traitText(traitRead(save.seed, save.season, p, save.settings.difficulty === "sandbox"))}`;

function Ladder({ save, openPlayer }: { save: MlbSave; openPlayer: (id: string) => void }) {
  const [open, setOpen] = useState<number | null>(1);
  const farm = orgOf(save, save.team).filter((p) => p.lv > 0 && p.dfa == null);
  const aff = save.teams[save.team]?.aff ?? [];
  // The bar for a call-up: your weakest regular on each side of the ball.
  const act = orgOf(save, save.team).filter((p) => p.lv === 0 && p.r40);
  const bar = (pit: boolean) => { const g = act.filter((p) => isPitcherPos(p.p) === pit).sort((a, b) => b.ovr - a.ovr); return g[pit ? 10 : 9]?.ovr ?? 60; };
  const hb = bar(false), pb = bar(true);
  const ready = (p: MPlayer) => p.lv <= 2 && p.ovr >= (isPitcherPos(p.p) ? pb : hb) && !p.inj;
  const top = [...farm].sort((a, b) => boardValue(b) - boardValue(a)).slice(0, 10);
  return (
    <>
      <Section title="Top prospects"><div className="mb-list">{top.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={ready(p) ? <Flag tone="good">Ready</Flag> : undefined} sub={sub(save, p)} right={<Plate v={p.ovr} />} />)}</div></Section>
      <Section title="The ladder">
        {[1, 2, 3, 4, 5].map((lv) => {
          const list = farm.filter((p) => p.lv === lv).sort((a, b) => boardValue(b) - boardValue(a));
          const up = list.filter(ready).length;
          const on = open === lv;
          return (
            <div key={lv} className="border-b border-border">
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : lv)} className="flex w-full items-center gap-3 py-2.5 text-left">
                <span className="mb-num w-8 text-xl text-muted-foreground">{["", "AAA", "AA", "A+", "A", "Rk"][lv]}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{aff[lv - 1] || `${LEVEL_NAME[lv as 1]} group`}</span><span className="block text-xs text-muted-foreground">{list.length} players{up ? ` · ${up} ready to move up` : ""}</span></span>
                <span className="text-xs font-semibold text-[var(--tm-ink)]">{on ? "Close" : "Open"}</span>
              </button>
              {on && <div className="mb-list pb-2">{list.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={ready(p) ? <Flag tone="good">Ready</Flag> : p.r40 ? <Flag>40-man</Flag> : rule5Eligible(save, p) ? <Flag>Rule 5</Flag> : undefined} sub={sub(save, p)} right={<Plate v={p.ovr} size="sm" />} />)}{!list.length && <p className="py-3 text-sm text-muted-foreground">Nobody here.</p>}</div>}
            </div>
          );
        })}
        <Rule>Your farm staff sets levels each winter by how good a player is now. You decide when someone comes up to the majors.</Rule>
      </Section>
    </>
  );
}

/** In arcade the computer's picks go one by one with the screen alive between them. */
const picking = (opts: { auto?: boolean } = {}) => (s: MlbSave) => portionsOf(draftSteps(s, opts), () => (s.draft ? s.draft.at / Math.max(1, s.draft.picks.length) : 1));

function Draft({ save, update, work, busy, openPlayer }: { save: MlbSave; update: Update; work: Work; busy: string | null; openPlayer: (id: string) => void }) {
  const [kind, setKind] = useState<"all" | "bat" | "arm" | "hs" | "col">("all");
  const d = save.draft;
  const at = d?.at ?? 0;
  const board = useMemo(() => {
    if (!d || d.done) return [];
    return draftClass(save).filter((p) => (kind === "bat" ? !isPitcherPos(p.p) : kind === "arm" ? isPitcherPos(p.p) : kind === "hs" ? p.from?.endsWith("(HS)") : kind === "col" ? !p.from?.endsWith("(HS)") : true)).sort((a, b) => boardValue(b) - boardValue(a)).slice(0, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save, at, kind, d?.done]);
  if (!d) return <Empty title="The draft board opens on Opening Day" hint="Twenty rounds in July, at the All-Star break. The lottery in the winter sets the first six picks." />;
  const due = draftDue(save);
  const clock = onTheClock(save);
  const mine = !!clock && clock.t === save.team && due;
  const next = myNextPick(save);
  const left = (d.pool[save.team] ?? 0) - (d.spent[save.team] ?? 0);
  const made = d.picks.filter((p) => p.t === save.team && p.id);
  const take = (p: MPlayer) => {
    let ok = false;
    update((s) => { ok = draftPlayer(s, p.id).ok; if (ok) runDraft(s); });
    if (ok) celebrate({ tag: "Drafted", title: p.n, sub: `Pick ${clock?.n}, ${fmtMoney(p.bonus ?? 0)}` });
  };
  return (
    <>
      {d.done ? (
        <Section title={`Your ${d.y} draft`}><p className="text-sm text-muted-foreground">All 20 rounds are in. Everyone you took has signed and is on the ladder.</p></Section>
      ) : (
        <Section title={due ? (mine ? "You're on the clock" : "Draft day") : `Draft day is ${dateLabel(save.day0, keyDays(save.day0).draft)}`}>
          <StatRow cells={[{ label: mine ? "This pick" : "Your next pick", v: next ? next.n : "–", sub: next ? (next.rd ? `Round ${next.rd}` : "Extra pick") : "None left" }, { label: "Slot value", v: next ? fmtMoney(next.slot) : "–" }, { label: "Bonus pool left", v: fmtMoney(Math.max(0, left)), sub: `of ${fmtMoney(d.pool[save.team] ?? 0)}` }]} />
          {due && !mine && next && <div className="mt-3"><Cta disabled={!!busy} onClick={() => work("Clubs are picking…", (s) => runDraft(s), picking())}>{busy ?? "Go to your pick"}</Cta></div>}
          {due && !d.done && <Ghost className="mt-2 w-full" disabled={!!busy} onClick={() => work("Your scouts are picking…", (s) => runDraft(s, { auto: true }), picking({ auto: true }))}>{busy ?? "Let your scouts make the rest"}</Ghost>}
          <Rule>Your pool covers the first ten rounds. High schoolers with a college offer ask for more than their slot; take one and you'll need cheaper signs later.</Rule>
        </Section>
      )}
      {made.length > 0 && <Section title="Your picks"><div className="mb-list">{made.slice(0, 24).map((pk) => { const p = getPlayer(save, pk.id); return p ? <PlayerRow key={pk.n} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`Round ${pk.rd || "extra"}, pick ${pk.n} · ${fmtMoney(pk.paid ?? 0)} · ceiling ${ceilText(save, p)}`} right={<Plate v={p.ovr} size="sm" />} /> : null; })}</div></Section>}
      {!d.done && (
        <Section title="The board">
          <Chips value={kind} onChange={setKind} options={[{ v: "all", label: "Everyone" }, { v: "bat", label: "Hitters" }, { v: "arm", label: "Pitchers" }, { v: "col", label: "College" }, { v: "hs", label: "High school" }]} />
          <div className="mb-list">
            {board.map((p) => {
              const can = clock && mine ? canDraft(save, clock, p) : null;
              return <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.from} · age ${ageOf(save, p)} · now ${p.ovr}`} note={`Asks ${fmtMoney(p.bonus ?? 0)}${can && !can.ok ? ". Too much for your pool right now." : ""}`} right={<><Plate v={ceilText(save, p)} size="sm" />{mine && <RowBtn disabled={!can?.ok} onClick={() => take(p)}>Draft</RowBtn>}</>} />;
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">The plate is the ceiling your scouts see. The real one can land outside your guess of him.</p>
        </Section>
      )}
      {at > 0 && !d.done && <Section title="Just picked"><div className="mb-list">{d.picks.slice(Math.max(0, at - 8), at).reverse().map((pk) => <div key={pk.n} className="flex items-center gap-2.5 py-2 text-sm"><span className="mb-num w-8 text-lg text-muted-foreground">{pk.n}</span><Mark team={save.teams[pk.t]} size={24} /><span className="min-w-0 flex-1 truncate font-semibold">{getPlayer(save, pk.id)?.n ?? "Passed"}</span></div>)}</div></Section>}
    </>
  );
}
