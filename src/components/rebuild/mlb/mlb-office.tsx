/** Rebuild MLB — Office: the payroll against the tax line, the trade desk, free agents, and contracts. */
import { NameSearch } from "../kit";
import { byName, searching } from "@/lib/rebuild/name-search";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertRow, celebrate } from "../ui";
import { lateAsk } from "@/lib/rebuild/mlb/flow";
import { commitments, fmtMoney, marketAsk, payrollOf, salaryIn, surplusValue, TAX_EXTRAS } from "@/lib/rebuild/mlb/money";
import { faReply, freeAgents, makeOffer, pullOffer, type FaOffer } from "@/lib/rebuild/mlb/offseason";
import { fortyCount, getPlayer, orgOf, serviceYears } from "@/lib/rebuild/mlb/roster";
import { dateLabel, keyDays, minSalary, RULES } from "@/lib/rebuild/mlb/rules";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import { evaluate, executeTrade, fit, MODE_LABEL, shopPlayer, teamMode, whatWouldItTake, type Deal } from "@/lib/rebuild/mlb/trade";
import { tradeAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "../sure";
import { lastName } from "../kit";
import { ageOf, contractText } from "@/lib/rebuild/mlb/view";
import { isPitcherPos, LEVEL_SHORT, type MPlayer } from "@/lib/rebuild/mlb/types";
import type { Update } from "./use-mlb-save";
import { Offers } from "./mlb-home";
import { ceilText } from "./mlb-player";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Chips, Cta, Empty, Flag, Ghost, Mark, Plate, PlayerRow, RowBtn, Rule, Section, Sheet, StatRow, Tabs } from "./mlb-ui";

export type OfficeView = "payroll" | "trade" | "agents" | "contracts";
export const OFFICE_VIEWS: OfficeView[] = ["payroll", "trade", "agents", "contracts"];

