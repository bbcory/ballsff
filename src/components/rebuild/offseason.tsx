/**
 * Rebuild — the offseason on the Hub: a stage timeline, one card per stage,
 * the contract talks sheet and the free-agency rush. Rules live in
 * lib/rebuild/offseason.ts, market.ts, draft.ts and progress.ts.
 */
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronRight, Minus, Plus, Sparkles, X } from "lucide-react";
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
import { capSheet, releasePlayer } from "@/lib/rebuild/office";
import { advanceOffseason, autoCutdown, beginOffseason, blocker, keepers, moveToPracticeSquad } from "@/lib/rebuild/offseason";
import { POSITIONS } from "@/lib/rebuild/positions";
import { guessOvr, potRangeText } from "@/lib/rebuild/prospects";
import { rosterOf, STAGE_LABEL, STAGES, type RebuildSave, type Stage } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import { act } from "./office-tab";
import { lastName, Ovr, Panel, TeamMark } from "./kit";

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

/** Shown on the Hub once the Super Bowl is played. */
export function StartOffseason({ save, work, busy }: { save: RebuildSave; work: Work; busy: string | null }) {
  return (
    <Panel title="The offseason">
      <p className="text-sm text-muted-foreground">Retirements, progression, re-signing, free agency, the draft and cut-down day, one step at a time. Your {save.season} season is saved to the league history.</p>
      <button
        type="button"
        disabled={!!busy}
        onClick={() =>
          work("off", (s) => {
            beginOffseason(s);
          })
        }
        className="mt-3 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        Start the offseason
      </button>
    </Panel>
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
      <Timeline stage={off.stage} season={save.season} />
      {off.stage === "recap" && <RecapCard {...props} />}
      {off.stage === "retire" && <RetireCard {...props} />}
      {off.stage === "progress" && <ProgressCard {...props} />}
      {off.stage === "resign" && <ResignCard {...props} />}
      {off.stage === "combine" && <CombineCard {...props} />}
      {off.stage === "fa" && <FreeAgencyCard {...props} />}
      {off.stage === "draft" && <DraftStageCard {...props} />}
      {off.stage === "udfa" && <UdfaCard {...props} />}
      {off.stage === "cutdown" && <CutdownCard {...props} />}
      <div className="sticky bottom-[calc(4.25rem+var(--safe-bottom,0px))] z-10 rounded-2xl border border-border bg-background/95 p-2 backdrop-blur">
        {stop && <p className="px-1 pb-2 text-xs text-muted-foreground">{stop}</p>}
        <button
          type="button"
          disabled={!!busy || !!stop}
          onClick={() =>
            work("advance", (s) => {
              const r = advanceOffseason(s);
              if (!r.ok) toast.error(r.why);
              else if (r.note) toast.success(r.note);
            })
          }
          className="flex h-11 w-full items-center justify-center gap-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          {busy === "advance" ? "Working…" : label}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function Timeline({ stage, season }: { stage: Stage; season: number }) {
  const i = STAGES.indexOf(stage);
  return (
    <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" data-no-pull>
      {STAGES.map((s, k) => (
        <span key={s} className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${k === i ? "bg-primary text-primary-foreground" : k < i ? "bg-surface-2 text-muted-foreground line-through" : "border border-border text-muted-foreground"}`}>
          {STAGE_LABEL[s]}
        </span>
      ))}
      <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{season > 0 ? `${stage === "recap" || stage === "retire" || stage === "progress" ? season + 1 : season} season` : "Season"}</span>
    </div>
  );
}

const pName = (save: RebuildSave, id: string) => save.players.find((p) => p.id === id);

function Row({ p, save, right, onOpen }: { p: Player; save: RebuildSave; right?: ReactNode; onOpen: () => void }) {
  return (
    <div className="flex items-center gap-2.5 py-2">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <Ovr v={p.ovr} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{p.n}</div>
          <div className="truncate text-xs text-muted-foreground">
            {p.p} · Age {p.age}
            {p.t >= 0 && p.t !== save.team ? ` · ${save.teams[p.t]?.ab}` : ""}
          </div>
        </div>
      </button>
      {right}
    </div>
  );
}

// ---------------------------------------------------------------- recap / retirements / progression

function RecapCard({ save }: Props) {
  const last = save.history[save.history.length - 1];
  if (!last) return null;
  const me = last.rows.find((r) => r.t === save.team);
  const finish = ["Missed the playoffs", "Lost in the wild card round", "Lost in the divisional round", "Lost in the conference championship", "Lost the Super Bowl", "Won the Super Bowl"][last.finish[save.team] ?? 0];
  const top = [...last.rows].sort((a, b) => b.w - a.w || b.pf - b.pa - (a.pf - a.pa)).slice(0, 6);
  return (
    <Panel title={`${last.s} season recap`}>
      {last.champ != null && (
        <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
          <TeamMark team={save.teams[last.champ]} size={40} />
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground">Champions</div>
            <div className="font-display text-lg">{save.teams[last.champ]?.n}</div>
          </div>
        </div>
      )}
      <p className="mt-3 text-sm">
        <span className="font-semibold">{save.teams[save.team]?.nick}:</span> {me ? `${me.w}-${me.l}${me.ties ? `-${me.ties}` : ""}` : ""}, {finish?.toLowerCase()}.
      </p>
      <div className="mt-2 space-y-1 text-sm">
        {top.map((r) => (
          <div key={r.t} className="flex items-center gap-2">
            <TeamMark team={save.teams[r.t]} size={22} />
            <span className="flex-1 truncate">{save.teams[r.t]?.n}</span>
            <span className="tabular-nums text-muted-foreground">
              {r.w}-{r.l}
              {r.ties ? `-${r.ties}` : ""}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function RetireCard({ save }: Props) {
  const list = save.off?.retired ?? [];
  const mine = list.filter((r) => r.t === save.team);
  const notable = list.filter((r) => r.best >= 84).sort((a, b) => b.best - a.best).slice(0, 12);
  return (
    <Panel title={`${list.length} players retired`}>
      {mine.length > 0 && (
        <>
          <div className="text-xs font-semibold uppercase text-muted-foreground">Yours</div>
          <div className="mb-2 mt-1 space-y-1 text-sm">
            {mine.map((r) => (
              <div key={r.id}>
                <span className="font-semibold">{r.n}</span> · {r.p}, age {r.age}, {r.exp} seasons (best {r.best})
              </div>
            ))}
          </div>
        </>
      )}
      <div className="text-xs font-semibold uppercase text-muted-foreground">Around the league</div>
      <div className="mt-1 space-y-1 text-sm">
        {notable.map((r) => (
          <div key={r.id} className="flex items-center gap-2">
            <TeamMark team={save.teams[r.t]} size={20} />
            <span className="flex-1 truncate">
              <span className="font-semibold">{r.n}</span> · {r.p}, {r.age}
            </span>
            <span className="text-xs text-muted-foreground">best {r.best}</span>
          </div>
        ))}
        {notable.length === 0 && <p className="text-muted-foreground">No big names this year.</p>}
      </div>
    </Panel>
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
  return (
    <>
      <Panel title="Progression">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Mini label="Biggest riser" v={best ? `${lastName(pName(save, best.id)?.n ?? "")} +${best.to - best.from}` : "—"} />
          <Mini label="Biggest drop" v={worst && worst.to < worst.from ? `${lastName(pName(save, worst.id)?.n ?? "")} ${worst.to - worst.from}` : "—"} />
          <Mini label="Breakouts" v={String(breakouts)} />
        </div>
        <div className="-mx-3 mt-2 divide-y divide-border/60">
          {(all ? mine : mine.slice(0, 14)).map((c) => {
            const p = pName(save, c.id);
            if (!p) return null;
            const d = c.to - c.from;
            return (
              <button key={c.id} type="button" onClick={() => openPlayer(c.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left">
                <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{c.from}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground" />
                <Ovr v={c.to} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  <span className="font-semibold">{p.n}</span> <span className="text-muted-foreground">· {p.p}, {p.age}</span>
                </span>
                {c.tag === "breakout" && <Tag tone="good">Breakout</Tag>}
                {c.tag === "slump" && <Tag tone="bad">Slump</Tag>}
                {c.dev === "up" && <Tag tone="good">Dev ↑</Tag>}
                <span className={`w-8 text-right text-sm font-semibold tabular-nums ${d > 0 ? "text-success" : d < 0 ? "text-destructive" : "text-muted-foreground"}`}>{d > 0 ? `+${d}` : d}</span>
              </button>
            );
          })}
        </div>
        {mine.length > 14 && (
          <button type="button" onClick={() => setAll(!all)} className="mt-2 w-full text-center text-xs font-semibold text-primary">
            {all ? "Show fewer" : `Show all ${mine.length}`}
          </button>
        )}
      </Panel>
      <Panel title="Around the league">
        <div className="space-y-1 text-sm">
          {league.slice(0, 5).map((c) => (
            <ChangeLine key={c.id} save={save} c={c} />
          ))}
          <div className="my-1 border-t border-border" />
          {league
            .slice(-5)
            .reverse()
            .map((c) => (
              <ChangeLine key={c.id} save={save} c={c} />
            ))}
        </div>
      </Panel>
    </>
  );
}

function ChangeLine({ save, c }: { save: RebuildSave; c: { id: string; t: number; from: number; to: number } }) {
  const p = pName(save, c.id);
  const d = c.to - c.from;
  return (
    <div className="flex items-center gap-2">
      <TeamMark team={save.teams[c.t]} size={20} />
      <span className="flex-1 truncate">
        <span className="font-semibold">{p?.n}</span> · {p?.p}
      </span>
      <span className="tabular-nums text-muted-foreground">
        {c.from} → {c.to}
      </span>
      <span className={`w-8 text-right font-semibold tabular-nums ${d > 0 ? "text-success" : "text-destructive"}`}>{d > 0 ? `+${d}` : d}</span>
    </div>
  );
}

function Mini({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-2">
      <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold">{v}</div>
    </div>
  );
}

function Tag({ tone, children }: { tone: "good" | "bad" | "plain"; children: ReactNode }) {
  const c = tone === "good" ? "bg-success/15 text-success" : tone === "bad" ? "bg-destructive/15 text-destructive" : "bg-surface-2 text-muted-foreground";
  return <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${c}`}>{children}</span>;
}

// ---------------------------------------------------------------- re-sign window

function ResignCard({ save, update, openPlayer }: Props) {
  const me = save.team;
  const off = save.off;
  const [talk, setTalk] = useState<Player | null>(null);
  const [ext, setExt] = useState(false);
  const sheet = capSheet(save, me);
  const list = expiring(save, me);
  const finals = finalYear(save, me).filter((p) => p.ovr >= 70 || canOption(save, p));
  const market = save.players
    .filter((p) => p.t >= 0 && p.t !== me && p.k && lastSeason(p.k) < save.season)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 12);
  const tagUsed = off?.tags[String(me)];
  return (
    <>
      <Panel title="Re-sign window" action={<span className="text-xs font-semibold tabular-nums">Space {fmtMoney(sheet.space)}</span>}>
        <p className="text-xs text-muted-foreground">Contracts that ended are up. Re-sign who you want to keep, tag one star, or let them go to free agency. Anyone unsigned when you continue becomes a free agent.</p>
        <div className="-mx-3 mt-2 divide-y divide-border/60 px-3">
          {list.map((p) => {
            const a = marketAsk(save, p);
            const kind = resignKind(p);
            const done = off?.talks[p.id]?.done;
            return (
              <div key={p.id} className="py-1">
                <Row
                  p={p}
                  save={save}
                  onOpen={() => openPlayer(p.id)}
                  right={
                    done === "signed" ? (
                      <Tag tone="good">Signed</Tag>
                    ) : done === "walked" ? (
                      <Tag tone="bad">Walked</Tag>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setExt(false);
                          setTalk(p);
                        }}
                        className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
                      >
                        Talk
                      </button>
                    )
                  }
                />
                {!done && (
                  <div className="-mt-1 flex flex-wrap items-center gap-1.5 pb-1 pl-9 text-[11px]">
                    <span className="text-muted-foreground">
                      {kind === "ufa" ? "Free agent" : kind === "rfa" ? "Restricted" : "Exclusive rights"} · asks {fmtMoney(a.apy)} × {a.years} · {resignChance(save, p)}
                      {testsMarket(p) ? " · wants to test the market" : ""}
                    </span>
                    {(kind === "ufa" ? (p.ovr >= 76 ? (["F", "T"] as TagKind[]) : []) : kind === "rfa" ? (p.ovr >= 76 ? (["R", "F"] as TagKind[]) : (["R"] as TagKind[])) : (["E"] as TagKind[])).map((k) =>
                      (k === "F" || k === "T") && tagUsed ? null : (
                        <button key={k} type="button" onClick={() => act(update, (s) => applyTag(s, p.id, k), `${p.n} tagged.`)} className="rounded-full border border-border px-2 py-0.5 font-semibold">
                          {k === "F" ? "Franchise" : k === "T" ? "Transition" : k === "R" ? "Tender" : "Keep (min.)"} {fmtMoney(tagCost(save, p, k))}
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {list.length === 0 && <p className="py-3 text-sm text-muted-foreground">No contracts are up this year.</p>}
        </div>
      </Panel>

      {finals.length > 0 && (
        <Panel title="Extensions">
          <p className="text-xs text-muted-foreground">These players are entering the last year of their deals. Extend them now or pick up a first-rounder's fifth-year option.</p>
          <div className="-mx-3 divide-y divide-border/60 px-3">
            {finals.map((p) => (
              <Row
                key={p.id}
                p={p}
                save={save}
                onOpen={() => openPlayer(p.id)}
                right={
                  <div className="flex gap-1.5">
                    {canOption(save, p) && (
                      <button type="button" onClick={() => act(update, (s) => exerciseOption(s, p.id), "Option picked up.")} className="h-8 rounded-lg border border-border px-2 text-xs font-semibold">
                        Option {fmtMoney(optionCost(save, p.p))}
                      </button>
                    )}
                    {off?.talks[p.id]?.done === "signed" ? (
                      <Tag tone="good">Extended</Tag>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setExt(true);
                          setTalk(p);
                        }}
                        className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
                      >
                        Extend
                      </button>
                    )}
                  </div>
                }
              />
            ))}
          </div>
        </Panel>
      )}

      <Panel title="Top free agents if nobody re-signs">
        <div className="-mx-3 divide-y divide-border/60 px-3">
          {market.map((p) => (
            <Row key={p.id} p={p} save={save} onOpen={() => openPlayer(p.id)} right={<span className="text-xs tabular-nums text-muted-foreground">{fmtMoney(marketAsk(save, p).apy)}/yr</span>} />
          ))}
        </div>
      </Panel>

      {talk && (
        <TermsSheet
          save={save}
          p={talk}
          title={ext ? `Extend ${talk.n}` : `Re-sign ${talk.n}`}
          note={ext ? "New years start after this season." : `${off?.talks[talk.id]?.pat ?? 3} tries before he walks if you lowball him.`}
          score={(o) => offerScore(save, talk, me, o, true)}
          bar={testsMarket(talk) && !ext ? 1.08 : 1}
          onClose={() => setTalk(null)}
          onSubmit={(o) => {
            let ok = false;
            update((s) => {
              const r = offerResign(s, talk.id, o);
              ok = r.ok;
              if (r.ok) toast.success(r.note ?? "Signed.");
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

function TermsSheet({ save, p, title, note, score, bar, onSubmit, onClose, initial }: { save: RebuildSave; p: Player; title: string; note?: string | undefined; score: (o: Terms) => number; bar: number; onSubmit: (o: Terms) => void; onClose: () => void; initial?: Terms | undefined }) {
  const ask = marketAsk(save, p);
  const base = initial ?? defaultTerms(ask);
  const [years, setYears] = useState(base.years);
  const [apy, setApy] = useState(base.apy);
  const [gtdPct, setGtdPct] = useState(Math.round((base.gtd / Math.max(1, base.apy * base.years)) * 100));
  const step = Math.max(100, Math.round(ask.apy * 0.05 / 50) * 50);
  const terms: Terms = { years, apy, gtd: Math.round((apy * years * gtdPct) / 100) };
  const s = score(terms);
  const meter = interest(s, bar);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <Ovr v={p.ovr} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-lg">{title}</div>
            <div className="text-xs text-muted-foreground">
              {p.p} · Age {p.age} · asks {fmtMoney(ask.apy)} a year for {ask.years} {ask.years === 1 ? "year" : "years"}, {Math.round(ask.gtd * 100)}% guaranteed
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-muted-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 space-y-4">
          <div>
            <div className="mb-1 text-xs font-semibold text-muted-foreground">Years</div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((y) => (
                <button key={y} type="button" onClick={() => setYears(y)} className={`h-10 rounded-lg text-sm font-semibold ${years === y ? "bg-primary text-primary-foreground" : "border border-border"}`}>
                  {y}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold text-muted-foreground">Per year</div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setApy((v) => Math.max(885, v - step))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-border" aria-label="Less">
                <Minus className="h-4 w-4" />
              </button>
              <div className="flex-1 text-center font-display text-2xl tabular-nums">{fmtMoney(apy)}</div>
              <button type="button" onClick={() => setApy((v) => v + step)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-border" aria-label="More">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-muted-foreground">
              <span>Guaranteed</span>
              <span>
                {gtdPct}% · {fmtMoney(terms.gtd)}
              </span>
            </div>
            <input type="range" min={0} max={100} step={5} value={gtdPct} onChange={(e) => setGtdPct(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <span className="text-muted-foreground">His interest</span>
              <span>{meter >= 80 ? "He'd sign this" : meter >= 55 ? "Close" : meter >= 30 ? "Not there yet" : "Not interested"}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
              <div className={`h-full rounded-full transition-all ${meter >= 80 ? "bg-success" : meter >= 55 ? "bg-primary" : "bg-muted-foreground"}`} style={{ width: `${Math.max(4, meter)}%` }} />
            </div>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Total {fmtMoney(apy * years)}</span>
            <span>Cap space now {fmtMoney(capSheet(save, save.team).space)}</span>
          </div>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
          <button type="button" onClick={() => onSubmit(terms)} className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
            Send offer
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- combine

function CombineCard({ save, goTab, openPlayer }: Props) {
  const fast = [...save.prospects].filter((p) => p.pr?.comb).sort((a, b) => (a.pr?.comb?.f ?? 9) - (b.pr?.comb?.f ?? 9)).slice(0, 6);
  return (
    <Panel title="The combine is done">
      <p className="text-sm text-muted-foreground">Every prospect's 40, bench, vertical and 3-cone are in, and your scouts learned a little about everyone. Spend your scouting points before the draft.</p>
      <div className="mt-2 space-y-1 text-sm">
        <div className="text-xs font-semibold uppercase text-muted-foreground">Fastest 40s</div>
        {fast.map((p) => (
          <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 text-left">
            <span className="flex-1 truncate">
              <span className="font-semibold">{p.n}</span> · {p.p}, {p.col}
            </span>
            <span className="font-semibold tabular-nums">{p.pr?.comb?.f.toFixed(2)}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => goTab("draft")} className="mt-3 h-10 w-full rounded-xl border border-border text-sm font-semibold">
        Open the draft board · {save.scout.pts} scouting points
      </button>
    </Panel>
  );
}

// ---------------------------------------------------------------- free agency

function FreeAgencyCard({ save, update, work, busy, openPlayer }: Props) {
  const fa = save.off?.fa;
  const me = save.team;
  const [pos, setPos] = useState<Pos | "all">("all");
  const [offer, setOffer] = useState<Player | null>(null);
  const list = useMemo(() => marketList(save).filter((p) => pos === "all" || p.p === pos), [save, pos, save.updated, fa?.round]);
  if (!fa) return null;
  const mine = fa.offers.filter((o) => o.t === me);
  const lastRound = fa.signed.filter((s) => s.r === fa.round - 1);
  const done = faDone(save);
  const sheets = save.off?.sheets ?? [];
  const label = fa.round <= FA_ROUNDS ? `Round ${fa.round} of ${FA_ROUNDS}` : fa.round <= FA_ROUNDS + FA_LATE ? `Slower week ${fa.round - FA_ROUNDS} of ${FA_LATE}` : "Free agency is over";
  const recap = done ? faRecap(save) : null;
  return (
    <>
      <Panel title="Free agency" action={<span className="text-xs font-semibold">{label}</span>}>
        <p className="text-xs text-muted-foreground">
          Each round you place offers, then every team does, then players decide. Stars sign early; wait and prices drop but you risk losing them. Space {fmtMoney(capSheet(save, me).space)} · roster {capSheet(save, me).active}/90.
        </p>
        {!done && (
          <button type="button" disabled={!!busy || sheets.length > 0} onClick={() => work("fa", (s) => nextFaRound(s))} className="mt-3 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40">
            {busy === "fa" ? "Teams are bidding…" : fa.round <= FA_ROUNDS ? `Play round ${fa.round}` : "Next week"}
          </button>
        )}
        {sheets.length > 0 && <p className="mt-2 text-xs text-destructive">Answer the offer sheets below first.</p>}
      </Panel>

      {sheets.map((sh) => {
        const p = pName(save, sh.id);
        if (!p) return null;
        return (
          <Panel key={sh.id} title="Offer sheet">
            <p className="text-sm">
              The <span className="font-semibold">{save.teams[sh.t]?.n}</span> signed {p.n} to an offer: {sh.years} yr, {fmtMoney(sh.apy)}/yr. Match it to keep him{sh.comp ? `, or let him go and get their ${sh.comp === 2 ? "2nd" : "1st"}-round pick` : ""}.
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => act(update, (s) => answerSheet(s, sh.id, true), "Matched.")} className="h-10 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                Match
              </button>
              <button type="button" onClick={() => act(update, (s) => answerSheet(s, sh.id, false), "Let him go.")} className="h-10 rounded-xl border border-border text-sm font-semibold">
                Let him go
              </button>
            </div>
          </Panel>
        );
      })}

      {recap && (
        <Panel title="Free agency recap">
          <div className="text-xs font-semibold uppercase text-muted-foreground">Biggest contracts</div>
          <div className="mb-2 mt-1 space-y-1 text-sm">
            {recap.biggest.slice(0, 5).map((b) => (
              <div key={b.id} className="flex items-center gap-2">
                <TeamMark team={save.teams[b.t]} size={20} />
                <span className="flex-1 truncate">{pName(save, b.id)?.n}</span>
                <span className="tabular-nums text-muted-foreground">{fmtMoney(b.total)}</span>
              </div>
            ))}
          </div>
          <div className="text-xs font-semibold uppercase text-muted-foreground">Best bargains</div>
          <div className="mb-2 mt-1 space-y-1 text-sm">
            {recap.bargains.slice(0, 4).map((b) => (
              <div key={b.id} className="flex items-center gap-2">
                <TeamMark team={save.teams[b.t]} size={20} />
                <span className="flex-1 truncate">{pName(save, b.id)?.n}</span>
                <span className="tabular-nums text-success">{fmtMoney(b.value)} under value</span>
              </div>
            ))}
          </div>
          <div className="text-xs text-muted-foreground">
            Your offseason: {recap.teams.find((x) => x.t === me)?.signed ?? 0} signings, ranked #{recap.teams.findIndex((x) => x.t === me) + 1} of 32 for talent added.
          </div>
        </Panel>
      )}

      {mine.length > 0 && (
        <Panel title="Your offers">
          <div className="-mx-3 divide-y divide-border/60 px-3">
            {mine.map((o) => {
              const p = pName(save, o.id);
              if (!p) return null;
              const lead = leadingOffer(save, o.id);
              const ch = userChance(save, o.id) ?? 0;
              return (
                <Row
                  key={o.id}
                  p={p}
                  save={save}
                  onOpen={() => openPlayer(p.id)}
                  right={
                    <div className="flex items-center gap-2">
                      <div className="text-right text-[11px] leading-tight">
                        <div className="font-semibold">
                          {fmtMoney(o.apy)} × {o.years}
                        </div>
                        <div className={ch >= 60 ? "text-success" : ch >= 30 ? "text-muted-foreground" : "text-destructive"}>
                          {ch}% {lead && lead.t !== me ? `· ${save.teams[lead.t]?.ab} leads` : ""}
                        </div>
                      </div>
                      <button type="button" onClick={() => setOffer(p)} className="h-8 rounded-lg border border-border px-2 text-xs font-semibold">
                        Raise
                      </button>
                      <button type="button" onClick={() => update((s) => pullOffer(s, o.id))} aria-label="Pull offer" className="rounded-full p-1 text-muted-foreground">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </Panel>
      )}

      {lastRound.length > 0 && (
        <Panel title={`Signed last ${fa.round - 1 > FA_ROUNDS ? "week" : "round"}`}>
          <div className="space-y-1 text-sm">
            {lastRound
              .sort((a, b) => b.apy - a.apy)
              .slice(0, 10)
              .map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <TeamMark team={save.teams[s.t]} size={20} />
                  <span className="flex-1 truncate">
                    <span className="font-semibold">{pName(save, s.id)?.n}</span> · {pName(save, s.id)?.p}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {fmtMoney(s.apy)} × {s.years}
                  </span>
                </div>
              ))}
          </div>
        </Panel>
      )}

      {!done && (
        <Panel title="Available">
          <div className="-mx-3 mb-1 flex gap-1.5 overflow-x-auto px-3 pb-1" data-no-pull>
            {(["all", ...POSITIONS] as (Pos | "all")[]).map((k) => (
              <button key={k} type="button" onClick={() => setPos(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${pos === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                {k === "all" ? "All" : k}
              </button>
            ))}
          </div>
          <div className="-mx-3 divide-y divide-border/60 px-3">
            {list.slice(0, 60).map((p) => {
              const a = marketAsk(save, p);
              const lead = leadingOffer(save, p.id);
              const have = mine.some((o) => o.id === p.id);
              return (
                <Row
                  key={p.id}
                  p={p}
                  save={save}
                  onOpen={() => openPlayer(p.id)}
                  right={
                    <div className="flex items-center gap-2">
                      <div className="text-right text-[11px] leading-tight text-muted-foreground">
                        <div>
                          {fmtMoney(a.apy)} × {a.years}
                        </div>
                        {lead && <div>{save.teams[lead.t]?.ab} offered</div>}
                      </div>
                      <button type="button" onClick={() => setOffer(p)} className={`h-8 rounded-lg px-3 text-xs font-semibold ${have ? "border border-border" : "bg-primary text-primary-foreground"}`}>
                        {have ? "Edit" : "Offer"}
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </Panel>
      )}

      {offer && (
        <TermsSheet
          save={save}
          p={offer}
          title={`Offer ${offer.n}`}
          note="He picks the best offer on money, guarantees and years, with a pull toward contenders for veterans. Your open offers count against your cap space."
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
  const grade = done ? classGrades(save).find((g) => g.t === save.team) : undefined;
  return (
    <Panel title="The draft">
      {done ? (
        <p className="text-sm">
          Your class grade: <span className="font-display text-lg">{grade?.grade ?? "—"}</span> ({mine.length} picks).
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {d?.slots[d.on] ? `Pick ${d.slots[d.on]?.n} is on the clock.` : ""} You have {mine.filter((s) => !s.id).length} picks left.
        </p>
      )}
      <button type="button" onClick={() => goTab("draft")} className="mt-3 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
        {done ? "See the draft results" : "Go to the draft room"}
      </button>
    </Panel>
  );
}

function UdfaCard({ save, update, openPlayer }: Props) {
  const left = [...save.prospects].sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)).slice(0, 40);
  const used = save.off?.udfa ?? 0;
  return (
    <Panel title="Undrafted free agents" action={<span className="text-xs font-semibold">{used}/{UDFA_LIMIT} signed</span>}>
      <p className="text-xs text-muted-foreground">Sign undrafted rookies to three-year minimum deals before the other teams do. Roster {capSheet(save, save.team).active}/90.</p>
      <div className="-mx-3 mt-1 divide-y divide-border/60 px-3">
        {left.map((p) => (
          <div key={p.id} className="flex items-center gap-2.5 py-2">
            <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <span className="flex h-6 min-w-7 items-center justify-center rounded-md bg-surface-2 text-xs font-semibold tabular-nums">{guessOvr(p)}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{p.n}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {p.p} · {p.col} · board #{p.pr?.rk} · pot {potRangeText(p)}
                </div>
              </div>
            </button>
            <button type="button" disabled={used >= UDFA_LIMIT} onClick={() => act(update, (s) => signUdfa(s, p.id), `Signed ${p.n}.`)} className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-40">
              Sign
            </button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function CutdownCard({ save, update, openPlayer }: Props) {
  const me = save.team;
  const sheet = capSheet(save, me);
  const roster = rosterOf(save, me);
  const keep = keepers(roster);
  const bubble = roster
    .filter((p) => p.st === "act")
    .sort((a, b) => Number(keep.has(a.id)) - Number(keep.has(b.id)) || a.ovr - b.ovr)
    .slice(0, 40);
  const over = sheet.active - 53;
  return (
    <Panel title="Cut-down day" action={<span className={`text-xs font-semibold ${over > 0 ? "text-destructive" : "text-success"}`}>{sheet.active}/53 · PS {sheet.ps}/17</span>}>
      <p className="text-xs text-muted-foreground">
        {over > 0 ? `Cut ${over} more to reach 53.` : "You're at 53 or fewer."} Young players (2 seasons or fewer) can go straight to the practice squad. Players marked "cut" are the ones an AI team would let go.
      </p>
      <button type="button" onClick={() => act(update, (s) => autoCutdown(s), "Done.")} className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-semibold">
        <Sparkles className="h-4 w-4" /> Cut to 53 for me
      </button>
      <div className="-mx-3 mt-2 divide-y divide-border/60 px-3">
        {bubble.map((p) => (
          <Row
            key={p.id}
            p={p}
            save={save}
            onOpen={() => openPlayer(p.id)}
            right={
              <div className="flex items-center gap-1.5">
                {!keep.has(p.id) && <Tag tone="bad">cut</Tag>}
                {p.exp <= 2 && (
                  <button type="button" onClick={() => act(update, (s) => moveToPracticeSquad(s, p.id), `${p.n} to the practice squad.`)} className="h-8 rounded-lg border border-border px-2 text-xs font-semibold">
                    PS
                  </button>
                )}
                <button type="button" onClick={() => act(update, (s) => releasePlayer(s, p.id), `Released ${p.n}.`)} className="h-8 rounded-lg border border-destructive/50 px-2 text-xs font-semibold text-destructive">
                  Cut
                </button>
              </div>
            }
          />
        ))}
      </div>
    </Panel>
  );
}

