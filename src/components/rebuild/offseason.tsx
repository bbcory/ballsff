/**
 * Rebuild — the offseason on the Hub: a stage timeline, one card per stage,
 * the contract talks sheet and the free-agency rush. Rules live in
 * lib/rebuild/offseason.ts, market.ts, draft.ts and progress.ts.
 */
import { mvpLine } from "@/lib/rebuild/mvp-line";
import type { Card as PickCardData } from "./pick-card";
import { MvpCards } from "./mvp-card";
import { byName, searching } from "@/lib/rebuild/name-search";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Minus, Plus, Sparkles, X } from "lucide-react";
import { fmtMoney, lastSeason } from "@/lib/rebuild/contracts";
import { classGrades } from "@/lib/rebuild/draft";
import {
  answerSheet,
  applyTag,
  canOption,
  defaultTerms,
  exerciseOption,
  expiring,
  FA_LATE,
  FA_ROUNDS,
  faDone,
  faRecap,
  finalYear,
  interest,
  leadingOffer,
  marketAsk,
  marketList,
  nextFaRound,
  offerResign,
  offerScore,
  optionCost,
  placeOffer,
  pullOffer,
  resignChance,
  resignKind,
  signUdfa,
  tagCost,
  testsMarket,
  UDFA_LIMIT,
  userChance,
  type TagKind,
  type Terms,
} from "@/lib/rebuild/market";
import { priorSeason, record } from "@/lib/rebuild/hq";
import { carried } from "@/lib/rebuild/carried";
import { cutWithUndo } from "@/lib/rebuild/cut-undo";
import { cutAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "./sure";
import { DraftClass } from "./draft-class";
import { AGE_NOTE, agePhase, keepBrief, leagueRooms, NEED_LABEL, ordinal, schemeFit, slotOn, teamNeeds, trendOf } from "@/lib/rebuild/insight";
import { changeBrief } from "@/lib/rebuild/dev-view";
import { capOutlook, capSheetNow, PS_MAX, PS_TOP, releasePlayer, rosterMax } from "@/lib/rebuild/office";
import { GOAL_LABEL } from "@/lib/rebuild/owner";
import { advanceOffseason, autoCutdown, beginOffseason, blocker, keepers, moveToPracticeSquad } from "@/lib/rebuild/offseason";
import { POSITIONS } from "@/lib/rebuild/positions";
import { guessOvr, potRangeText } from "@/lib/rebuild/prospects";
import { rosterOf, STAGE_LABEL, STAGES, type RebuildSave } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import { aideFa, aideResign, undoAide, undoAideFa } from "@/lib/rebuild/aide";
import { act } from "./act";
import { Chips, lastName, TeamMark, NameSearch, Face, faceSrc } from "./kit";
import { Hard } from "./hard";
import "./app/poster-league.css";
import { celebrate, Cta, Delta, Flag, Ghost, Plate, PlayerRow, SecLink, Section, StatStrip, teamVars } from "./ui";
import { stampOf } from "./use-save";

type Update = (fn: (s: RebuildSave) => void) => void;
type Work = (label: string, fn: (s: RebuildSave) => void) => void;

interface Props {
  save: RebuildSave;
  update: Update;
  work: Work;
  busy: string | null;
  openPlayer: (id: string) => void;
  goTab: (tab: "team" | "office" | "league" | "draft", view?: string) => void;
}

/** Shown on Home once the Super Bowl is played: the one action that opens the offseason. */
export function StartOffseason({ save, work, busy }: { save: RebuildSave; work: Work; busy: string | null }) {
  const next = save.season + 1;
  return (
    <div>
      <Cta
        disabled={!!busy}
        onClick={() =>
          work("off", (s) => {
            beginOffseason(s);
          })
        }
        sub={`Your ${save.season} season is saved to the league history`}
      >
        {busy === "off" ? "Working…" : `Start the ${next} offseason`}
      </Cta>
      <p className="mt-2 text-xs text-muted-foreground">
        Nine steps, one at a time: recap, retirements, progression, then the {next} league year opens with re-signing, the combine, free agency, the draft, undrafted rookies and cut-down day.
      </p>
    </div>
  );
}

export function OffseasonHub(props: Props) {
  const { save, work, busy } = props;
  const off = save.off;
  if (!off) return null;
  const i = STAGES.indexOf(off.stage);
  const next = STAGES[i + 1];
  const stop = blocker(save);
  const label = off.stage === "cutdown" ? `Start the ${save.season} season` : `Continue to ${next ? STAGE_LABEL[next].toLowerCase() : "the season"}`;
  return (
    <div className="space-y-3">
      {off.stage === "recap" && <RecapCard {...props} />}
      {off.stage === "retire" && <RetireCard {...props} />}
      {off.stage === "progress" && <ProgressCard {...props} />}
      {off.stage === "resign" && <ResignCard {...props} />}
      {off.stage === "combine" && <CombineCard {...props} />}
      {off.stage === "fa" && <FreeAgencyCard {...props} />}
      {off.stage === "draft" && <DraftStageCard {...props} />}
      {off.stage === "udfa" && <UdfaCard {...props} />}
      {off.stage === "cutdown" && <CutdownCard {...props} />}
      {/* The step's one action stays on screen while the list above scrolls. */}
      <div className="ps-go sticky bottom-[calc(4.25rem+var(--safe-bottom,0px))] z-10 -mx-3 border-t border-border bg-background/95 px-3 pb-2 pt-2 backdrop-blur">
        {stop && <p className="pb-2 text-xs text-warning">{stop}</p>}
        <Cta
          disabled={!!busy || !!stop}
          onClick={() =>
            work("advance", (s) => {
              const r = advanceOffseason(s);
              if (!r.ok) toast.error(r.why);
              else if (r.note) toast.success(r.note);
            })
          }
          className="!min-h-12 !text-xl"
        >
          {busy === "advance" ? "Working…" : label}
        </Cta>
      </div>
    </div>
  );
}

const pName = (save: RebuildSave, id: string) => save.players.find((p) => p.id === id);
const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A small solid button on a row ("Talk", "Offer", "Sign"). */
function RowBtn({ children, onClick, disabled, quiet, danger, label }: { children: ReactNode; onClick: () => void; disabled?: boolean; quiet?: boolean; danger?: boolean; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`h-10 shrink-0 px-3 text-xs font-semibold disabled:opacity-40 ${danger ? "border border-destructive/60 text-destructive" : quiet ? "border border-border" : "bg-foreground text-background"}`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- recap / retirements / progression

/** Your man won it: the card for him. */
function mvpCard(save: Props["save"], season: number): PickCardData | null {
  const mine = save.awards.filter((a) => a.k === "mvp" && a.t === save.team);
  const a = mine.find((x) => x.s === season);
  const p = a && save.players.find((x) => x.id === a.id);
  if (!a) return null;
  const team = save.teams[save.team]!;
  return { tag: `${a.s} · Most Valuable Player`, colors: team, name: a.n, number: p?.j, sub: a.why ?? "", line: mvpLine(mine, a), go: "Shake his hand", face: p && faceSrc(p) ? <Face p={{ ...p, j: "" }} team={team} size={104} /> : null };
}

function RecapCard({ save, openPlayer }: Props) {
  // (New look: somebody who took over in the offseason reads one card first; the season he didn't play is behind a button.)
  const key = `bb-took-over-${save.slot}`;
  const [took, setTook] = useState(() => {
    try {
      return arcadeOn() && localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  const last = save.history[save.history.length - 1];
  if (!last) return null;
  const mvp = arcadeOn() && !took ? mvpCard(save, last.s) : null;
  if (took)
    return (
      <Section title="You take over now">
        <p className="text-[17px] leading-snug">Last season is over. This is what's left to do before the next one: your own free agents, free agency, the draft. The button below goes on.</p>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem(key);
            } catch {
              /* private mode */
            }
            setTook(false);
          }}
          className="rx-alt mt-3 w-full"
        >
          See how last season went
        </button>
      </Section>
    );
  const mine = priorSeason(save);
  const champ = last.champ != null ? save.teams[last.champ] : undefined;
  const top = [...last.rows].sort((a, b) => b.w - a.w || b.pf - b.pa - (a.pf - a.pa)).slice(0, 6);
  const review = save.job?.hist.find((h) => h.s === last.s && h.t === save.team);
  const before = save.job?.hist.filter((h) => h.s < last.s).slice(-1)[0]?.sec;
  return (
    <>
      {mvp && <MvpCards store={`bb-mvp-card:${save.slot}:${save.seed}:${last.s}`} cards={[mvp]} />}
      <Section title={`${last.s} season recap`}>
        {champ && (
          <div className="rb-board rb-board-cut relative overflow-hidden" style={teamVars(champ)}>
            <i className="absolute inset-y-0 left-0 w-2" style={{ background: "var(--tm)" }} aria-hidden />
            <i className="absolute inset-y-0 left-2 w-1" style={{ background: "var(--tm2)" }} aria-hidden />
            <div className="flex items-center gap-3 py-3 pl-6 pr-3">
              <TeamMark team={champ} size={42} />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-primary">Super Bowl champions</div>
                <div className="truncate font-display text-2xl leading-tight">{champ.n}</div>
                {last.runnerUp != null && <div className="text-xs text-muted-foreground">Beat the {save.teams[last.runnerUp]?.nick}</div>}
              </div>
            </div>
          </div>
        )}
        {mine && (
          <div className="mt-3 flex items-end gap-3">
            <div className={`rb-num text-[3rem] ${arcadeOn() ? "shrink-0 whitespace-nowrap" : ""}`}>{mine.record}</div>
            <div className="min-w-0 pb-1">
              <div className="font-display text-xl leading-tight">{mine.text}</div>
              <div className="text-xs text-muted-foreground">Your {last.s} {save.teams[save.team]?.nick}</div>
            </div>
          </div>
        )}
        {review && (
          <div className="rb-alert mt-3" data-tone={review.met ? "good" : "warn"}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                Owner's goal: {GOAL_LABEL[review.goal].toLowerCase()} · {review.met ? "met" : "missed"}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Job security is now {review.sec}
                {before != null ? ` (was ${before})` : ""}.
              </span>
            </span>
            <Plate v={review.sec} />
          </div>
        )}
      </Section>
      {arcadeOn() && <Carried save={save} openPlayer={openPlayer} />}
      <Section title="Best records">
        <div className="rb-list text-sm">
          {top.map((r, i) => (
            <div key={r.t} className={`flex items-center gap-2 py-1.5 ${r.t === save.team ? "rb-edge -ml-3 pl-3 font-semibold" : ""}`}>
              <span className="w-3 shrink-0 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              <TeamMark team={save.teams[r.t]} size={22} />
              <span className="min-w-0 flex-1 truncate">{save.teams[r.t]?.n}</span>
              <span className="tabular-nums">{record(r)}</span>
              <span className={`w-9 text-right text-xs tabular-nums ${r.pf - r.pa >= 0 ? "text-success" : "text-destructive"}`}>{r.pf - r.pa > 0 ? `+${r.pf - r.pa}` : r.pf - r.pa}</span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

function Carried({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const best = carried(save);
  if (!best.length) return null;
  const team = save.teams[save.team]!;
  return (
    <Section title="Who carried you">
      <ul className="rb-list">
        {best.map(({ p, line }) => (
          <li key={p.id}>
            <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-3 py-2 text-left">
              <Face p={p} team={team} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold leading-tight">{p.n}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{line}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function RetireCard({ save }: Props) {
  const list = save.off?.retired ?? [];
  const mine = list.filter((r) => r.t === save.team);
  const notable = list.filter((r) => r.best >= 84 && r.t !== save.team).sort((a, b) => b.best - a.best).slice(0, 12);
  return (
    <>
      <Section title={`${list.length} players retired`}>
        {mine.length > 0 ? (
          <>
            <p className="mb-1 text-xs text-muted-foreground">
              {mine.length} of yours hung it up. Their roster {mine.length === 1 ? "spot is" : "spots are"} open.
            </p>
            <div className="rb-list">
              {mine.map((r) => (
                <div key={r.id} className="flex items-center gap-2.5 py-2">
                  <span className="rb-pos" data-tone="team">
                    {r.p}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.n}</span>
                    <span className="block text-xs text-muted-foreground">
                      Age {r.age} · {r.exp} seasons · peaked at {r.best}
                    </span>
                  </span>
                  <Plate v={r.ovr} />
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Nobody on your roster retired.</p>
        )}
      </Section>
      <Section title="Around the league">
        <div className="rb-list">
          {notable.map((r) => (
            <div key={r.id} className="flex items-center gap-2.5 py-2">
              <TeamMark team={save.teams[r.t]} size={22} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{r.n}</span>
                <span className="block text-xs text-muted-foreground">
                  {r.p} · age {r.age} · {r.exp} seasons
                </span>
              </span>
              <span className="text-right text-[11px] leading-tight text-muted-foreground">
                Peak
                <span className="rb-num block text-lg text-foreground">{r.best}</span>
              </span>
            </div>
          ))}
        </div>
        {notable.length === 0 && <p className="text-sm text-muted-foreground">No big names retired this year.</p>}
      </Section>
    </>
  );
}

function ProgressCard({ save, openPlayer }: Props) {
  const ch = save.off?.progress?.changes ?? [];
  const mine = ch.filter((c) => c.t === save.team).sort((a, b) => b.to - b.from - (a.to - a.from));
  const league = [...ch].sort((a, b) => b.to - b.from - (a.to - a.from));
  const [all, setAll] = useState(false);
  const best = mine[0];
  const worst = mine[mine.length - 1];
  const breakouts = mine.filter((c) => c.tag === "breakout").length;
  const up = mine.filter((c) => c.to > c.from).length;
  const down = mine.filter((c) => c.to < c.from).length;
  const team = save.teams[save.team];
  return (
    <>
      <Section title="How your roster changed" action={<span className="shrink-0 text-[11px] text-muted-foreground">{up} up · {down} down</span>}>
        <StatStrip
          cells={[
            { label: "Biggest riser", value: best && best.to > best.from ? `+${best.to - best.from}` : "—", sub: best && best.to > best.from ? lastName(pName(save, best.id)?.n ?? "") : undefined, tone: "good" },
            { label: "Biggest drop", value: worst && worst.to < worst.from ? `${worst.to - worst.from}` : "—", sub: worst && worst.to < worst.from ? lastName(pName(save, worst.id)?.n ?? "") : undefined, tone: "bad" },
            { label: "Breakouts", value: breakouts, tone: breakouts ? "gold" : undefined },
          ]}
        />
        <div className="rb-list mt-2">
          {(all ? mine : mine.slice(0, 14)).map((c) => {
            const p = pName(save, c.id);
            if (!p) return null;
            const b = changeBrief(save, p, c);
            return (
              <PlayerRow
                key={c.id}
                p={p}
                team={team}
                tag={
                  <>
                    {b.flags
                      .filter((f) => f.text === "Breakout" || f.text === "Slump")
                      .map((f) => (
                        <Flag key={f.text} tone={f.tone}>
                          {f.text}
                        </Flag>
                      ))}
                  </>
                }
                sub={`Age ${p.age} · was ${c.from}${b.why ? "" : ` · ${AGE_NOTE[agePhase(p)]}`}`}
                note={
                  // Trait and ability news gets its own wrapping line, so a long flag never cuts the name off.
                  b.why || b.flags.some((f) => f.text !== "Breakout" && f.text !== "Slump") ? (
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      {b.flags
                        .filter((f) => f.text !== "Breakout" && f.text !== "Slump")
                        .map((f) => (
                          <Flag key={f.text} tone={f.tone}>
                            {f.text}
                          </Flag>
                        ))}
                      {b.why ? <span>{b.why}</span> : null}
                    </span>
                  ) : null
                }
                right={
                  <span className="flex items-center gap-1.5">
                    <Delta v={c.to - c.from} zero="—" />
                    <Plate v={c.to} />
                  </span>
                }
                onClick={() => openPlayer(c.id)}
              />
            );
          })}
        </div>
        {mine.length > 14 && (
          <div className="mt-2 flex justify-center">
            <SecLink onClick={() => setAll(!all)}>{all ? "Show the top 14" : `Show all ${mine.length}`}</SecLink>
          </div>
        )}
      </Section>
      <Section title="Biggest moves in the league">
        <div className="rb-list text-sm">
          {[...league.slice(0, 5), ...league.slice(-5).reverse()].map((c, i) => (
            <ChangeLine key={`${c.id}-${i}`} save={save} c={c} />
          ))}
        </div>
      </Section>
    </>
  );
}

function ChangeLine({ save, c }: { save: RebuildSave; c: { id: string; t: number; from: number; to: number } }) {
  const p = pName(save, c.id);
  return (
    <div className="flex items-center gap-2 py-1.5">
      <TeamMark team={save.teams[c.t]} size={20} />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-semibold">{p?.n}</span> <span className="text-muted-foreground">{p?.p}</span>
      </span>
      <span className="text-xs tabular-nums text-muted-foreground">
        {c.from} to {c.to}
      </span>
      <Delta v={c.to - c.from} className="w-9 justify-end" />
    </div>
  );
}

// ---------------------------------------------------------------- re-sign window

function ResignCard({ save, update, openPlayer }: Props) {
  const me = save.team;
  const team = save.teams[me];
  const off = save.off;
  const [talk, setTalk] = useState<Player | null>(null);
  const [ext, setExt] = useState(false);
  const sheet = capSheetNow(save, me);
  const list = expiring(save, me);
  const finals = finalYear(save, me).filter((p) => p.ovr >= 70 || canOption(save, p));
  const market = save.players
    .filter((p) => p.t >= 0 && p.t !== me && p.k && lastSeason(p.k) < save.season)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 12);
  const tagUsed = off?.tags[String(me)];
  const open = list.filter((p) => !off?.talks[p.id]?.done);
  // A franchise or transition tag is the one a team gets all year, so the new look asks first.
  const tag = async (p: Player, k: TagKind) => {
    if (arcadeOn() && (k === "F" || k === "T")) {
      const name = k === "F" ? "Franchise" : "Transition";
      const ok = await askConfirm({
        title: `${name} tag ${p.n}?`,
        description: `One year at ${fmtMoney(tagCost(save, p, k))}. It uses your one tag this year.`,
        confirmLabel: `${name} tag`,
      });
      if (!ok) return;
    }
    act(update, (s) => applyTag(s, p.id, k), `${p.n} tagged.`);
  };
  const askTotal = open.filter((p) => slotOn(save, me, p).starter).reduce((s, p) => s + marketAsk(save, p).apy, 0);
  return (
    <>
      <Section title={<Hard w="nfl.cap" now={`You have ${fmtMoney(sheet.space)} to spend in ${sheet.year}.`}>Contracts that are up</Hard>}>
        <StatStrip
          cells={[
            { label: `${sheet.year} cap space`, value: fmtMoney(sheet.space), tone: sheet.space < 0 ? "bad" : undefined },
            { label: "Still to decide", value: open.length, sub: `Of ${list.length}` },
            { label: arcadeOn() ? "Starters are asking" : "To keep the starters", value: fmtMoney(askTotal), sub: arcadeOn() ? "A year, all together" : "A year, at their ask", tone: askTotal > sheet.space ? "bad" : undefined },
          ]}
        />
        {arcadeOn() && !off?.aide && open.length > 0 && (
          <div className="mt-3">
            <Cta onClick={() => update((s) => aideResign(s))}>Let my assistant do this</Cta>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Your assistant keeps your good players at fair prices and leaves the rest. You can change any of it.</p>
          </div>
        )}
        {arcadeOn() && off?.aide && (
          <div className="mt-3">
            <div className="text-sm font-semibold">{off.aide.length ? "What your assistant did" : "Your assistant signed nobody at these prices."}</div>
            <ul>
              {off.aide.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 border-b border-border py-2">
                  <span className="min-w-0 text-[13px] leading-snug">{r.txt}</span>
                  <RowBtn quiet label={`Change: ${r.txt}`} onClick={() => update((s) => undoAide(s, r.id))}>
                    Change
                  </RowBtn>
                </li>
              ))}
            </ul>
            {open.length > 0 && <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">The {open.length} still to decide are below. Leave one alone and he tests free agency.</p>}
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Re-sign who you want to keep, tag one star<Hard w="nfl.tag" now={tagUsed ? "You've used this year's tag." : "Your tag for this year is free."} /> ({tagUsed ? "your tag is used" : "your franchise or transition tag is still free"}), or let them go. Anyone unsigned when you continue becomes a free agent.
        </p>
        <div className="mt-2 space-y-2">
          {list.map((p) => {
            const a = marketAsk(save, p);
            const kind = resignKind(p);
            const done = off?.talks[p.id]?.done;
            const b = keepBrief(save, p, a.apy);
            const chance = resignChance(save, p);
            const key = b.slot.starter || p.ovr >= 78;
            const tags = (kind === "ufa" ? (p.ovr >= 76 ? (["F", "T"] as TagKind[]) : []) : kind === "rfa" ? (p.ovr >= 76 ? (["R", "F"] as TagKind[]) : (["R"] as TagKind[])) : (["E"] as TagKind[])).filter((k) => !((k === "F" || k === "T") && tagUsed));
            return (
              <div key={p.id} className={`${key && !done ? "rb-board px-3 pb-2.5" : "border-b border-border/70"} ${done ? "opacity-60" : ""}`}>
                <PlayerRow
                  p={p}
                  team={team}
                  tone={key ? "team" : undefined}
                  tag={done === "signed" ? <Flag tone="good">Signed</Flag> : done === "walked" ? <Flag tone="bad">Walked</Flag> : testsMarket(p) ? <Flag tone="gold">Testing the market</Flag> : null}
                  sub={
                    <>
                      Age {p.age} · {AGE_NOTE[b.age]}
                      {b.trend.text ? ` · ${b.trend.text.toLowerCase()}` : ""}
                    </>
                  }
                  right={<Plate v={p.ovr} />}
                  onClick={() => openPlayer(p.id)}
                />
                {!done && (
                  <>
                    {key && (
                      <div className="rb-list border-t border-border/70 text-xs">
                        <div className="flex items-baseline justify-between gap-3 py-1.5">
                          <span className="text-muted-foreground">He asks</span>
                          <span className="text-right">
                            <span className="rb-num text-base">{fmtMoney(a.apy)}</span> a year for {a.years} ·{" "}
                            <span className={chance === "Likely" ? "text-success" : chance === "Unlikely" ? "text-destructive" : "text-primary"}>{chance.toLowerCase()} to stay</span>
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 py-1.5">
                          <span className="shrink-0 text-muted-foreground">If he walks</span>
                          <span className="truncate text-right">
                            {b.replacement ? (
                              <>
                                <span className="font-semibold">{b.replacement.n} ({b.replacement.ovr})</span> {b.slot.starter ? "starts" : "moves up"}
                                {b.dropOff > 0 ? <span className="text-destructive"> · {b.dropOff} lower</span> : <span className="text-success"> · no drop</span>}
                              </>
                            ) : (
                              <span className="font-semibold text-destructive">Nobody behind him at {p.p}</span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 py-1.5">
                          <span className="text-muted-foreground">{sheet.year} space if you pay it</span>
                          <span className={`rb-num text-base ${b.capAfter < 0 ? "text-destructive" : ""}`}>{fmtMoney(b.capAfter)}</span>
                        </div>
                      </div>
                    )}
                    {!key && (
                      <p className="-mt-1 pb-1.5 pl-[2.75rem] text-[11px] text-muted-foreground">
                        Asks {fmtMoney(a.apy)} × {a.years} · {chance.toLowerCase()} to stay · {b.slot.label.toLowerCase()}
                      </p>
                    )}
                    <div className={`flex flex-wrap items-center gap-1.5 ${key ? "pt-2" : "pb-2 pl-[2.75rem]"}`}>
                      <RowBtn
                        onClick={() => {
                          setExt(false);
                          setTalk(p);
                        }}
                      >
                        {kind === "ufa" ? "Make an offer" : "Offer a deal"}
                      </RowBtn>
                      {tags.map((k) => (
                        <span key={k} className="inline-flex items-center">
                          <RowBtn quiet onClick={() => void tag(p, k)}>
                            {k === "F" ? (arcadeOn() ? "Franchise tag" : "Franchise") : k === "T" ? (arcadeOn() ? "Transition tag" : "Transition") : k === "R" ? "Tender" : "Keep at the minimum"} {fmtMoney(tagCost(save, p, k))}
                          </RowBtn>
                          {k === "T" ? <Hard w="nfl.transition" /> : k === "R" ? <Hard w="nfl.tender" /> : null}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {list.length === 0 && <p className="py-3 text-sm text-muted-foreground">No contracts are up this year. Continue when you're ready.</p>}
      </Section>

      {finals.length > 0 && (
        <Section title="Entering their last year">
          <p className="mb-1 text-xs text-muted-foreground">Extend them now, a year before they can leave, or pick up a first-rounder's <Hard w="nfl.fifth">fifth-year option</Hard>.</p>
          <div className="rb-list">
            {finals.map((p) => {
              const t = trendOf(p);
              return (
                <div key={p.id} className="flex items-center gap-1.5">
                  <div className="min-w-0 flex-1">
                    <PlayerRow
                      p={p}
                      team={team}
                      sub={
                        <>
                          Age {p.age} · {AGE_NOTE[agePhase(p)]}
                          {t.text ? ` · ${t.text.toLowerCase()}` : ""}
                        </>
                      }
                      right={<Plate v={p.ovr} />}
                      onClick={() => openPlayer(p.id)}
                    />
                  </div>
                  {canOption(save, p) && (
                    <RowBtn quiet onClick={() => act(update, (s) => exerciseOption(s, p.id), "Option picked up.")}>
                      {arcadeOn() ? "Pick up option" : "Option"} {fmtMoney(optionCost(save, p.p))}
                    </RowBtn>
                  )}
                  {off?.talks[p.id]?.done === "signed" ? (
                    <Flag tone="good">Extended</Flag>
                  ) : (
                    <RowBtn
                      onClick={() => {
                        setExt(true);
                        setTalk(p);
                      }}
                    >
                      Extend
                    </RowBtn>
                  )}
                </div>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Other teams' free agents" action={<span className="shrink-0 text-[11px] text-muted-foreground">If nobody re-signs them</span>}>
        <div className="rb-list">
          {market.map((p) => {
            const slot = slotOn(save, me, p);
            return <PlayerRow key={p.id} p={p} team={save.teams[p.t]} sub={`Age ${p.age} · ${fmtMoney(marketAsk(save, p).apy)} a year · ${slot.label.toLowerCase()} for you`} right={<Plate v={p.ovr} />} onClick={() => openPlayer(p.id)} />;
          })}
        </div>
      </Section>

      {talk && (
        <TermsSheet
          save={save}
          p={talk}
          mode={ext ? "extend" : "resign"}
          title={ext ? `Extend ${talk.n}` : `Re-sign ${talk.n}`}
          note={ext ? "The new years start after this season." : `${off?.talks[talk.id]?.pat ?? 3} tries before he walks if you lowball him.`}
          score={(o) => offerScore(save, talk, me, o, true)}
          bar={testsMarket(talk) && !ext ? 1.08 : 1}
          onClose={() => setTalk(null)}
          onSubmit={(o) => {
            let ok = false;
            update((s) => {
              const r = offerResign(s, talk.id, o);
              ok = r.ok;
              if (r.ok) celebrate({ tag: ext ? "Extended" : "Re-signed", title: talk.n, sub: `${fmtMoney(o.apy)} a year for ${o.years}`, tone: "gold" });
              else toast.error(r.why);
            });
            if (ok) setTalk(null);
          }}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- contract terms sheet

function TermsSheet({
  save,
  p,
  mode,
  title,
  note,
  score,
  bar,
  onSubmit,
  onClose,
  initial,
}: {
  save: RebuildSave;
  p: Player;
  /** resign = his old deal is gone; extend = new years start next year; sign = a player from outside. */
  mode: "resign" | "extend" | "sign";
  title: string;
  note?: string | undefined;
  score: (o: Terms) => number;
  bar: number;
  onSubmit: (o: Terms) => void;
  onClose: () => void;
  initial?: Terms | undefined;
}) {
  const ask = marketAsk(save, p);
  const base = initial ?? defaultTerms(ask);
  const [years, setYears] = useState(base.years);
  const [apy, setApy] = useState(base.apy);
  const [gtdPct, setGtdPct] = useState(Math.round((base.gtd / Math.max(1, base.apy * base.years)) * 100));
  const step = Math.max(100, Math.round((ask.apy * 0.05) / 50) * 50);
  const terms: Terms = { years, apy, gtd: Math.round((apy * years * gtdPct) / 100) };
  const s = score(terms);
  const meter = interest(s, bar);
  const me = save.team;
  const sheet = capSheetNow(save, me);
  const next = capOutlook(save, me)[1];
  // What paying this does to your room: this cap year (an extension starts next year), and the year after.
  const nowAfter = mode === "extend" ? sheet.space : sheet.space - apy;
  const nextAfter = next ? next.space - (mode === "extend" || years >= 2 ? apy : 0) : null;
  const b = mode === "sign" ? null : keepBrief(save, p, apy);
  const slot = slotOn(save, me, p);
  const fit = schemeFit(save, me, p);
  const vsAsk = Math.round(((apy - ask.apy) / Math.max(1, ask.apy)) * 100);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="ps-terms max-h-[94dvh] w-full overflow-y-auto border-t-2 border-[var(--tm-ink)] bg-background p-3 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5">
          <Plate v={p.ovr} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-xl leading-none">{title}</div>
            <div className="mt-1 text-xs text-muted-foreground">
              {p.p} · age {p.age}, {AGE_NOTE[agePhase(p)]} · {slot.label.toLowerCase()}
              {fit && fit.f ? ` · ${fit.label.toLowerCase()}` : ""}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center bg-surface">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          He asks {fmtMoney(ask.apy)} a year for {ask.years} {ask.years === 1 ? "year" : "years"}, {Math.round(ask.gtd * 100)}% guaranteed.{b ? ` ${b.read}` : ""}
        </p>

        <div className="mt-3 space-y-3.5">
          <div>
            <div className="mb-1 text-xs font-semibold text-muted-foreground">Years</div>
            <div className="grid grid-cols-5 gap-px border border-border bg-border">
              {[1, 2, 3, 4, 5].map((y) => (
                <button key={y} type="button" aria-pressed={years === y} onClick={() => setYears(y)} className={`h-10 text-sm font-semibold ${years === y ? "bg-foreground text-background" : "bg-background text-muted-foreground"}`}>
                  {y}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-muted-foreground">
              <span>Per year</span>
              <span className={vsAsk < 0 ? "text-destructive" : vsAsk > 0 ? "text-success" : ""}>{vsAsk === 0 ? "At his ask" : `${Math.abs(vsAsk)}% ${vsAsk > 0 ? "over" : "under"} his ask`}</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setApy((v) => Math.max(885, v - step))} className="flex h-11 w-11 items-center justify-center border border-border" aria-label="Lower the offer">
                <Minus className="h-4 w-4" />
              </button>
              <div className="rb-num flex-1 text-center text-[2.4rem]">{fmtMoney(apy)}</div>
              <button type="button" onClick={() => setApy((v) => v + step)} className="flex h-11 w-11 items-center justify-center border border-border" aria-label="Raise the offer">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-muted-foreground">
              <span>Guaranteed</span>
              <span>
                {gtdPct}% · {fmtMoney(terms.gtd)} of {fmtMoney(apy * years)}
              </span>
            </div>
            <input type="range" min={0} max={100} step={5} value={gtdPct} onChange={(e) => setGtdPct(Number(e.target.value))} aria-label="Share of the deal that is guaranteed" className="w-full accent-[var(--primary)]" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <span className="text-muted-foreground">His interest</span>
              <span className={meter >= 80 ? "text-success" : ""}>{meter >= 80 ? "He'd sign this" : meter >= 55 ? "Close" : meter >= 30 ? "Not there yet" : "Not interested"}</span>
            </div>
            <div className="relative h-2.5 bg-surface-2">
              <div className="h-full transition-[width]" style={{ width: `${Math.max(4, meter)}%`, background: meter >= 80 ? "var(--success)" : meter >= 55 ? "var(--primary)" : "var(--muted-foreground)" }} />
              <i className="absolute -top-0.5 h-3.5 w-0.5 bg-foreground" style={{ left: "80%" }} aria-hidden />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 border-t border-border/70 pt-2">
            <div>
              <div className="text-[11px] font-semibold text-muted-foreground">{sheet.year} space after</div>
              <div className={`rb-num mt-0.5 text-2xl ${nowAfter < 0 ? "text-destructive" : ""}`}>{fmtMoney(nowAfter)}</div>
              <div className="text-[11px] text-muted-foreground">{mode === "extend" ? "No change this year" : `Now ${fmtMoney(sheet.space)}`}</div>
            </div>
            {nextAfter != null && next && (
              <div>
                <div className="text-[11px] font-semibold text-muted-foreground">{next.season} space after</div>
                <div className={`rb-num mt-0.5 text-2xl ${nextAfter < 0 ? "text-destructive" : ""}`}>{fmtMoney(nextAfter)}</div>
                <div className="text-[11px] text-muted-foreground">Now {fmtMoney(next.space)}, before re-signings</div>
              </div>
            )}
          </div>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
          <Cta onClick={() => onSubmit(terms)}>Send the offer</Cta>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- combine

function CombineCard({ save, goTab, openPlayer }: Props) {
  const withComb = save.prospects.filter((p) => p.pr?.comb);
  const fast = [...withComb].sort((a, b) => (a.pr?.comb?.f ?? 9) - (b.pr?.comb?.f ?? 9)).slice(0, 5);
  const strong = [...withComb].sort((a, b) => (b.pr?.comb?.b ?? 0) - (a.pr?.comb?.b ?? 0)).slice(0, 3);
  const rooms = useMemo(() => leagueRooms(save)[save.team], [save, stampOf(save)]);
  const needs = rooms ? teamNeeds(rooms, 3) : [];
  const atNeed = [...save.prospects].filter((p) => needs.some((n) => n.pos === p.p)).sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)).slice(0, 5);
  return (
    <>
      <Section title="The combine is done">
        <p className="text-sm text-muted-foreground">Every prospect's 40, bench, vertical and 3-cone are in, and your scouts learned a little about everyone.</p>
        <StatStrip className="mt-3" cells={[{ label: "Scouting points", value: save.scout.pts, sub: "To spend before the draft", tone: save.scout.pts > 0 ? "gold" : undefined }, { label: "On your board", value: save.scout.star.length }, { label: "In the class", value: save.prospects.length }]} />
        <Cta className="mt-3" onClick={() => goTab("draft")}>
          Open the draft board
        </Cta>
      </Section>
      {atNeed.length > 0 && (
        <Section title="Best at your needs" action={<span className="shrink-0 text-[11px] text-muted-foreground">{needs.map((n) => n.pos).join(", ")}</span>}>
          <div className="rb-list">
            {atNeed.map((p) => (
              <ProspectLine key={p.id} p={p} onOpen={() => openPlayer(p.id)} right={<span className="text-xs text-muted-foreground">Board #{p.pr?.rk}</span>} />
            ))}
          </div>
        </Section>
      )}
      <Section title="Fastest 40s">
        <div className="rb-list">
          {fast.map((p) => (
            <ProspectLine key={p.id} p={p} onOpen={() => openPlayer(p.id)} right={<span className="rb-num text-lg">{p.pr?.comb?.f.toFixed(2)}</span>} />
          ))}
        </div>
      </Section>
      <Section title="Most bench reps">
        <div className="rb-list">
          {strong.map((p) => (
            <ProspectLine key={p.id} p={p} onOpen={() => openPlayer(p.id)} right={<span className="rb-num text-lg">{p.pr?.comb?.b}</span>} />
          ))}
        </div>
      </Section>
    </>
  );
}

/** A prospect on a list: only what's known (never his true rating). */
function ProspectLine({ p, onOpen, right }: { p: Player; onOpen: () => void; right?: ReactNode }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-2.5 py-2 text-left active:bg-surface-2/60">
      <span className="rb-pos">{p.p}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{p.n}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {p.col} · potential <span className="ps-whole">{potRangeText(p)}</span>
        </span>
      </span>
      {right}
    </button>
  );
}

// ---------------------------------------------------------------- free agency

function FreeAgencyCard({ save, update, work, busy, openPlayer }: Props) {
  const fa = save.off?.fa;
  const me = save.team;
  const [pos, setPos] = useState<Pos | "all" | "need">("all");
  const [offer, setOffer] = useState<Player | null>(null);
  const [q, setQ] = useState("");
  const rooms = useMemo(() => leagueRooms(save)[me], [save, me, stampOf(save)]);
  const needs = rooms ? teamNeeds(rooms, 4) : [];
  const needPos = needs.map((n) => n.pos);
  const list = useMemo(() => marketList(save).filter((p) => pos === "all" || (pos === "need" ? needPos.includes(p.p) : p.p === pos)), [save, pos, save.updated, fa?.round]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!fa) return null;
  // (A name typed looks through everybody, whatever position is picked.)
  const shown = searching(q) ? byName(marketList(save), q) : list;
  const mine = fa.offers.filter((o) => o.t === me);
  const lastRound = fa.signed.filter((s) => s.r === fa.round - 1);
  const done = faDone(save);
  const sheets = save.off?.sheets ?? [];
  const total = FA_ROUNDS + FA_LATE;
  const label = fa.round <= FA_ROUNDS ? `Round ${fa.round} of ${FA_ROUNDS}` : fa.round <= total ? `Slower week ${fa.round - FA_ROUNDS} of ${FA_LATE}` : "Free agency is over";
  const recap = done ? faRecap(save) : null;
  const sheet = capSheetNow(save, me);
  const out = mine.reduce((s, o) => s + o.apy, 0);
  const max = rosterMax(save);
  /** Other teams with an offer in for him: that's who you're bidding against. */
  const rivals = (id: string) => fa.offers.filter((o) => o.id === id && o.t !== me);
  return (
    <>
      <Section title={<Hard w="nfl.cap" now={`You have ${fmtMoney(sheet.space)} to spend in ${sheet.year}.`}>Free agency</Hard>} action={<span className="shrink-0 text-xs font-semibold">{label}</span>}>
        {/* Eight rounds of the opening rush, then two slower weeks. */}
        <div className="flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={Math.min(fa.round, total)} aria-label={label}>
          {Array.from({ length: total }, (_, k) => (
            <i key={k} className="h-1.5 flex-1" style={{ transform: "skewX(-18deg)", background: k + 1 < fa.round ? "var(--tm-ink)" : k + 1 === fa.round ? "var(--primary)" : "var(--surface-2)", opacity: k + 1 < fa.round ? 0.55 : k >= FA_ROUNDS ? 0.7 : 1 }} />
          ))}
        </div>
        <StatStrip
          className="mt-3"
          cells={[
            { label: `${sheet.year} cap space`, value: fmtMoney(sheet.space), tone: sheet.space < 0 ? "bad" : undefined, sub: out ? `${fmtMoney(sheet.space - out)} if every offer lands` : undefined },
            { label: "Your offers out", value: mine.length, sub: out ? `${fmtMoney(out)} a year` : "None" },
            { label: "Roster", value: `${sheet.active}/${max}` },
          ]}
        />
        <p className="mt-2 text-xs text-muted-foreground">Each round you place offers, then every team does, then players decide. Stars sign early. Wait and prices drop, but you risk losing them.</p>
        {!done && (
          <Cta className="mt-3" disabled={!!busy || sheets.length > 0} onClick={() => work("fa", (s) => nextFaRound(s))}>
            {busy === "fa" ? "Teams are bidding…" : fa.round <= FA_ROUNDS ? `Play round ${fa.round}` : "Play the next week"}
          </Cta>
        )}
        {arcadeOn() && !done && sheets.length === 0 && (
          <div className="mt-3">
            <Cta disabled={!!busy} onClick={() => work("fa", (s) => aideFa(s))}>
              Let my assistant do this
            </Cta>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Your assistant bids for you and plays free agency out. You can change any signing.</p>
          </div>
        )}
        {arcadeOn() && save.off?.aideFa && (
          <div className="mt-3">
            <div className="text-sm font-semibold">{save.off.aideFa.length ? "What your assistant did" : "Your assistant signed nobody."}</div>
            <ul>
              {[...save.off.aideFa]
                .sort((a, b) => b.apy - a.apy)
                .map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 border-b border-border py-2">
                    <span className="min-w-0 text-[13px] leading-snug">
                      Signed {r.n}: {r.years} yr, {fmtMoney(r.apy)} a year.
                    </span>
                    <RowBtn quiet label={`Change: ${r.n}`} onClick={() => update((s) => undoAideFa(s, r.id))}>
                      Change
                    </RowBtn>
                  </li>
                ))}
            </ul>
            <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">Change puts him back on the market and leaves you a last week to bid.</p>
            {save.off.aideFaNote && <p className="mt-1 text-[13px] font-semibold leading-snug">{save.off.aideFaNote}</p>}
          </div>
        )}
        {sheets.length > 0 && <p className="mt-2 text-xs text-warning">Answer the offer {sheets.length === 1 ? "sheet" : "sheets"} first.</p>}
      </Section>

      {sheets.map((sh) => {
        const p = pName(save, sh.id);
        if (!p) return null;
        const b = keepBrief(save, p, sh.apy);
        return (
          <Section key={sh.id} title={<Hard w="nfl.sheet">Offer sheet</Hard>}>
            <div className="rb-board px-3 py-2.5">
              <PlayerRow p={p} team={save.teams[me]} sub={`Age ${p.age} · ${AGE_NOTE[agePhase(p)]}`} right={<Plate v={p.ovr} />} onClick={() => openPlayer(p.id)} />
              <p className="border-t border-border/70 pt-2 text-sm">
                The <span className="font-semibold">{save.teams[sh.t]?.n}</span> signed him to an offer: {sh.years} {sh.years === 1 ? "year" : "years"} at {fmtMoney(sh.apy)} a year. Match it to keep him
                {sh.comp ? `, or let him go and get their ${sh.comp === 2 ? "2nd" : "1st"}-round pick` : ", or let him go"}.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {b.read} Matching leaves you {fmtMoney(b.capAfter)} of {sheet.year} space.
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <RowBtn onClick={() => act(update, (s) => answerSheet(s, sh.id, true), "Matched.")}>Match the offer</RowBtn>
                <RowBtn quiet onClick={() => act(update, (s) => answerSheet(s, sh.id, false), "Let him go.")}>
                  Let him go
                </RowBtn>
              </div>
            </div>
          </Section>
        );
      })}

      {recap && (
        <Section title="Free agency recap">
          <p className="text-sm">
            You made <span className="font-semibold">{recap.teams.find((x) => x.t === me)?.signed ?? 0} signings</span> and ranked <span className="font-semibold">{ordinal(recap.teams.findIndex((x) => x.t === me) + 1)} of {save.teams.length}</span> for talent added.
          </p>
          <div className="mt-3 text-[11px] font-semibold text-muted-foreground">Biggest contracts</div>
          <div className="rb-list text-sm">
            {recap.biggest.slice(0, 5).map((b) => (
              <div key={b.id} className="flex items-center gap-2 py-1.5">
                <TeamMark team={save.teams[b.t]} size={20} />
                <span className="min-w-0 flex-1 truncate">{pName(save, b.id)?.n}</span>
                <span className="rb-num text-base">{fmtMoney(b.total)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-[11px] font-semibold text-muted-foreground">Best bargains</div>
          <div className="rb-list text-sm">
            {recap.bargains.slice(0, 4).map((b) => (
              <div key={b.id} className="flex items-center gap-2 py-1.5">
                <TeamMark team={save.teams[b.t]} size={20} />
                <span className="min-w-0 flex-1 truncate">{pName(save, b.id)?.n}</span>
                <span className="text-xs font-semibold text-success">{fmtMoney(b.value)} under value</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {mine.length > 0 && (
        <Section title="Your offers">
          <div className="rb-list">
            {mine.map((o) => {
              const p = pName(save, o.id);
              if (!p) return null;
              const lead = leadingOffer(save, o.id);
              const ch = userChance(save, o.id) ?? 0;
              const others = rivals(o.id).length;
              return (
                <div key={o.id} className="py-1">
                  <div className="flex items-center gap-1.5">
                    <div className="min-w-0 flex-1">
                      <PlayerRow
                        p={p}
                        sub={
                          <>
                            You: {fmtMoney(o.apy)} × {o.years}
                            {others ? ` · ${others} other ${others === 1 ? "team" : "teams"} bidding` : " · no other bids yet"}
                          </>
                        }
                        right={<Plate v={p.ovr} />}
                        onClick={() => openPlayer(p.id)}
                      />
                    </div>
                    <RowBtn quiet onClick={() => setOffer(p)}>
                      Raise
                    </RowBtn>
                    <button type="button" onClick={() => update((s) => pullOffer(s, o.id))} aria-label={`Pull your offer to ${p.n}`} className="flex h-10 w-8 shrink-0 items-center justify-center text-muted-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {/* Your chance of landing him this round. */}
                  <div className="flex items-center gap-2 pb-1.5 pl-[2.75rem]">
                    <span className="h-1.5 flex-1 bg-surface-2">
                      <i className="block h-full" style={{ width: `${Math.max(3, ch)}%`, background: ch >= 60 ? "var(--success)" : ch >= 30 ? "var(--primary)" : "var(--destructive)" }} />
                    </span>
                    <span className={`w-[7.2rem] shrink-0 text-right text-[11px] font-semibold ${ch >= 60 ? "text-success" : ch >= 30 ? "" : "text-destructive"}`}>
                      {ch}% {lead && lead.t !== me ? `· ${save.teams[lead.t]?.ab} leads` : lead ? "· you lead" : ""}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {lastRound.length > 0 && (
        <Section title={`Signed last ${fa.round - 1 > FA_ROUNDS ? "week" : "round"}`}>
          <div className="rb-list text-sm">
            {lastRound
              .sort((a, b) => b.apy - a.apy)
              .slice(0, 10)
              .map((s) => (
                <div key={s.id} className={`flex items-center gap-2 py-1.5 ${s.t === me ? "rb-edge -ml-3 pl-3 font-semibold" : ""}`}>
                  <TeamMark team={save.teams[s.t]} size={20} />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-semibold">{pName(save, s.id)?.n}</span> <span className="text-muted-foreground">{pName(save, s.id)?.p}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {fmtMoney(s.apy)} × {s.years}
                  </span>
                </div>
              ))}
          </div>
        </Section>
      )}

      {!done && (
        <Section title="On the market" action={<span className="shrink-0 text-[11px] text-muted-foreground">{shown.length} players</span>}>
          {needs.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">You're short at</span>
              {needs.map((n) => (
                <button key={n.pos} type="button" onClick={() => setPos(n.pos)}>
                  <Flag tone={n.need === "hole" ? "bad" : "gold"}>{`${n.pos} · ${n.need === "set" ? ordinal(n.rank) : NEED_LABEL[n.need].toLowerCase()}`}</Flag>
                </button>
              ))}
            </div>
          )}
          <NameSearch className="mb-2" value={q} onChange={setQ} />
          <Chips className="ps-more" value={pos} onChange={setPos} options={[{ v: "all", label: "All" }, ...(needPos.length ? [{ v: "need" as const, label: "Your needs" }] : []), ...POSITIONS.map((k) => ({ v: k, label: k }))]} />
          <div className="rb-list">
            {shown.slice(0, 60).map((p) => {
              const a = marketAsk(save, p);
              const lead = leadingOffer(save, p.id);
              const have = mine.some((o) => o.id === p.id);
              const others = rivals(p.id).length;
              const slot = slotOn(save, me, p);
              const fit = schemeFit(save, me, p);
              return (
                <div key={p.id} className="flex items-center gap-1.5">
                  <div className="min-w-0 flex-1">
                    <PlayerRow
                      p={p}
                      tone={needPos.includes(p.p) ? "gold" : undefined}
                      sub={
                        <>
                          <span className="ps-wrap block truncate">
                            Age {p.age} · asks {fmtMoney(a.apy)} × {a.years}
                            {others ? ` · ${others} ${others === 1 ? "team" : "teams"} in${lead && lead.t !== me ? `, ${save.teams[lead.t]?.ab} leads` : ""}` : " · no bids"}
                          </span>
                          <span className={`ps-wrap block truncate ${slot.starter ? "font-semibold text-foreground" : ""}`}>
                            {slot.label}
                            {slot.bumps ? `, over ${lastName(slot.bumps.n)} (${slot.bumps.ovr})` : ""}
                            {fit && fit.f >= 1 ? ` · ${fit.label.toLowerCase()}` : fit && fit.f <= -2 ? " · poor scheme fit" : ""}
                          </span>
                        </>
                      }
                      right={<Plate v={p.ovr} />}
                      onClick={() => openPlayer(p.id)}
                    />
                  </div>
                  <RowBtn quiet={have} onClick={() => setOffer(p)}>
                    {have ? "Edit" : "Offer"}
                  </RowBtn>
                </div>
              );
            })}
          </div>
          {shown.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{searching(q) ? "Nobody unsigned by that name." : "Nobody left at this position."}</p>}
        </Section>
      )}

      {offer && (
        <TermsSheet
          save={save}
          p={offer}
          mode="sign"
          title={`Offer ${offer.n}`}
          note={`He picks the best offer on money, guarantees and years, with a pull toward contenders for veterans. ${rivals(offer.id).length ? `${rivals(offer.id).length} other ${rivals(offer.id).length === 1 ? "team has" : "teams have"} an offer in.` : "Nobody else has an offer in yet."} Your open offers count against your cap space.`}
          score={(o) => offerScore(save, offer, me, o)}
          bar={1 - 0.03 * (fa.round - 1)}
          initial={(() => {
            const o = fa.offers.find((x) => x.t === me && x.id === offer.id);
            return o ? { apy: o.apy, years: o.years, gtd: o.gtd } : undefined;
          })()}
          onClose={() => setOffer(null)}
          onSubmit={(o) => {
            if (act(update, (s) => placeOffer(s, offer.id, o), "Offer in.")) setOffer(null);
          }}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- draft / undrafted / cut-down

function DraftStageCard({ save, goTab }: Props) {
  const d = save.draft;
  const done = d ? d.on >= d.slots.length : false;
  const mine = d?.slots.filter((s) => s.own === save.team) ?? [];
  const left = mine.filter((s) => !s.id);
  const grade = done ? classGrades(save, arcadeOn()).find((g) => g.t === save.team) : undefined;
  const rooms = useMemo(() => leagueRooms(save)[save.team], [save, stampOf(save)]);
  const needs = rooms ? teamNeeds(rooms, 4) : [];
  const on = d?.slots[d.on];
  const nextMine = left[0];
  const away = nextMine && on ? nextMine.n - on.n : null;
  return (
    <Section title={done ? "The draft is done" : "The draft"}>
      {done ? (
        <div className="flex items-end gap-3">
          <div className="rb-num text-[3.4rem] text-primary">{grade?.grade ?? "—"}</div>
          <div className="pb-1.5">
            <div className="font-display text-xl leading-none">Your class grade</div>
            <div className="mt-1 text-xs text-muted-foreground">{mine.length} picks made</div>
          </div>
        </div>
      ) : (
        <>
          <StatStrip
            cells={[
              { label: "On the clock", value: on ? `#${on.n}` : "—", sub: on ? (on.own === save.team ? "Your pick" : save.teams[on.own]?.nick) : undefined, tone: on?.own === save.team ? "gold" : undefined },
              { label: "Your next pick", value: nextMine ? `#${nextMine.n}` : "—", sub: nextMine ? (away === 0 ? "Now" : `Round ${nextMine.r} · ${away} away`) : "None left" },
              { label: "Picks left", value: left.length },
            ]}
          />
          {needs.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">You need</span>
              {needs.map((n) => (
                <Flag key={n.pos} tone={n.need === "hole" ? "bad" : "gold"}>{`${n.pos} · ${n.need === "set" ? ordinal(n.rank) : NEED_LABEL[n.need].toLowerCase()}`}</Flag>
              ))}
            </div>
          )}
        </>
      )}
      <Cta className="mt-3" onClick={() => goTab("draft")}>
        {done ? "See the draft results" : "Go to the draft room"}
      </Cta>
    </Section>
  );
}

function UdfaCard({ save, update, openPlayer }: Props) {
  const [pos, setPos] = useState<Pos | "all" | "need">("all");
  const rooms = useMemo(() => leagueRooms(save)[save.team], [save, stampOf(save)]);
  const needPos = rooms ? teamNeeds(rooms, 4).map((n) => n.pos) : [];
  const left = [...save.prospects]
    .filter((p) => pos === "all" || (pos === "need" ? needPos.includes(p.p) : p.p === pos))
    .sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999))
    .slice(0, 40);
  const used = save.off?.udfa ?? 0;
  const sheet = capSheetNow(save, save.team);
  const picks = arcadeOn() ? (save.draft?.slots.filter((s) => s.own === save.team && s.id) ?? []) : [];
  return (
    <>
    {picks.length > 0 && (
      <Section title="Your draft picks">
        <DraftClass save={save} />
      </Section>
    )}
    <Section title="Undrafted free agents" action={<span className="shrink-0 text-xs font-semibold tabular-nums">{used}/{UDFA_LIMIT} signed</span>}>
      <p className="text-xs text-muted-foreground">
        Sign undrafted rookies to three-year minimum deals before the other teams do. Roster {sheet.active}/{rosterMax(save)}.
      </p>
      <Chips className="ps-more mt-2" value={pos} onChange={setPos} options={[{ v: "all", label: "All" }, ...(needPos.length ? [{ v: "need" as const, label: "Your needs" }] : []), ...POSITIONS.map((k) => ({ v: k, label: k }))]} />
      <div className="rb-list">
        {left.map((p) => (
          <div key={p.id} className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2.5 py-2 text-left active:bg-surface-2/60">
                <span className="rb-pos" data-tone={needPos.includes(p.p) ? "gold" : undefined}>
                  {p.p}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.n}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.col} · board #{p.pr?.rk} · potential <span className="ps-whole">{potRangeText(p)}</span>
                  </span>
                </span>
                <span className="text-right text-[10px] leading-tight text-muted-foreground">
                  About
                  <span className="rb-num block text-lg text-foreground">{guessOvr(p)}</span>
                </span>
              </button>
            </div>
            <RowBtn disabled={used >= UDFA_LIMIT} onClick={() => act(update, (s) => signUdfa(s, p.id), `Signed ${p.n}.`)}>
              Sign
            </RowBtn>
          </div>
        ))}
      </div>
      {left.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nobody left at this position.</p>}
    </Section>
    </>
  );
}

function CutdownCard({ save, update, openPlayer }: Props) {
  const me = save.team;
  const team = save.teams[me];
  const sheet = capSheetNow(save, me);
  const roster = rosterOf(save, me);
  const keep = keepers(roster);
  const bubble = roster
    .filter((p) => p.st === "act")
    .sort((a, b) => Number(keep.has(a.id)) - Number(keep.has(b.id)) || a.ovr - b.ovr)
    .slice(0, 40);
  const over = sheet.active - 53;
  // New look: a single cut gets no box, an Undo line for a few seconds instead.
  const cut = (p: Player) => {
    let r: ReturnType<typeof cutWithUndo> | undefined;
    update((s) => void (r = cutWithUndo(s, p.id)));
    const done = r as ReturnType<typeof cutWithUndo> | undefined;
    if (!done) return;
    if (!done.ok) return void toast.error(done.why);
    toast.success(`Released ${p.n}.${done.note ? ` ${done.note}` : ""}`, { duration: 6000, action: { label: "Undo", onClick: () => update((s) => void (done.undo(s) || toast.error("Too late to undo that."))) } });
  };
  return (
    <Section title="Cut-down day">
      <StatStrip
        cells={[
          { label: "Active roster", value: `${sheet.active}/53`, tone: over > 0 ? "bad" : "good", sub: over > 0 ? `Cut ${over} more` : "You're set" },
          { label: "Practice squad", value: `${sheet.ps}/${PS_MAX}` },
          { label: `${sheet.year} cap space`, value: fmtMoney(sheet.space), tone: sheet.space < 0 ? "bad" : undefined },
        ]}
      />
      <p className="mt-2 text-xs text-muted-foreground">Players with two seasons or fewer can go straight to the <Hard w="nfl.ps" now={`Yours has ${sheet.ps} of ${PS_MAX}.`}>practice squad</Hard>. “Likely cut” marks the ones a typical front office would let go.</p>
      <Ghost className="mt-2 w-full" icon={Sparkles} onClick={async () => {
        // (Who it would cut is found on a copy first, so the question can name them.)
        let gone: string[] = [];
        if (arcadeOn() && (over > 0 || sheet.space < 0)) {
          const copy = structuredClone(save);
          autoCutdown(copy);
          gone = roster.filter((p) => copy.players.find((x) => x.id === p.id)?.t !== me).map((p) => lastName(p.n));
        }
        if (gone.length && !(await sure(() => cutAsk(gone), "Cut them", "Cuts to 53 and fills the practice squad. It can't be undone."))) return;
        act(update, (s) => autoCutdown(s), "Done.");
      }}>
        {sheet.space < 0 ? "Get me under the cap" : arcadeOn() && over <= 0 ? "Fill the practice squad for me" : "Cut to 53 for me"}
      </Ghost>
      <div className="ps-names rb-list mt-2">
        {bubble.map((p) => (
          <div key={p.id} className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              <PlayerRow
                p={p}
                team={team}
                tag={!keep.has(p.id) ? <Flag tone="bad">Likely cut</Flag> : null}
                sub={`Age ${p.age} · ${slotOn(save, me, p).label}`}
                right={<Plate v={p.ovr} />}
                onClick={() => openPlayer(p.id)}
              />
            </div>
            {p.exp <= 2 && p.ovr <= PS_TOP && (
              <RowBtn quiet label={`Move ${p.n} to the practice squad`} onClick={() => act(update, (s) => moveToPracticeSquad(s, p.id), `${p.n} to the practice squad.`)}>
                PS
              </RowBtn>
            )}
            <RowBtn danger onClick={() => (arcadeOn() ? cut(p) : void act(update, (s) => releasePlayer(s, p.id), `Released ${p.n}.`))}>
              Cut
            </RowBtn>
          </div>
        ))}
      </div>
    </Section>
  );
}
