/** Rebuild MLB — the winter, one stop at a time: the rule in plain words, your choices, then move on. */
import { portionsOf } from "@/lib/rebuild/portions";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { celebrate } from "../ui";
import { fmtMoney, payrollOf, salaryIn } from "@/lib/rebuild/mlb/money";
import { advanceWinter, autoSpring, blocker, intlClass, intlLeft, rule5Pool, signIntlPlayer, simWinter, winterSteps, STAGE_NAME, STAGE_RULE, stageOf } from "@/lib/rebuild/mlb/offseason";
import { habitLines, hireManager } from "@/lib/rebuild/mlb/people";
import { activeList, fortyCount, getPlayer, orgOf } from "@/lib/rebuild/mlb/roster";
import { qualifyingOffer, RULES } from "@/lib/rebuild/mlb/rules";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import { teamMode } from "@/lib/rebuild/mlb/trade";
import { ageOf } from "@/lib/rebuild/mlb/view";
import { isPitcherPos, LEVEL_SHORT, type MPlayer } from "@/lib/rebuild/mlb/types";
import type { HomeProps } from "./mlb-home";
import { act } from "./use-mlb-save";
import { ceilText } from "./mlb-player";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Cta, Empty, Ghost, Lamps, Mark, Plate, PlayerRow, RowBtn, Rule, Section, StatRow } from "./mlb-ui";

export function WinterDesk(props: HomeProps) {
  const { save, work, busy } = props;
  const w = save.winter;
  const st = stageOf(save);
  if (!w) return null;
  const at = w.stages.indexOf(st);
  const next = w.stages[at + 1];
  const stop = blocker(save);
  const fa = st === "fa";
  const left = w.weeks - w.week;
  const move = () => work(st === "recap" ? "A year goes by…" : fa ? "The phones are ringing…" : st === "spring" ? "Opening the gates…" : "Working…", (s) => void advanceWinter(s));
  return (
    <>
      <Section title={STAGE_NAME[st]} action={<Lamps total={w.stages.length} at={at} />}>
        <p className="text-xs leading-relaxed text-muted-foreground">{STAGE_RULE[st]}</p>
      </Section>
      <div className="mt-3">
        <Cta disabled={!!busy || !!stop} onClick={move} sub={stop ?? (fa ? `Week ${w.week + 1} of ${w.weeks}. Clubs bid, players choose.` : next ? undefined : "162 games start now")}>
          {busy ?? (fa ? (left > 1 ? "Play out this week" : "Finish free agency") : next ? `On to ${next === "rule5" ? "the Rule 5 draft" : STAGE_NAME[next].toLowerCase()}` : "Play ball: Opening Day")}
        </Cta>
      </div>
      <StageBody {...props} />
      {(st === "start" || st === "recap") && <Managers {...props} />}
      <Section title="In a hurry?">
        <Ghost
          className="w-full"
          disabled={!!busy}
          onClick={async () => {
            const ok = await askConfirm({ title: "Sim the rest of the winter?", description: "Your staff makes every choice from here to Opening Day, including free agents and the 40-man.", confirmLabel: "Sim it" });
            if (ok)
              work(
                "Simming the winter…",
                (s) => simWinter(s),
                (s) => {
                  let n = 0;
                  return portionsOf(winterSteps(s), () => Math.min(0.95, ++n / 14));
                },
              );
          }}
        >
          Sim to Opening Day
        </Ghost>
      </Section>
    </>
  );
}

