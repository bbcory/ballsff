/** Rebuild MLB — one player: what he is, what he may become, what he costs, and every move you can make with him. */
import { useState } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { celebrate } from "../ui";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { contractText, HIT_KEY, HIT_LABEL, lineText, optionText, PIT_KEY, PIT_LABEL, seasonText, serviceText, talentEra, talentSlash, veloText, ageOf } from "@/lib/rebuild/mlb/view";
import { fmtMoney, payrollOf, surplusValue } from "@/lib/rebuild/mlb/money";
import { extend, extensionAsk } from "@/lib/rebuild/mlb/offseason";
import { lateAsk, signNow } from "@/lib/rebuild/mlb/flow";
import { promise, promiseFor, PROMISE_TEXT, trustOf, TRUST_WORD } from "@/lib/rebuild/mlb/people";
import { activateIL, canOption, designate, getPlayer, optionDown, placeOnIL, recall, release, selectContract } from "@/lib/rebuild/mlb/roster";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import { arrivalOf, ARRIVAL_LABEL, cardOf, CARD_GAMES, CARD_INFO, ceilingRead, CONF_LABEL, hasBigStage, proofOf, TRAIT_NOTE, traitRead, traitText } from "@/lib/rebuild/mlb/traits";
import { isPitcherPos, LEVEL_NAME, type MPlayer } from "@/lib/rebuild/mlb/types";
import { act, type Update } from "./use-mlb-save";
import { Chips, Face, Flag, Ghost, Plate, RatingBar, Rule, Section, Sheet, StatRow } from "./mlb-ui";

export const ceilText = (save: MlbSave, p: MPlayer) => {
  const c = ceilingRead(save.seed, save.season, p, save.settings.difficulty === "sandbox");
  return c.exact ? String(c.lo) : `${c.lo}–${c.hi}`;
};