export function OfficeTab({ save, view, setView, update, openPlayer, deal, setDeal }: { save: MlbSave; view: OfficeView; setView: (v: OfficeView) => void; update: Update; openPlayer: (id: string) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  return (
    <>
      <Tabs value={view} onChange={setView} options={[{ v: "payroll", label: "Payroll" }, { v: "trade", label: "Trades" }, { v: "agents", label: "Free agents" }, { v: "contracts", label: "Contracts" }]} />
      {view === "payroll" && <Payroll save={save} />}
      {view === "trade" && <TradeDesk save={save} update={update} openPlayer={openPlayer} deal={deal} setDeal={setDeal} />}
      {view === "agents" && <Agents save={save} update={update} openPlayer={openPlayer} />}
      {view === "contracts" && <Contracts save={save} openPlayer={openPlayer} />}
    </>
  );
}

function Payroll({ save }: { save: MlbSave }) {
  const p = payrollOf(save, save.team);
  const team = save.teams[save.team]!;
  const years = commitments(save, save.team, 5);
  const top = Math.max(p.line * 1.12, p.budget, p.taxable);
  const pct = (x: number) => `${Math.min(100, (x / top) * 100)}%`;
  const parts = [["Signed deals", arcadeOn() ? "var(--ps-accent)" : "var(--tm-ink)"], ["Arbitration", "var(--foreground)"], ["Club control", "var(--muted-foreground)"], ["Owed to former players", "var(--destructive)"]] as const;
  const yTop = Math.max(...years.map((y) => Math.max(y.line, y.deals + y.arb + y.min + Math.max(0, y.owed))));
  return (
    <>
      <StatRow cells={[{ label: "Payroll", v: fmtMoney(p.total) }, { label: "Owner's budget", v: fmtMoney(p.budget) }, { label: p.room >= 0 ? "Left to spend" : "Over budget", v: fmtMoney(Math.abs(p.room)), tone: p.room >= 0 ? "good" : "bad" }]} />
      {p.tax > 0 && <p className="mt-2 text-xs text-muted-foreground">What's left counts your {fmtMoney(p.tax)} luxury tax bill.</p>}
      <Section title={<>Against the tax line<Hard w="mlb.tax" now={p.tax > 0 ? `Your bill this year: ${fmtMoney(p.tax)}.` : `You're ${fmtMoney(p.line - p.taxable)} under the line.`} /></>}>
        <div className="relative mt-5 h-7 bg-surface-2">
          <div className="absolute inset-y-0 left-0" style={{ width: pct(p.taxable), background: p.tax > 0 ? "var(--destructive)" : "var(--tm-ink)" }} />
          <div className="absolute -top-4 bottom-0 border-l-2 border-foreground" style={{ left: pct(p.line) }}><span className="absolute -top-0.5 right-1 whitespace-nowrap text-[10px] font-semibold">Tax line {fmtMoney(p.line)}</span></div>
        </div>
        <p className="mt-2 text-sm">{p.tax > 0 ? <>You're {fmtMoney(p.taxable - p.line)} over. The tax bill is <b className="text-destructive">{fmtMoney(p.tax)}</b>.</> : <>You're {fmtMoney(p.line - p.taxable)} under. No tax.</>}</p>
        <Rule>The tax counts each deal's yearly average plus {fmtMoney(TAX_EXTRAS)} in benefits, so it won't match the payroll above. {team.taxYrs ? `You've been over ${team.taxYrs} year${team.taxYrs > 1 ? "s" : ""} running, so your rate is higher.` : "The rate starts at 20% and climbs each year in a row you stay over."}</Rule>
      </Section>
      <Section title="The next five years">
        <div className="space-y-2.5">
          {years.map((y) => {
            const v = [y.deals, y.arb, y.min, Math.max(0, y.owed)];
            const sum = v.reduce((a, b) => a + b, 0);
            return (
              <div key={y.y}>
                <div className="mb-1 flex justify-between text-xs"><span className="font-semibold">{y.y}</span><span className="tabular-nums text-muted-foreground">{fmtMoney(sum)}</span></div>
                <div className="relative flex h-3 bg-surface-2">
                  {v.map((x, i) => (x > 0 ? <i key={i} className="h-full" style={{ width: `${(x / yTop) * 100}%`, background: parts[i]![1] }} /> : null))}
                  <i className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${Math.min(99.5, (y.line / yTop) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{parts.map(([l, c]) => <span key={l} className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><i className="h-2 w-2" style={{ background: c }} />{l}</span>)}</div>
      </Section>
      {save.owed.some((o) => o.t === save.team && o.amt > 0) && <Section title="Still owed"><div className="mb-list">{save.owed.filter((o) => o.t === save.team).map((o, i) => <div key={i} className="flex justify-between py-2 text-sm"><span>{o.n}</span><span className="tabular-nums">{o.y} · {fmtMoney(o.amt)}</span></div>)}</div></Section>}
    </>
  );
}

function Contracts({ save, openPlayer }: { save: MlbSave; openPlayer: (id: string) => void }) {
  const mine = orgOf(save, save.team).filter((p) => p.r40).sort((a, b) => salaryIn(b, save.season) - salaryIn(a, save.season));
  const ending = mine.filter((p) => serviceYears(p) >= 5 && p.c && p.c.s + p.c.y.length - 1 <= save.season);
  const row = (p: MPlayer) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={contractText(save, p)} note={`Overall ${p.ovr} · trade value ${fmtMoney(surplusValue(save, p))}`} right={<span className="mb-num text-lg">{fmtMoney(salaryIn(p, save.season))}</span>} />;
  return (
    <>
      {ending.length > 0 && <Section title="Could leave after this season"><div className="mb-list">{ending.map(row)}</div><Rule>Open a player to talk about an extension before he reaches the market.</Rule></Section>}
      <Section title="Everyone on the 40-man"><div className="mb-list">{mine.map(row)}</div></Section>
    </>
  );
}

// ---------------------------------------------------------------- trades

/** A deal in the address bar: "partner|ids you send|ids you get|cash". */
const parse = (d: string | undefined) => {
  const [b = "", a = "", c = "", cash = "0"] = (d ?? "").split("|");
  return { b: b === "" ? null : Number(b), a: a.split(",").filter(Boolean), get: c.split(",").filter(Boolean), cash: Number(cash) || 0 };
};
const pack = (x: ReturnType<typeof parse>) => `${x.b ?? ""}|${x.a.join(",")}|${x.get.join(",")}|${x.cash}`;

function TradeDesk({ save, update, openPlayer, deal, setDeal }: { save: MlbSave; update: Update; openPlayer: (id: string) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  const raw = parse(deal);
  const x = { ...raw, a: raw.a.filter((id) => getPlayer(save, id)?.t === save.team), get: raw.get.filter((id) => raw.b != null && getPlayer(save, id)?.t === raw.b) };
  const [pick, setPick] = useState<"mine" | "theirs" | null>(null);
  const [shop, setShop] = useState(false);
  const set = (n: Partial<typeof x>) => setDeal(pack({ ...x, ...n }));
  const kd = keyDays(save.day0);
  const closed = save.phase === "post" || (save.phase === "season" && save.day > kd.deadline);
  const single = x.a.length === 1 ? getPlayer(save, x.a[0]) : undefined;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const offers = useMemo(() => (shop && single ? shopPlayer(save, single.id) : []), [shop, single?.id, save.rev]);
  if (closed) return <Empty title="Trades are closed" hint="The deadline has passed. The desk opens again after the World Series." />;

  if (x.b == null)
    return (
      <>
        <Offers save={save} update={update} openPlayer={openPlayer} />
        {single && (
          <Section title={`Trade ${single.n}`} action={<button type="button" className="min-h-8 text-xs font-semibold text-muted-foreground" onClick={() => setDeal(undefined)}>Clear</button>}>
            {!shop ? <Cta onClick={() => setShop(true)} sub="See what every club would give you">Shop him around</Cta> : offers.length ? offers.map((o) => (
              <div key={o.t} className="mb-box mb-2 p-3">
                <div className="flex items-center gap-2.5"><Mark team={save.teams[o.t]} size={30} /><div className="min-w-0 flex-1"><div className="text-sm font-semibold">{save.teams[o.t]?.nick}</div><div className="text-xs leading-snug text-muted-foreground">{o.why}</div></div><RowBtn onClick={() => set({ b: o.t, get: o.give })}>Look</RowBtn></div>
                <p className="mt-2 text-sm leading-snug">{o.give.map((id) => { const p = getPlayer(save, id); return p ? `${p.n} (${p.p}, ${p.ovr}, ceiling ${ceilText(save, p)})` : ""; }).join("; ")}</p>
              </div>
            )) : <Empty title="Nobody made an offer worth showing" hint="His deal, his age or his level is keeping clubs away." />}
          </Section>
        )}
        <Section title="Pick a club to call">
          <div className="mb-list">
            {save.teams.map((t, i) => ({ t, i, m: teamMode(save, i) })).filter((r) => r.i !== save.team).sort((a, b) => a.t.n.localeCompare(b.t.n)).map(({ t, i, m }) => (
              <button key={i} type="button" onClick={() => set({ b: i })} className="flex w-full items-center gap-3 py-2.5 text-left">
                <Mark team={t} size={32} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{t.n}</span><span className="block text-xs leading-snug text-muted-foreground">{m.why}</span></span>
                <Flag tone={m.mode === "sell" ? "good" : m.mode === "buy" ? "gold" : undefined}>{MODE_LABEL[m.mode]}</Flag>
              </button>
            ))}
          </div>
        </Section>
        {save.phase === "season" && <Rule>The deadline is {dateLabel(save.day0, kd.deadline)}. Draft picks can't be traded, as in real life.</Rule>}
      </>
    );

  const b = x.b;
  const them = save.teams[b]!;
  const d: Deal = { a: save.team, b, fromA: x.a, fromB: x.get, cash: x.cash };
  const empty = !x.a.length && !x.get.length;
  const v = empty ? null : evaluate(save, d);
  const money = (ids: string[]) => ids.reduce((n, id) => n + salaryIn(getPlayer(save, id)!, save.season), 0);
  const diff = money(x.get) - money(x.a) + x.cash;
  const room = payrollOf(save, save.team).room;
  const line = (id: string, side: "a" | "get") => {
    const p = getPlayer(save, id)!;
    return <PlayerRow key={id} save={save} p={p} onClick={() => openPlayer(id)} sub={`${p.lv ? `${LEVEL_SHORT[p.lv]} · ` : ""}Age ${ageOf(save, p)} · ceiling ${ceilText(save, p)}`} note={contractText(save, p)} right={<><Plate v={p.ovr} size="sm" /><RowBtn quiet onClick={() => set({ [side]: x[side].filter((z) => z !== id) })}>Remove</RowBtn></>} />;
  };
  const find = () => {
    const want = x.get[0];
    if (!want) return;
    const pkg = whatWouldItTake(save, save.team, want);
    if (!pkg) toast.error("Nothing in your organization gets that done.");
    else { set({ a: pkg, get: [want], cash: 0 }); toast.success(pkg.length ? "That's the smallest package they'd take." : "They'd give him to you for nothing."); }
  };
  return (
    <>
      <div className="ps-paper ps-strip flex items-center gap-3">
        <Mark team={them} size={38} />
        <div className="min-w-0 flex-1"><div className="truncate font-display text-xl leading-tight">{them.n}</div><div className="text-xs leading-snug text-muted-foreground">{MODE_LABEL[teamMode(save, b).mode]}. {teamMode(save, b).why}</div></div>
        <button type="button" onClick={() => setDeal(undefined)} className="min-h-10 px-2 text-xs font-semibold text-muted-foreground">Change</button>
      </div>
      <Section title="You get" action={<RowBtn quiet onClick={() => setPick("theirs")}>Add</RowBtn>}>{x.get.length ? <div className="mb-list">{x.get.map((id) => line(id, "get"))}</div> : <p className="text-sm text-muted-foreground">Nobody yet.</p>}</Section>
      <Section title="You send" action={<RowBtn quiet onClick={() => setPick("mine")}>Add</RowBtn>}>{x.a.length ? <div className="mb-list">{x.a.map((id) => line(id, "a"))}</div> : <p className="text-sm text-muted-foreground">Nobody yet.</p>}
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2 text-sm">
          <span>Money you send: <b className="tabular-nums">{fmtMoney(x.cash)}</b></span>
          <span className="flex gap-1.5"><RowBtn quiet disabled={x.cash <= 0} onClick={() => set({ cash: Math.max(0, x.cash - 1000) })}>–$1M</RowBtn><RowBtn quiet disabled={x.cash >= 25000} onClick={() => set({ cash: x.cash + 1000 })}>+$1M</RowBtn></span>
        </div>
      </Section>
      {x.get.length === 1 && !x.a.length && <Ghost className="mt-3 w-full" onClick={find}>What would it take?</Ghost>}
      {v && (
        <Section title="Their answer">
          <div className="space-y-1.5">
            {v.blocks.map((r) => <AlertRow key={r} tone="bad" title={r} />)}
            {!v.blocks.length && <AlertRow tone={v.ok ? "good" : "warn"} title={v.reasons[0] ?? (v.ok ? "Done." : "No.")} {...(!v.ok && v.reasons.length > 1 ? { detail: v.reasons.slice(1).join(" ") } : {})} />}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">For you: payroll {diff === 0 ? "stays the same" : `${diff > 0 ? "up" : "down"} ${fmtMoney(Math.abs(diff))} this year`}, leaving {fmtMoney(Math.abs(room - diff))} {room - diff >= 0 ? "to spend" : "over budget"}. 40-man: {fortyCount(save, save.team) - x.a.filter((id) => getPlayer(save, id)?.r40).length + x.get.filter((id) => getPlayer(save, id)?.r40).length}.</p>
          <div className="mt-3">
            <Cta disabled={!v.ok} onClick={async () => { const who = (ids: string[]) => ids.map((id) => lastName(getPlayer(save, id)?.n ?? "him")); if (!(await sure(() => tradeAsk(who(x.a), who(x.get)), "Trade"))) return; update((s) => executeTrade(s, d)); celebrate({ tag: "Traded", title: x.get.map((id) => getPlayer(save, id)?.n).filter(Boolean).join(", ") || "Deal done", sub: `From the ${them.nick}` }); setDeal(undefined); }}>Make the trade</Cta>
          </div>
        </Section>
      )}
      <Picker save={save} t={pick === "theirs" ? b : save.team} open={!!pick} chosen={pick === "theirs" ? x.get : x.a} onClose={() => setPick(null)} onToggle={(id) => { const k = pick === "theirs" ? "get" : "a"; set({ [k]: x[k].includes(id) ? x[k].filter((z) => z !== id) : [...x[k], id] }); }} />
    </>
  );
}

function Picker({ save, t, open, chosen, onClose, onToggle }: { save: MlbSave; t: number; open: boolean; chosen: string[]; onClose: () => void; onToggle: (id: string) => void }) {
  const [f, setF] = useState<"all" | "bat" | "arm" | "farm">("all");
  const list = open ? orgOf(save, t).filter((p) => (f === "farm" ? !p.r40 : f === "bat" ? p.r40 && !isPitcherPos(p.p) : f === "arm" ? p.r40 && isPitcherPos(p.p) : true)).map((p) => ({ p, v: surplusValue(save, p) })).sort((a, b) => (f === "all" || f === "farm" ? b.v - a.v : b.p.ovr - a.p.ovr)).slice(0, 60) : [];
  return (
    <Sheet open={open} onClose={onClose} title={save.teams[t]?.nick ?? ""} team={save.teams[t]} footer={<Ghost className="w-full !border-foreground !bg-foreground text-background" onClick={onClose}>Done{chosen.length ? ` (${chosen.length})` : ""}</Ghost>}>
      <Chips value={f} onChange={setF} options={[{ v: "all", label: "Most valuable" }, { v: "bat", label: "Hitters" }, { v: "arm", label: "Pitchers" }, { v: "farm", label: "Farm" }]} />
      <div className="mb-list">
        {list.map(({ p, v }) => <PlayerRow key={p.id} save={save} p={p} onClick={() => onToggle(p.id)} sub={`${p.lv ? `${LEVEL_SHORT[p.lv]} · ` : ""}Age ${ageOf(save, p)} · ceiling ${ceilText(save, p)}`} note={`${contractText(save, p)} · value ${fmtMoney(v)}`} right={<><Plate v={p.ovr} size="sm" /><RowBtn quiet={!chosen.includes(p.id)} onClick={() => onToggle(p.id)}>{chosen.includes(p.id) ? "In" : "Add"}</RowBtn></>} />)}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- free agents

function Agents({ save, update, openPlayer }: { save: MlbSave; update: Update; openPlayer: (id: string) => void }) {
  const [f, setF] = useState<"fit" | "all" | "bat" | "arm">("all");
  const [talk, setTalk] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const live = save.phase === "winter" && save.stage === "fa";
  const later = save.phase === "season" || (save.phase === "winter" && ["intl", "arb", "spring"].includes(save.stage));
  // (A name typed looks through everybody, whatever is picked.)
  const fas = (searching(q) ? byName(freeAgents(save), q) : freeAgents(save).filter((p) => (f === "bat" ? !isPitcherPos(p.p) : f === "arm" ? isPitcherPos(p.p) : f === "fit" ? fit(save, save.team, p).upgrade > 0.3 : true))).slice(0, 60);
  const pay = payrollOf(save, save.team);
  const offers = save.winter?.offers ?? {};
  return (
    <>
      <StatRow cells={[{ label: "Left to spend", v: fmtMoney(pay.room), tone: pay.room < 0 ? "bad" : "good" }, { label: <>40-man<Hard w="mlb.forty" now={`You have ${fortyCount(save, save.team)} of 40.`} /></>, v: `${fortyCount(save, save.team)}/40`, sub: fortyCount(save, save.team) >= RULES.fortyMan ? "Make room to sign" : undefined }]} />
      <Rule>{live ? "Offers stand until he signs somewhere. At the end of each week he takes the best one he likes: money first, then winning and the size of the market. Asking prices fall as the weeks go by." : later ? "Free agency's rush is over. Whoever is left takes one year at a discount, today." : save.phase === "winter" ? "Free agency opens later this winter. Look around now." : "Nobody can be signed right now."}</Rule>
      <NameSearch className="mt-3" value={q} onChange={setQ} />
      <div className="mt-2"><Chips value={f} onChange={setF} options={[{ v: "all", label: "Best first" }, { v: "fit", label: "Would start for you" }, { v: "bat", label: "Hitters" }, { v: "arm", label: "Pitchers" }]} /></div>
      <div className="mb-list">
        {fas.map((p) => {
          const ask = marketAsk(save, p);
          const o = offers[p.id];
          return (
            <PlayerRow
              key={p.id}
              save={save}
              p={p}
              onClick={() => openPlayer(p.id)}
              tag={p.qo ? <Flag>Costs a pick</Flag> : undefined}
              sub={later ? `Age ${ageOf(save, p)} · one year, ${fmtMoney(lateAsk(save, p))}` : `Age ${ageOf(save, p)} · asks ${ask.years} yr at ${fmtMoney(ask.aav)}`}
              note={o ? `Your offer: ${o.years} yr at ${fmtMoney(o.aav)}` : undefined}
              right={<><Plate v={p.ovr} size="sm" />{live ? <RowBtn quiet={!!o} onClick={() => setTalk(p.id)}>{o ? "Change" : "Offer"}</RowBtn> : later ? <RowBtn onClick={() => openPlayer(p.id)}>Sign</RowBtn> : null}</>}
            />
          );
        })}
        {!fas.length && <Empty title="Nobody here fits" hint="Try another filter." />}
      </div>
      <Talk key={talk ?? ""} save={save} id={talk} onClose={() => setTalk(null)} update={update} />
    </>
  );
}

function Talk({ save, id, onClose, update }: { save: MlbSave; id: string | null; onClose: () => void; update: Update }) {
  const p = getPlayer(save, id ?? undefined);
  const ask = p ? marketAsk(save, p) : { years: 1, aav: 1000 };
  const had = id ? save.winter?.offers[id] : undefined;
  const [years, setYears] = useState(had?.years ?? ask.years);
  const [aav, setAav] = useState(had?.aav ?? ask.aav);
  const [prom, setProm] = useState<FaOffer["promise"] | undefined>(had?.promise);
  if (!p) return null;
  const o: FaOffer = { years, aav, ...(prom ? { promise: prom } : {}) };
  const r = faReply(save, p, o);
  const step = ask.aav >= 10000 ? 500 : 250;
  const pay = payrollOf(save, save.team);
  const f = fit(save, save.team, p);
  const role: NonNullable<FaOffer["promise"]> = p.p === "SP" ? "rotation" : p.p === "RP" ? "closer" : "everyday";
  return (
    <Sheet open onClose={onClose} title={`Offer to ${p.n}`} team={save.teams[save.team]} footer={<Cta onClick={() => { const res = { ok: false, why: "" as string | undefined }; update((s) => Object.assign(res, makeOffer(s, p.id, o))); if (res.ok) { toast.success("Offer sent. He'll answer at the end of the week."); onClose(); } else toast.error(res.why ?? "That can't be done."); }} sub={`${years} year${years === 1 ? "" : "s"}, ${fmtMoney(years * aav)} guaranteed`}>{had ? "Change your offer" : "Send the offer"}</Cta>}>
      <PlayerRow save={save} p={p} sub={`Age ${ageOf(save, p)} · asks ${ask.years} yr at ${fmtMoney(ask.aav)}`} note={f.upgrade > 0.3 ? `He'd start for you${f.over ? ` over ${f.over.n}` : ""}.` : "He'd be depth for you."} right={<Plate v={p.ovr} />} />
      {([["Years", String(years), () => setYears(Math.max(1, years - 1)), () => setYears(Math.min(12, years + 1))], ["Per year", fmtMoney(aav), () => setAav(Math.max(minSalary(save.season), aav - step)), () => setAav(aav + step)]] as const).map(([l, v, dn, up]) => (
        <div key={l} className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3"><span className="w-16 text-sm font-semibold">{l}</span><Ghost className="w-14 text-lg" onClick={dn}>–</Ghost><span className="mb-num min-w-24 text-center text-2xl">{v}</span><Ghost className="w-14 text-lg" onClick={up}>+</Ghost></div>
      ))}
      <button type="button" aria-pressed={!!prom} onClick={() => setProm(prom ? undefined : role)} className={`mt-4 min-h-11 w-full border px-3 text-sm font-semibold ${prom ? "border-foreground bg-foreground text-background" : "border-border"}`}>{prom ? "Promised: " : "Promise "}{role === "rotation" ? "a rotation spot" : role === "closer" ? "the ninth inning" : "an everyday job"}</button>
      <Section title="How he sees it"><AlertRow tone={r.ok ? "good" : "warn"} title={r.text} /></Section>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">You'd have {fmtMoney(Math.abs(pay.room - aav))} {pay.room - aav >= 0 ? "left" : "over the owner's budget"} this year.{p.qo ? " He turned down a qualifying offer, so signing him costs you a draft pick." : ""}{p.qo ? <Hard w="mlb.qo" /> : null}</p>
      {had && <Ghost className="mt-3 w-full" onClick={() => { update((s) => pullOffer(s, p.id)); onClose(); }}>Pull the offer</Ghost>}
    </Sheet>
  );
}