function Pick({ on, onChange, yes, no }: { on: boolean; onChange: (v: boolean) => void; yes: string; no: string }) {
  return (
    <span className="flex">
      {([[true, yes], [false, no]] as const).map(([v, l]) => (
        <button key={l} type="button" aria-pressed={on === v} onClick={() => onChange(v)} className={`min-h-9 border px-2.5 text-xs font-semibold ${on === v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>{l}</button>
      ))}
    </span>
  );
}
const List = ({ children }: { children: ReactNode }) => <div className="mb-list">{children}</div>;

function StageBody({ save, update, openPlayer, go }: HomeProps) {
  const w = save.winter!;
  const st = stageOf(save);
  const row = (p: MPlayer, right: ReactNode, sub?: ReactNode, note?: ReactNode) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={sub ?? `Age ${ageOf(save, p)} · ceiling ${ceilText(save, p)}`} note={note} right={right} />;
  const pay = payrollOf(save, save.team);
  const money = (
    <Section title="Your books">
      <StatRow cells={[{ label: "Payroll", v: fmtMoney(pay.total) }, { label: "Owner's budget", v: fmtMoney(pay.budget) }, { label: pay.room >= 0 ? "Left to spend" : "Over budget", v: fmtMoney(Math.abs(pay.room)), tone: pay.room < 0 ? "bad" : "good" }]} />
      <p className="mt-2 text-xs text-muted-foreground">40-man roster: {fortyCount(save, save.team)} of {RULES.fortyMan}.<Hard w="mlb.forty" />{pay.tax > 0 ? ` What's left counts a ${fmtMoney(pay.tax)} luxury tax bill.` : ""}{pay.tax > 0 ? <Hard w="mlb.tax" now={`Your bill this year: ${fmtMoney(pay.tax)}.`} /> : null}</p>
    </Section>
  );

  if (st === "start") {
    const m = teamMode(save, save.team);
    const best = orgOf(save, save.team).filter((p) => p.r40).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
    return (
      <>
        <Section title="Your club">
          <p className="text-sm">{m.why}</p>
          <List>{best.map((p) => row(p, <Plate v={p.ovr} />))}</List>
        </Section>
        {money}
      </>
    );
  }
  if (st === "recap")
    return (
      <>
        {w.verdict && <Section title="The owner's verdict"><p className="text-sm">“{w.verdict.text}”</p><p className={`mt-1 text-xs font-semibold ${w.verdict.delta < 0 ? "text-destructive" : "text-success"}`}>Job security {w.verdict.delta >= 0 ? "up" : "down"} {Math.abs(w.verdict.delta)}</p></Section>}
        {w.awards && <Section title="Awards"><List>{Object.entries(w.awards).map(([k, v]) => <div key={k} className="py-2"><div className="text-[11px] font-semibold text-primary">{k}</div><div className="text-sm">{v}</div></div>)}</List></Section>}
      </>
    );
  if (st === "growth")
    return (
      <>
        <Section title="Your organization">
          {w.changes?.length ? (
            <List>
              {w.changes.slice(0, 40).map((c) => {
                const p = getPlayer(save, c.id);
                return p ? row(p, <><span className={`text-xs font-bold tabular-nums ${c.to >= c.from ? "text-success" : "text-destructive"}`}>{c.to >= c.from ? "▲" : "▼"}{Math.abs(c.to - c.from)}</span><Plate v={c.to} /></>, `${LEVEL_SHORT[p.lv]} · age ${ageOf(save, p)} · was ${c.from}`, c.note) : null;
              })}
            </List>
          ) : <Empty title="No big changes" />}
        </Section>
        {!!w.retired?.length && <Section title="Retiring"><p className="text-sm leading-relaxed">{w.retired.slice(0, 16).map((r) => `${r.n} (${r.age})`).join(", ")}.</p></Section>}
      </>
    );
  if (st === "options") {
    const opts = w.optsMine ?? [];
    const qos = w.qoMine ?? [];
    const inbox = save.inbox.filter((i) => i.id);
    return (
      <>
        <Section title={<>Club options<Hard w="mlb.option" /></>}>
          {opts.length ? <List>{opts.map((o, i) => { const p = getPlayer(save, o.id); return p ? row(p, <Pick on={o.take} yes="Keep" no="Decline" onChange={(v) => update((s) => { const x = s.winter?.optsMine?.[i]; if (x) x.take = v; })} />, `${fmtMoney(o.sal)} this year${o.buy ? `, or a ${fmtMoney(o.buy)} buyout` : ""} · overall ${p.ovr}`) : null; })}</List> : <p className="text-sm text-muted-foreground">You have no club options to decide.</p>}
        </Section>
        <Section title={<>Qualifying offers<Hard w="mlb.qo" /></>}>
          {qos.length ? <List>{qos.map((q, i) => { const p = getPlayer(save, q.id); return p ? row(p, <Pick on={q.offer} yes="Offer" no="Pass" onChange={(v) => update((s) => { const x = s.winter?.qoMine?.[i]; if (x) x.offer = v; })} />, `Overall ${p.ovr} · age ${ageOf(save, p)}`) : null; })}</List> : <p className="text-sm text-muted-foreground">Nobody leaving this winter can get one.</p>}
          <Rule>If he accepts, he's back for one year at {fmtMoney(qualifyingOffer(save.season))}.</Rule>
        </Section>
        {inbox.length > 0 && <Section title="Player options"><List>{inbox.map((i, k) => <p key={k} className="py-2 text-sm">{i.t}</p>)}</List></Section>}
        {money}
      </>
    );
  }
  if (st === "protect") {
    const adds = (w.protectMine ?? []).filter((x) => x.add).length;
    const cuts = (w.tenderMine ?? []).filter((x) => !x.keep).length;
    const n = fortyCount(save, save.team);
    const after = n + adds - cuts;
    return (
      <>
        <Section title={<>{arcadeOn() ? "Protect or risk it" : "Protect from the Rule 5 draft"}<Hard w="mlb.rule5" /></>} action={<span className={`text-xs font-semibold tabular-nums ${after > 39 ? "text-destructive" : ""}`}>40-man: {after}</span>}>
          {w.protectMine?.length ? <List>{w.protectMine.map((x, i) => { const p = getPlayer(save, x.id); return p ? row(p, <><Plate v={p.ovr} size="sm" /><Pick on={x.add} yes="Protect" no="Risk it" onChange={(v) => update((s) => { const y = s.winter?.protectMine?.[i]; if (y) y.add = v; })} /></>, `${LEVEL_SHORT[p.lv]} · ceiling ${ceilText(save, p)}`) : null; })}</List> : <p className="text-sm text-muted-foreground">Nobody worth protecting is eligible this winter.</p>}
          {after > 39 && <Rule>There's room for {Math.max(0, 39 - n + cuts)} here. Players are added from the top of the list until it's full; designate someone or let an arbitration player go to make more.</Rule>}
        </Section>
        <Section title={<>{arcadeOn() ? "Keep or let go" : "Tender a contract"}<Hard w="mlb.tender" /></>}>
          {arcadeOn() ? <p className="mb-1 text-xs text-muted-foreground">Keep him for next season, or let him go for nothing.</p> : null}
          {w.tenderMine?.length ? <List>{w.tenderMine.map((x, i) => { const p = getPlayer(save, x.id); return p ? row(p, <Pick on={x.keep} yes={arcadeOn() ? "Keep" : "Tender"} no="Let go" onChange={(v) => update((s) => { const y = s.winter?.tenderMine?.[i]; if (y) y.keep = v; })} />, `Overall ${p.ovr} · about ${fmtMoney(x.sal)}`) : null; })}</List> : <p className="text-sm text-muted-foreground">No arbitration players this winter.</p>}
        </Section>
        {money}
      </>
    );
  }
  if (st === "rule5") {
    const full = fortyCount(save, save.team) >= RULES.fortyMan;
    const pool = rule5Pool(save).filter((p) => p.t !== save.team).slice(0, 25);
    return (
      <Section title={<>Who's available<Hard w="mlb.rule5" /></>}>
        {full && <Rule>Your 40-man is full, so you can't pick. Open a spot in Team → Roster first.</Rule>}
        <List>
          {pool.map((p) => row(p, <><Plate v={p.ovr} size="sm" /><RowBtn disabled={full} quiet={w.r5Mine !== p.id} onClick={() => update((s) => { if (!s.winter) return; if (s.winter.r5Mine === p.id) delete s.winter.r5Mine; else s.winter.r5Mine = p.id; })}>{w.r5Mine === p.id ? "Your pick" : "Pick"}</RowBtn></>, `${save.teams[p.t]?.ab} · age ${ageOf(save, p)} · ceiling ${ceilText(save, p)}`))}
        </List>
        <Rule>Clubs pick worst record first, so your man can be gone by your turn. You don't have to take anyone.</Rule>
      </Section>
    );
  }
  if (st === "lottery" && w.lottery) {
    const l = w.lottery;
    const mine = l.order.indexOf(save.team) + 1;
    return (
      <>
        <Section title="The first six picks">
          <List>
            {l.top.map((t, i) => {
              const o = l.odds.findIndex((x) => x.t === t);
              return (
                <div key={t} className="mb-pop flex items-center gap-3 py-2" style={{ animationDelay: `${(5 - i) * 0.25}s` }}>
                  <span className="mb-num w-6 text-2xl">{i + 1}</span><Mark team={save.teams[t]} size={30} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{save.teams[t]?.n}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{o > i ? `Up ${o - i}` : o < i ? `Down ${i - o}` : "Held"} · {l.odds[o]?.pct}%</span>
                </div>
              );
            })}
          </List>
          <p className="mt-2 text-sm">You pick <b>{mine}{["th", "st", "nd", "rd"][mine % 10 > 3 || (mine > 10 && mine < 14) ? 0 : mine % 10]}</b> in July.</p>
        </Section>
        {!!w.r5?.length && <Section title="Rule 5 picks"><List>{w.r5.map((x) => { const p = getPlayer(save, x.id); return p ? row(p, <Mark team={save.teams[x.t]} size={26} />, `From ${save.teams[x.from]?.nick}`) : null; })}</List></Section>}
      </>
    );
  }
  if (st === "fa") {
    const off = Object.entries(w.offers);
    const signed = [...w.signed].reverse().slice(0, 14);
    return (
      <>
        {money}
        <Section title="Your offers">
          {off.length ? <List>{off.map(([id, o]) => { const p = getPlayer(save, id); return p ? row(p, <Plate v={p.ovr} />, `${o.years} year${o.years === 1 ? "" : "s"}, ${fmtMoney(o.aav)} a year`) : null; })}</List> : <p className="text-sm text-muted-foreground">You have no offers out.</p>}
          <Ghost className="mt-2 w-full" onClick={() => go({ tab: "office", view: "agents" })}>Browse free agents</Ghost>
        </Section>
        {save.inbox.some((i) => i.k === "fa") && <Section title="Answers"><List>{save.inbox.filter((i) => i.k === "fa").reverse().slice(0, 8).map((i, k) => <p key={k} className="py-2 text-sm leading-snug">{i.t}</p>)}</List></Section>}
        {signed.length > 0 && <Section title="Signed so far"><List>{signed.map((x) => <div key={x.id} className="flex items-center gap-2.5 py-2"><Mark team={save.teams[x.t]} size={24} /><button type="button" onClick={() => openPlayer(x.id)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold">{x.n}</button><span className="shrink-0 text-xs text-muted-foreground">{x.years} yr, {fmtMoney(x.aav)}</span></div>)}</List></Section>}
      </>
    );
  }
  if (st === "intl")
    return (
      <Section title="This year's class" action={<span className="text-xs font-semibold">{fmtMoney(intlLeft(save))} left</span>}>
        <List>
          {intlClass(save).slice(0, 30).map((p) => row(p, <><Plate v={ceilText(save, p)} size="sm" /><RowBtn disabled={(p.bonus ?? 0) > intlLeft(save)} onClick={() => act(update, (s) => signIntlPlayer(s, p.id), `${p.n} signed.`)}>{fmtMoney(p.bonus ?? 0)}</RowBtn></>, `${p.from} · age ${ageOf(save, p)}`))}
        </List>
        <Rule>The plate is his ceiling as your scouts see it. He's years away.</Rule>
      </Section>
    );
  if (st === "arb") {
    const arb = orgOf(save, save.team).filter((p) => p.r40 && p.c?.k === "arb").sort((a, b) => salaryIn(b, save.season) - salaryIn(a, save.season));
    return (
      <>
        <Section title={<>Your arbitration players<Hard w="mlb.arb" /></>}>
          {arb.length ? <List>{arb.map((p) => row(p, <span className="mb-num text-lg">{fmtMoney(salaryIn(p, save.season))}</span>, `Overall ${p.ovr} · age ${ageOf(save, p)}`))}</List> : <p className="text-sm text-muted-foreground">None this winter.</p>}
          <Rule>Want one locked up? Open him and talk extension.</Rule>
        </Section>
        {money}
      </>
    );
  }
  if (st === "spring") {
    const actv = activeList(save, save.team);
    const arms = actv.filter((p) => isPitcherPos(p.p)).length;
    return (
      <Section title="Your Opening Day roster">
        <StatRow cells={[{ label: "Active", v: `${actv.length}`, sub: "needs 26", tone: actv.length === 26 ? "good" : "bad" }, { label: "Pitchers", v: `${arms}`, sub: "13 at most", tone: arms <= 13 ? "good" : "bad" }, { label: "40-man", v: `${fortyCount(save, save.team)}`, sub: "40 at most" }]} />
        {save.assist["roster"] && <p className="mt-2 text-xs text-muted-foreground">Your assistant handles daily moves, so he'll set the 26 when you open the season. Turn that off below to pick it yourself.</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Ghost onClick={() => go({ tab: "team", view: "roster" })}>Set it yourself</Ghost>
          <Ghost onClick={() => { update((s) => autoSpring(s)); toast.success("Your staff picked the 26."); }}>Have your staff pick</Ghost>
        </div>
      </Section>
    );
  }
  return null;
}

function Managers({ save, update }: HomeProps) {
  const now = save.coaches[save.team];
  const pool = save.winter?.mgrs ?? [];
  if (!now) return null;
  return (
    <Section title="Your manager">
      <div className="text-sm font-semibold">{now.n}</div>
      <p className="text-xs leading-relaxed text-muted-foreground">{habitLines(now).join(". ")}.</p>
      {pool.length > 0 && <div className="mt-3 text-xs font-semibold text-muted-foreground">Available this winter</div>}
      <List>
        {pool.map((c) => (
          <div key={c.id} className="flex items-start gap-3 py-2.5">
            <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{c.n} <span className="text-xs font-normal text-muted-foreground">{c.exp ? `${c.exp} years managing` : "First job"}</span></div><p className="text-xs leading-relaxed text-muted-foreground">{habitLines(c).join(". ")}.</p></div>
            <RowBtn quiet onClick={async () => { if (await askConfirm({ title: `Hire ${c.n}?`, description: `${now.n} is out. Your games will be run the new man's way.`, confirmLabel: "Hire" })) { update((s) => { hireManager(s, c); if (s.winter?.mgrs) s.winter.mgrs = s.winter.mgrs.filter((m) => m.id !== c.id); }); celebrate({ tag: "Hired", title: c.n, sub: "Your new manager" }); } }}>Hire</RowBtn>
          </div>
        ))}
      </List>
    </Section>
  );
}
export type { MlbSave };