export function PlayerSheet({ save, id, onClose, update, goTrade, goAgents }: { save: MlbSave; id: string | undefined; onClose: () => void; update: Update; goTrade: (deal: string) => void; goAgents: () => void }) {
  const p = getPlayer(save, id);
  const team = p ? save.teams[p.t] : undefined;
  return (
    <Sheet open={!!id} onClose={onClose} title={p?.n ?? "Player"} team={team ?? save.teams[save.team]}>
      {p ? <Body key={p.id} save={save} p={p} update={update} goTrade={goTrade} goAgents={goAgents} onClose={onClose} /> : <p className="py-10 text-center text-sm text-muted-foreground">He's no longer in the league.</p>}
    </Sheet>
  );
}

function Body({ save, p, update, goTrade, goAgents, onClose }: { save: MlbSave; p: MPlayer; update: Update; goTrade: (deal: string) => void; goAgents: () => void; onClose: () => void }) {
  const mine = p.t === save.team;
  const team = save.teams[p.t];
  const pit = isPitcherPos(p.p);
  const sandbox = save.settings.difficulty === "sandbox";
  const read = traitRead(save.seed, save.season, p, sandbox);
  const card = cardOf(p);
  const slash = talentSlash(save, p);
  const now = seasonText(save, p);
  const where = p.t === -3 ? "Draft prospect" : p.t === -1 ? "Free agent" : p.dfa != null ? "Designated for assignment" : p.inj?.il ? `${p.inj.il}-day injured list` : p.lv === 0 ? "Active roster" : `${LEVEL_NAME[p.lv]}${p.r40 ? ", on the 40-man" : ""}`;
  return (
    <>
      <div className="flex items-start gap-3">
        <Face p={p} team={team} size={84} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold leading-snug">{[p.p, ...(p.ps ?? [])].join(", ")} · Age {ageOf(save, p)}</div>
          <div className="text-xs leading-snug text-muted-foreground">
            Bats {p.b === "S" ? "both" : p.b === "L" ? "left" : "right"}, throws {p.th === "L" ? "left" : "right"} · {Math.floor(p.ht / 12)}'{p.ht % 12}" {p.wt} lb{p.from ? ` · ${p.from}` : ""}
          </div>
          <div className="mt-1 text-xs font-semibold">{team ? `${team.n} · ` : ""}{where}</div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {p.inj && <Flag tone="bad">{p.inj.n}, {p.inj.d > 0 ? `${p.inj.d} days` : "healthy"}</Flag>}
            {p.td && <Flag tone="bad">Wants a trade</Flag>}
            {p.r5from != null && <><Flag tone="gold">Rule 5 pick</Flag><Hard w="mlb.rule5" /></>}
            {p.rk && p.lv === 0 && <Flag>Rookie</Flag>}
            {p.c?.nt === 1 && <><Flag>No-trade clause</Flag><Hard w="mlb.ntc" /></>}
          </div>
        </div>
        <div className="shrink-0 text-center">
          <Plate v={p.ovr} size="xl" />
          <div className="mt-1 text-[10px] font-semibold text-muted-foreground">Overall</div>
        </div>
      </div>

      {(now || slash || p.pt) && (
        <Section title={now ? `${save.season}` : "What his ratings say"}>
          {now && <div className="mb-num text-[1.45rem] leading-tight">{now}</div>}
          {slash && !pit && (
            <p className="mt-1 text-xs text-muted-foreground">
              His ratings say <b className="tabular-nums text-foreground">{slash.avg}/{slash.obp}/{slash.slg}</b> against average big-league pitching.
            </p>
          )}
          {pit && p.pt && (
            <p className="mt-1 text-xs text-muted-foreground">
              His ratings say a <b className="tabular-nums text-foreground">{talentEra(save, p)}</b> ERA against average big-league hitters.
            </p>
          )}
        </Section>
      )}

      <Section title="Tools" action={<span className="text-[11px] text-muted-foreground">Line = big-league average</span>}>
        {!pit && p.h && HIT_LABEL.map((l, i) => <RatingBar key={l} label={l} v={p.h![i] as number} />)}
        {p.pt && (pit || p.ovr >= 60) && (
          <>
            {!pit && <div className="mt-3 text-xs font-semibold">On the mound</div>}
            {PIT_LABEL.map((l, i) => <RatingBar key={l} label={l} v={p.pt![i] as number} right={i === 5 ? <span className="text-sm">{veloText(p.pt![5])}</span> : undefined} />)}
          </>
        )}
      </Section>

      <Section title="Development">
        <StatRow
          cells={[
            { label: "Ceiling", v: ceilText(save, p), sub: CONF_LABEL[read.conf] },
            { label: "Trait", v: <span className="text-[1.15rem]">{read.tier == null ? "?" : traitText(read).replace("Reads as ", "")}</span>, sub: read.conf === "known" ? "Confirmed" : "Best guess so far" },
            { label: "Clock", v: <span className="text-[1.15rem]">{read.conf === "known" || read.conf === "strong" ? ARRIVAL_LABEL[arrivalOf(save.seed, p)] : "?"}</span>, sub: "When he peaks" },
          ]}
        />
        {read.tier != null && read.conf === "known" && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{TRAIT_NOTE[read.tier]}</p>}
        {card && (
          <div className="mb-box mt-3 p-3">
            <div className="text-[11px] font-semibold text-primary">Calling Card</div>
            <div className="font-display text-lg leading-tight">{CARD_INFO[card].name}</div>
            <p className="text-xs text-muted-foreground">{CARD_INFO[card].note}</p>
            {hasBigStage(p) && <p className="mt-1 text-xs font-semibold">Big Stage: he has shown he can do it in October.</p>}
          </div>
        )}
        {!card && read.conf === "known" && (read.tier === 2 || read.tier === 3) && <p className="mt-2 text-xs text-muted-foreground">{Math.round(proofOf(p))} of {CARD_GAMES[read.tier]} big-league games toward his Calling Card.</p>}
        {mine && <Focus save={save} p={p} update={update} />}
      </Section>

      {p.t !== -3 && (
        <Section title="Contract">
          <div className="text-sm font-semibold">{contractText(save, p)}</div>
          {p.c?.k === "deal" && p.c.y.length > 0 && (
            <div className="mt-2 flex gap-1 overflow-x-auto [scrollbar-width:none]" data-no-swipe-back>
              {p.c.y.map((v, i) => ({ y: p.c!.s + i, v })).filter((x) => x.y >= save.season).map((x) => (
                <span key={x.y} className="min-w-[4.2rem] shrink-0 border border-border px-2 py-1 text-center">
                  <span className="block text-[10px] text-muted-foreground">{x.y}</span>
                  <span className="mb-num text-sm">{fmtMoney(x.v)}</span>
                </span>
              ))}
              {p.c.o?.map((o) => (
                <span key={o.y} className="min-w-[4.2rem] shrink-0 border border-dashed border-border px-2 py-1 text-center">
                  <span className="block text-[10px] text-muted-foreground">{o.y} {o.k}</span>
                  <span className="mb-num text-sm">{fmtMoney(o.sal)}</span>
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{p.r40 || p.sv > 0 ? `${serviceText(save, p)}.` : "He isn't on the 40-man yet, so his big-league clock hasn't started."}{p.r40 ? ` ${optionText(p, save.season)}.` : ""}{p.r40 || p.sv > 0 ? <Hard w="mlb.service" now={`${p.n}: ${serviceText(save, p)}.`} /> : null}</p>
          {p.t >= 0 && <p className="mt-1 text-xs text-muted-foreground">Trade value: <b className="text-foreground">{fmtMoney(surplusValue(save, p))}</b> (what he should produce, less what he's paid).</p>}
        </Section>
      )}

      {mine && p.r40 && (
        <Section title="Trust" action={<span className={`text-xs font-semibold ${trustOf(p) < 30 ? "text-destructive" : trustOf(p) >= 75 ? "text-success" : ""}`}>{TRUST_WORD(trustOf(p))}</span>}>
          <div className="h-1.5 bg-surface-2"><div className="h-full" style={{ width: `${trustOf(p)}%`, background: trustOf(p) < 30 ? "var(--destructive)" : "var(--tm-ink)" }} /></div>
          {p.pm?.y === save.season && <p className="mt-2 text-xs">You promised him: <b>{PROMISE_TEXT[p.pm.k].toLowerCase()}</b>.</p>}
          {promiseFor(save, p) && (
            <>
              <Ghost className="mt-3 w-full" onClick={() => { const k = promiseFor(save, p); if (k) { update((s) => { const q = getPlayer(s, p.id); if (q) promise(s, q, k); }); toast.success("Promise made. He'll hold you to it."); } }}>
                Promise: {PROMISE_TEXT[promiseFor(save, p)!].toLowerCase()}
              </Ghost>
              <Rule>A promise helps today. Break it and he loses more trust than he gained, and free agents hear about it.</Rule>
            </>
          )}
        </Section>
      )}

      {p.yrs && p.yrs.length > 0 && (
        <Section title="Past seasons">
          <div className="mb-list">
            {[...p.yrs].reverse().map((y, i) => (
              <div key={i} className="grid grid-cols-[2.6rem_4.6rem_minmax(0,1fr)] gap-2 py-1.5 text-xs">
                <span className="mb-num text-sm">{y.y}</span>
                <span className="text-muted-foreground">{y.lv === 0 ? y.tm : LEVEL_NAME[y.lv]}</span>
                <span className="tabular-nums">{lineText(y.b, y.p)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Moves save={save} p={p} update={update} goTrade={goTrade} goAgents={goAgents} onClose={onClose} />
    </>
  );
}

function Focus({ save, p, update }: { save: MlbSave; p: MPlayer; update: Update }) {
  if (save.phase !== "winter" && save.phase !== "season") return null;
  if (ageOf(save, p) >= 30) return null;
  const pit = isPitcherPos(p.p);
  const keys: string[] = pit ? [...PIT_KEY].slice(0, 5) : [...HIT_KEY];
  const labels: readonly string[] = pit ? PIT_LABEL : HIT_LABEL;
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-xs font-semibold">What he works on this winter</div>
      <Chips value={p.foc ?? ""} onChange={(v) => update((s) => { const q = getPlayer(s, p.id); if (q) { if (q.foc === v) delete q.foc; else q.foc = v; } })} options={keys.map((k, i) => ({ v: k, label: labels[i] as string }))} />
      <p className="mt-1 text-[11px] text-muted-foreground">Works about six times in ten. Growth shows up after the season.</p>
    </div>
  );
}

function Moves({ save, p, update, goTrade, goAgents, onClose }: { save: MlbSave; p: MPlayer; update: Update; goTrade: (deal: string) => void; goAgents: () => void; onClose: () => void }) {
  const [ext, setExt] = useState(false);
  const mine = p.t === save.team;
  const on = (fn: (s: MlbSave, q: MPlayer) => { ok: boolean; why?: string }, done: string) => act(update, (s) => { const q = getPlayer(s, p.id); return q ? fn(s, q) : { ok: false }; }, done);
  if (p.t === -1) {
    const open = save.phase === "winter" && save.stage === "fa";
    if (open) return <Section title="Sign him"><Ghost className="w-full" onClick={goAgents}>Make an offer in Free agents</Ghost></Section>;
    if (save.phase === "post" || save.phase === "over" || (save.phase === "winter" && ["start", "rule5", "lottery", "recap", "growth", "options", "protect"].includes(save.stage))) return <Rule>He can be signed once free agency opens.</Rule>;
    const ask = lateAsk(save, p);
    return (
      <Section title="Sign him">
        <p className="mb-2 text-sm">He'll take one year at <b>{fmtMoney(ask)}</b>. You have {fmtMoney(Math.max(0, payrollOf(save, save.team).room))} left in the budget.</p>
        <Ghost className="w-full" onClick={() => { if (act(update, (s) => signNow(s, p.id), `${p.n} signed.`)) celebrate({ tag: "Signed", title: p.n, sub: `One year, ${fmtMoney(ask)}` }); }}>Sign for one year</Ghost>
      </Section>
    );
  }
  if (p.t === -3) return null;
  if (!mine)
    return (
      <Section title="Get him">
        <Ghost className="w-full" onClick={() => goTrade(`${p.t}||${p.id}|0`)}>Open a trade for him</Ghost>
      </Section>
    );
  const ask = ext ? extensionAsk(save, p) : null;
  const playing = save.phase === "season" || save.phase === "winter";
  return (
    <Section title="Moves">
      {arcadeOn() && playing && p.r40 && p.lv === 0 && p.opt <= 0 && p.optY !== save.season ? <p className="mb-2 text-xs leading-snug text-muted-foreground">Sending him down now means other clubs may take him.<Hard w="mlb.waivers" /></p> : null}
      <div className="grid grid-cols-2 gap-2">
        {p.inj?.il ? <Ghost onClick={() => on((s, q) => activateIL(s, q), `${p.n} is back.`)}>Activate from the injured list</Ghost> : null}
        {p.inj && !p.inj.il && p.r40 ? <Ghost onClick={() => on((s, q) => placeOnIL(s, q), `${p.n} is on the injured list.`)}>Put on the injured list</Ghost> : null}
        {p.inj && p.inj.il !== 60 && p.r40 && p.inj.d >= 30 ? <Ghost onClick={() => on((s, q) => placeOnIL(s, q, true), "60-day list. That opens a 40-man spot.")}>60-day injured list<Hard w="mlb.il" /></Ghost> : null}
        {playing && p.r40 && p.lv === 0 && !p.inj?.il ? <Ghost onClick={() => on((s, q) => optionDown(s, q), `${p.n} sent to Triple-A.`)}>Send to Triple-A<Hard w="mlb.options" now={`${p.n}: ${optionText(p, save.season).toLowerCase()}.`} /></Ghost> : null}
        {playing && p.r40 && p.lv > 0 && !p.inj?.il ? <Ghost onClick={() => on((s, q) => recall(s, q), `${p.n} is up.`)}>Call up</Ghost> : null}
        {playing && !p.r40 && p.dfa == null ? <Ghost onClick={() => on((s, q) => selectContract(s, q, s.phase === "season"), "Added to the 40-man roster.")}>{save.phase === "season" ? "Call up (joins the 40-man)" : "Add to the 40-man"}<Hard w="mlb.forty" /></Ghost> : null}
        <Ghost onClick={() => goTrade(`|${p.id}||0`)}>Trade him</Ghost>
        {p.r40 && p.p && save.phase !== "post" ? <Ghost onClick={() => setExt((v) => !v)}>Talk extension</Ghost> : null}
        {playing && p.r40 && !p.inj?.il ? (
          <Ghost
            onClick={async () => {
              const ok = await askConfirm({ title: arcadeOn() ? `Take ${p.n} off the roster?` : `Designate ${p.n}?`, description: "He comes off the 40-man now. You have seven days to trade him, then he goes on waivers and any club can claim him.", confirmLabel: arcadeOn() ? "Take him off" : "Designate", destructive: true });
              if (ok) on((s, q) => designate(s, q), `${p.n} designated for assignment.`);
            }}
          >
            {arcadeOn() ? "Take him off the roster" : "Designate for assignment"}
            <Hard w="mlb.dfa" />
          </Ghost>
        ) : null}
        {playing ? (
          <Ghost
            onClick={async () => {
              const ok = await askConfirm({ title: `Release ${p.n}?`, description: p.c?.k === "deal" ? "He becomes a free agent and you still owe everything left on his deal." : "He becomes a free agent.", confirmLabel: "Release", destructive: true });
              if (!ok) return;
              update((s) => { const q = getPlayer(s, p.id); if (q) release(s, q); });
              toast.success(`${p.n} released.`);
              onClose();
            }}
          >
            Release
          </Ghost>
        ) : null}
      </div>
      {!canOption(save, p).ok && p.r40 && p.lv === 0 && <Rule>{canOption(save, p).why}</Rule>}
      {ask && <ExtendBox save={save} p={p} ask={ask} update={update} onDone={() => setExt(false)} />}
    </Section>
  );
}

function ExtendBox({ save, p, ask, update, onDone }: { save: MlbSave; p: MPlayer; ask: { years: number; aav: number }; update: Update; onDone: () => void }) {
  const [years, setYears] = useState(ask.years);
  return (
    <div className="mb-box mt-3 p-3">
      <div className="text-sm font-semibold">{p.n} wants {ask.years} years at {fmtMoney(ask.aav)} a year</div>
      <p className="mt-1 text-xs text-muted-foreground">That's {fmtMoney(ask.years * ask.aav)} guaranteed. It buys out his arbitration years and the start of free agency.</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Ghost onClick={() => setYears((y) => Math.max(2, y - 1))} className="w-12">–</Ghost>
        <span className="text-center"><span className="mb-num text-2xl">{years}</span> <span className="text-sm">years, {fmtMoney(ask.aav)} a year</span></span>
        <Ghost onClick={() => setYears((y) => Math.min(ask.years + 2, y + 1))} className="w-12">+</Ghost>
      </div>
      <Ghost className="mt-3 w-full !border-foreground !bg-foreground text-background" onClick={() => { if (act(update, (s) => extend(s, p.id, { years, aav: ask.aav }), "Extension signed.")) { celebrate({ tag: "Extended", title: p.n, sub: `${years} years, ${fmtMoney(years * ask.aav)}` }); onDone(); } }}>
        Offer it
      </Ghost>
      {save.phase === "season" && <Rule>He finishes this season at his current pay. The new deal starts next year.</Rule>}
    </div>
  );
}
