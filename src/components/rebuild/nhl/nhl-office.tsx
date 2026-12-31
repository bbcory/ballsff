/** Rebuild NHL — Office: the cap desk, the trade desk, free agents, the waiver wire and offer sheets. */
import { NameSearch } from "../kit";
import { byName, searching } from "@/lib/rebuild/name-search";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { celebrate } from "../ui";
import { freeAgents, askOf } from "@/lib/rebuild/nhl/market";
import { capHit, capSheet, clauseOf, daysLeft, lastSeason, yearsLeft } from "@/lib/rebuild/nhl/office";
import { sheetTargets } from "@/lib/rebuild/nhl/offseason";
import { capFor, CONTRACT_MAX, RULE_TEXT } from "@/lib/rebuild/nhl/rules";
import { leagueOrder, playerOf, standings, type HSave } from "@/lib/rebuild/nhl/season";
import { evaluate, executeTrade, hardBlocks, MODE_TEXT, shopPlayer, teamMode, whatWouldItTake, type Asset, type Offer } from "@/lib/rebuild/nhl/trade";
import { pickWord, tradeAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "../sure";
import { potentialRead } from "@/lib/rebuild/nhl/traits";
import { isF, money, POS_SHORT, seasonLabel, type HPlayer } from "@/lib/rebuild/nhl/types";
import { dealText, lastName, ordinal, seasonText } from "@/lib/rebuild/nhl/view";
import type { Update } from "./use-nhl-save";
import { Chips, Cta, Empty, Flag, Ghost, Mark, Pick, Plate, PlayerRow, RowBtn, Rule, Section, Sheet, StatRow, Tabs } from "./nhl-ui";

export const OFFICE_VIEWS = ["cap", "trade", "agents", "wire", "sheets"] as const;
export type OfficeView = (typeof OFFICE_VIEWS)[number];
interface P { save: HSave; update: Update; openPlayer: (id: string) => void }

export function OfficeTab({ save, view, setView, update, openPlayer, deal, setDeal }: P & { view: OfficeView; setView: (v: OfficeView) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  const summer = save.phase === "offseason";
  return (
    <>
      <Tabs value={view} onChange={setView} options={[{ v: "cap", label: "Cap" }, { v: "trade", label: "Trade" }, { v: "agents", label: "Free agents" }, ...(summer ? [{ v: "sheets" as const, label: "Offer sheets" }] : [{ v: "wire" as const, label: "Waivers", count: save.waivers.filter((w) => w.from !== save.team).length }])]} />
      {view === "cap" && <CapDesk save={save} openPlayer={openPlayer} />}
      {view === "trade" && <TradeDesk save={save} update={update} openPlayer={openPlayer} deal={deal} setDeal={setDeal} />}
      {view === "agents" && <Agents save={save} openPlayer={openPlayer} />}
      {view === "wire" && <Wire save={save} update={update} openPlayer={openPlayer} />}
      {view === "sheets" && <Sheets save={save} openPlayer={openPlayer} />}
    </>
  );
}

// ---------------------------------------------------------------- cap

function CapDesk({ save, openPlayer }: Omit<P, "update">) {
  const [pos, setPos] = useState<"all" | "F" | "D" | "G">("all");
  const s = capSheet(save, save.team);
  const years = [0, 1, 2, 3].map((i) => save.season + i);
  const mine = save.players.filter((p) => p.t === save.team && p.k && (p.st === "nhl" || p.st === "ir" || p.st === "ltir" || capHit(p, save.season) >= 1500)).sort((a, b) => capHit(b, save.season) - capHit(a, save.season));
  const list = mine.filter((p) => pos === "all" || (pos === "F" ? isF(p.p) : p.p === pos));
  const lines = [{ l: "NHL roster", v: s.roster, c: arcadeOn() ? "var(--ps-ink)" : "var(--tm-ink)" }, { l: "Buried in the AHL", v: s.buried, c: "var(--warning)" }, { l: "Buyouts and kept pay", v: s.dead, c: "var(--destructive)" }];
  const all = save.players.filter((p) => p.t === save.team && p.k);
  const dead = save.dead.filter((d) => d.t === save.team && (d.amt[save.season - d.s] ?? 0) > 0);
  const over = s.inSeason ? s.space < 0 : s.total > s.cap;
  return (
    <>
      <Section title={`${seasonLabel(save.season)} cap`}>
        <StatRow cells={s.inSeason ? [{ label: "Can add today", v: money(Math.max(0, s.canAdd)), tone: over ? "bad" : undefined, sub: `${daysLeft(save)} days left` }, { label: "Season charge", v: money(s.projected), sub: `of ${money(s.cap)}` }, { label: "Contracts", v: s.contracts, sub: `${CONTRACT_MAX} at most` }] : [{ label: "Room", v: money(s.cap - s.total), tone: over ? "bad" : undefined }, { label: "Committed", v: money(s.total), sub: `of ${money(s.cap)}` }, { label: "Contracts", v: s.contracts, sub: `${CONTRACT_MAX} at most` }]} />
        <div className="relative mt-4 h-4 bg-surface-2">
          <div className="flex h-full">{lines.map((x) => <i key={x.l} style={{ width: `${(x.v / (s.cap * 1.12)) * 100}%`, background: x.c }} />)}</div>
          <i className="absolute -inset-y-1.5 w-0.5 bg-foreground" style={{ left: `${100 / 1.12}%` }} />
          <i className="absolute -inset-y-1 w-px bg-muted-foreground" style={{ left: `${(s.floor / (s.cap * 1.12)) * 100}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-muted-foreground">{lines.filter((x) => x.v > 0).map((x) => <span key={x.l} className="flex items-center gap-1.5"><i className="h-2 w-2" style={{ background: x.c }} />{x.l} <b className="text-foreground">{money(x.v)}</b>{x.l === "Buyouts and kept pay" && <Hard w="nhl.retain" now={`${money(x.v)} of your cap this season goes to this.`} />}</span>)}<span>Tall line: cap. Short line: floor<Hard w="nhl.floor" now={`The least you may spend is ${money(s.floor)}.`} /> ({money(s.floor)}).</span></div>
        {s.relief > 0 && <p className="mt-2 text-sm">Long-term injured reserve gives you {money(s.relief)} of extra room.</p>}
        <Rule>{arcadeOn() ? <>The cap<Hard w="nhl.cap" now={s.inSeason ? `You can add ${money(Math.max(0, s.canAdd))} today.` : `You have ${money(s.cap - s.total)} of room.`} />{RULE_TEXT.cap.replace(/^The cap/, "")}</> : RULE_TEXT.cap}{s.inSeason ? " It's charged by the day, so a player you add late costs only the days that are left." : ""}</Rule>
        {s.relief > 0 && <Rule>{RULE_TEXT.ltir}<Hard w="nhl.ltir" now={`It gives you ${money(s.relief)} of extra room.`} /></Rule>}
      </Section>
      <Section title="The next four years">
        <div className="grid grid-cols-4 gap-2">
          {years.map((y) => {
            const sum = all.reduce((n, p) => n + (p.st === "ahl" || p.st === "out" ? 0 : capHit(p, y)), 0) + save.dead.filter((d) => d.t === save.team).reduce((n, d) => n + (d.amt[y - d.s] ?? 0), 0);
            const cap = capFor(y);
            return <div key={y} className="min-w-0"><div className="flex h-20 items-end bg-surface-2"><i className="w-full" style={{ height: `${Math.min(100, (sum / cap) * 100)}%`, background: sum > cap ? "var(--destructive)" : "var(--tm-ink)" }} /></div><div className="mt-1 text-[11px] font-semibold">{seasonLabel(y)}</div><div className="text-[11px] text-muted-foreground">{money(sum)}</div></div>;
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Signed players only. {save.season <= 2028 ? "The cap for 2027-28 is set at $113.5M; later years are estimates." : "Future caps are estimates."}</p>
      </Section>
      <Section title="Who's paid what">
        <Chips value={pos} onChange={setPos} options={[{ v: "all", label: "Everyone" }, { v: "F", label: "Forwards" }, { v: "D", label: "Defense" }, { v: "G", label: "Goalies" }]} />
        <div className="nh-list">
          {list.map((p) => (
            <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={dealText(save, p)} tag={p.st === "ltir" ? <Flag>LTIR</Flag> : p.st === "ahl" ? <Flag>AHL</Flag> : undefined} right={<><span className="flex gap-0.5" role="img" aria-label={`${yearsLeft(p, save.season)} years left`}>{years.map((y) => <i key={y} className="h-4 w-1.5" style={{ background: p.k && lastSeason(p.k) >= y ? "var(--tm-ink)" : "var(--surface-2)" }} />)}</span><Plate v={p.ovr} size="sm" /></>} />
          ))}
        </div>
      </Section>
      {dead.length > 0 && <Section title={<>Dead money<Hard w="nhl.buyout" now={`This season: ${money(s.dead)} for players no longer here.`} /></>}><div className="nh-list">{dead.map((d, i) => <div key={i} className="flex items-center gap-2 py-2 text-sm"><span className="min-w-0 flex-1">{d.n}</span><span className="text-xs text-muted-foreground">through {seasonLabel(d.s + d.amt.length - 1)}</span><span className="nh-num w-16 text-right text-base">{money(d.amt[save.season - d.s] ?? 0)}</span></div>)}</div></Section>}
    </>
  );
}

// ---------------------------------------------------------------- trades

/** A deal in progress lives in the address: "12~p8478402.50,k2027.1.5~p8471214". */
const enc = (a: Asset) => (a.k === "p" ? `p${a.id}${a.ret ? `.${a.ret}` : ""}` : `k${a.y}.${a.r}.${a.o}`);
const dec = (s: string): Asset | null => {
  if (s.startsWith("p")) { const [id, ret] = s.slice(1).split("."); return id ? { k: "p", id, ...(Number(ret) ? { ret: Number(ret) } : {}) } : null; }
  const [y, r, o] = s.slice(1).split(".").map(Number);
  return s.startsWith("k") && y && r && o != null ? { k: "k", y, r, o } : null;
};
export const writeDeal = (o: Offer) => `${o.b}~${o.aGive.map(enc).join(",")}~${o.bGive.map(enc).join(",")}`;
function readDeal(save: HSave, text: string | undefined): Offer | null {
  if (!text) return null;
  const [b, x, y] = text.split("~");
  const t = Number(b);
  if (!save.teams[t] || t === save.team) return null;
  const list = (s: string | undefined, team: number) => (s ? s.split(",").map(dec) : []).filter((a): a is Asset => !!a && (a.k === "p" ? playerOf(save, a.id)?.t === team : save.picks.some((p) => p.t === team && p.y === a.y && p.r === a.r && p.o === a.o)));
  return { a: save.team, b: t, aGive: list(x, save.team), bGive: list(y, t) };
}
export function pickText(save: HSave, a: Extract<Asset, { k: "k" }>, team?: number): string {
  const pk = save.picks.find((p) => p.y === a.y && p.r === a.r && p.o === a.o);
  return `${a.y} ${ordinal(a.r)} round${pk?.n ? ` (no. ${pk.n})` : ""}${a.o !== team ? ` from ${save.teams[a.o]?.ab}` : ""}`;
}
export function AssetLine({ save, a, openPlayer, onRemove, team }: { save: HSave; a: Asset; openPlayer: (id: string) => void; onRemove?: (() => void) | undefined; team?: number }) {
  const p = a.k === "p" ? playerOf(save, a.id) : undefined;
  return (
    <div className="flex min-w-0 items-center gap-1.5 border-t border-border/70 py-1.5 first:border-0">
      {a.k === "p" ? p && <button type="button" onClick={() => openPlayer(p.id)} className="min-w-0 flex-1 text-left"><span className="block truncate text-[13px] font-semibold">{lastName(p.n)}</span><span className="block text-[11px] leading-snug text-muted-foreground">{POS_SHORT[p.p]}, {p.age}{p.k ? ` · ${money(capHit(p, save.season))}` : ""}{a.ret ? ` · ${a.ret}% kept` : ""}</span></button> : <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug">{pickText(save, a, team)}</span>}
      {p && <Plate v={p.ovr} size="sm" />}
      {onRemove && <button type="button" aria-label="Take out" onClick={onRemove} className="flex h-9 w-7 shrink-0 items-center justify-center text-muted-foreground"><X className="h-4 w-4" /></button>}
    </div>
  );
}

function TradeDesk({ save, update, openPlayer, deal, setDeal }: P & { deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  const [adding, setAdding] = useState<"a" | "b" | null>(null);
  const o = readDeal(save, deal);
  const closed = save.phase === "playoffs" || (save.phase === "season" && save.day > save.deadline);
  if (closed && !o) return <><Empty title="The trade market is closed" hint={RULE_TEXT.deadline} /><Log save={save} /></>;
  if (!o) {
    const order = leagueOrder(standings(save)).map((r) => r.t).filter((t) => t !== save.team);
    const modes = order.map((t) => ({ t, m: teamMode(save, t) }));
    return (
      <>
        <Section title="Who to call">
          {(["sell", "buy", "hold"] as const).map((m) => (
            <div key={m} className="mb-4">
              <p className="mb-1.5 text-xs text-muted-foreground">{MODE_TEXT[m]}</p>
              <div className="nh-call grid grid-cols-4 gap-1.5">{modes.filter((x) => x.m === m).map(({ t }) => <button key={t} type="button" onClick={() => setDeal(`${t}~~`)} className="flex min-h-14 flex-col items-center justify-center gap-1 border border-border active:bg-surface-2"><Mark team={save.teams[t]} size={22} /><span className="text-[10px] text-muted-foreground">{arcadeOn() && `${save.teams[t]?.nick} · `}{ordinal(order.indexOf(t) + 1)}</span></button>)}</div>
            </div>
          ))}
          {save.phase === "season" && <Rule>{RULE_TEXT.deadline}</Rule>}
        </Section>
        <Shop save={save} setDeal={setDeal} />
        <Log save={save} />
      </>
    );
  }
  const them = save.teams[o.b]!;
  const set = (n: Offer) => setDeal(writeDeal(n));
  const empty = !o.aGive.length && !o.bGive.length;
  const ans = empty ? null : evaluate(save, o);
  const free = save.settings.diff === "sandbox" && ans && !ans.blocks.length;
  const s = capSheet(save, save.team);
  const swing = o.bGive.reduce((n, a) => n + (a.k === "p" ? capHit(playerOf(save, a.id)!, save.season) * (1 - (a.ret ?? 0) / 100) : 0), 0) - o.aGive.reduce((n, a) => n + (a.k === "p" ? capHit(playerOf(save, a.id)!, save.season) * (1 - (a.ret ?? 0) / 100) : 0), 0);
  const make = async () => {
    const who = (l: Asset[]) => l.map((a) => (a.k === "p" ? lastName(playerOf(save, a.id)?.n ?? "him") : pickWord(a.y, save.season, a.r)));
    if (!(await sure(() => tradeAsk(who(o.aGive), who(o.bGive)), "Trade"))) return;
    update((x) => void executeTrade(x, o));
    setDeal(undefined);
    celebrate({ tag: "Traded", title: `Deal with ${them.n}` });
  };
  const side = (k: "a" | "b") => {
    const t = k === "a" ? save.team : o.b;
    const list = k === "a" ? o.aGive : o.bGive;
    return (
      <div className="min-w-0">
        <div className="mb-1 flex items-center gap-2"><Mark team={save.teams[t]} size={24} /><span className="text-xs font-semibold">{k === "a" ? "You send" : "You get"}</span></div>
        {list.map((a, i) => <AssetLine key={i} save={save} a={a} team={t} openPlayer={openPlayer} onRemove={() => set({ ...o, ...(k === "a" ? { aGive: list.filter((_, j) => j !== i) } : { bGive: list.filter((_, j) => j !== i) }) })} />)}
        <button type="button" onClick={() => setAdding(k)} className="mt-1 min-h-11 w-full border border-dashed border-border text-xs font-semibold text-muted-foreground">Add</button>
      </div>
    );
  };
  return (
    <>
      <Section title={`Talking to the ${them.nick}`} action={<button type="button" onClick={() => setDeal(undefined)} className="min-h-8 text-xs font-semibold text-muted-foreground">Hang up</button>}>
        <p className="mb-3 text-xs text-muted-foreground">{MODE_TEXT[teamMode(save, o.b)]}.</p>
        <div className="grid grid-cols-2 gap-4">{side("a")}{side("b")}</div>
      </Section>
      {ans && (
        <Section title="Their answer">
          <div className="nh-box p-3">
            <div className={`font-display text-xl ${ans.ok ? "text-success" : ""}`}>{ans.blocks.length ? "It can't be done" : ans.ok ? "They'll do it" : "No"}</div>
            <ul className="mt-1.5 space-y-1 text-sm leading-snug">{[...ans.blocks, ...(ans.blocks.length ? [] : ans.reasons)].slice(0, 4).map((r) => <li key={r}>{r}</li>)}</ul>
            {!ans.blocks.length && <div className="mt-3"><div className="flex h-2 bg-surface-2"><i style={{ width: `${Math.min(100, Math.max(3, (ans.get / Math.max(1, ans.get + Math.max(0, ans.short))) * 100))}%`, background: ans.ok ? "var(--success)" : "var(--tm-ink)" }} /></div><p className="mt-1 text-[11px] text-muted-foreground">How much of their price you've met</p></div>}
          </div>
          {swing !== 0 && <p className="mt-2 text-xs text-muted-foreground">{swing > 0 ? `Adds ${money(swing)} to your cap. You can add ${money(Math.max(0, s.canAdd))} today.` : `Clears ${money(-swing)} from your cap.`}</p>}
          <div className="mt-3"><Cta disabled={!(ans.ok || free)} onClick={make}>{free && !ans.ok ? "Make it anyway" : "Make the trade"}</Cta></div>
        </Section>
      )}
      {adding && <AddAsset save={save} o={o} side={adding} onClose={() => setAdding(null)} openPlayer={openPlayer} add={(a) => { set({ ...o, ...(adding === "a" ? { aGive: [...o.aGive, a] } : { bGive: [...o.bGive, a] }) }); setAdding(null); }} />}
      <Rule>{RULE_TEXT.retain}</Rule>
    </>
  );
}

function AddAsset({ save, o, side, onClose, add, openPlayer }: { save: HSave; o: Offer; side: "a" | "b"; onClose: () => void; add: (a: Asset) => void; openPlayer: (id: string) => void }) {
  const t = side === "a" ? save.team : o.b;
  const [view, setView] = useState<"nhl" | "kids" | "picks">("nhl");
  const [ret, setRet] = useState<"0" | "25" | "50">("0");
  const has = side === "a" ? o.aGive : o.bGive;
  const inDeal = (id: string) => has.some((a) => a.k === "p" && a.id === id);
  const players = save.players.filter((p) => p.t === t && !inDeal(p.id) && (view === "nhl" ? p.st === "nhl" || p.st === "ir" || p.st === "ltir" : p.st === "ahl" || p.st === "out")).sort((a, b) => (view === "kids" ? b.pot - a.pot || b.ovr - a.ovr : b.ovr - a.ovr)).slice(0, 40);
  const picks = save.picks.filter((p) => p.t === t && p.y >= (save.phase === "offseason" && !save.draft?.done && save.off ? save.off.ended : save.season) && !has.some((a) => a.k === "k" && a.y === p.y && a.r === p.r && a.o === p.o)).sort((a, b) => a.y - b.y || a.r - b.r);
  return (
    <Sheet open onClose={onClose} title={side === "a" ? "What you'd send" : `Ask ${save.teams[t]?.nick} for`} team={save.teams[t]}>
      <Tabs value={view} onChange={setView} options={[{ v: "nhl", label: "NHL" }, { v: "kids", label: "AHL and prospects" }, { v: "picks", label: "Picks", count: picks.length }]} />
      {view === "nhl" && <Pick label={side === "a" ? "Pay you'd keep on the player" : "Pay they'd keep on the player"} value={ret} onChange={setRet} options={[{ v: "0", label: "None" }, { v: "25", label: "25%" }, { v: "50", label: "Half" }]} />}
      {view === "picks" ? (
        <div className="nh-list">{picks.map((p) => <button key={`${p.y}${p.r}${p.o}`} type="button" onClick={() => add({ k: "k", y: p.y, r: p.r, o: p.o })} className="flex min-h-12 w-full items-center gap-3 text-left text-sm font-semibold"><Mark team={save.teams[p.o]} size={22} /><span className="flex-1">{pickText(save, { k: "k", y: p.y, r: p.r, o: p.o }, t)}</span></button>)}</div>
      ) : (
        <div className="nh-list">{players.map((p) => { const r = potentialRead(save, p); return <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={clauseOf(p, save.season) ? <Flag>{clauseOf(p, save.season) === "M" ? "List" : clauseOf(p, save.season)}</Flag> : undefined} sub={`${p.age} · ${dealText(save, p)}`} note={view === "kids" ? `Could be ${r.text}${p.club ? ` · ${p.club}` : ""}` : undefined} right={<><Plate v={p.ovr} /><RowBtn onClick={() => add({ k: "p", id: p.id, ...(Number(ret) && p.k ? { ret: Number(ret) } : {}) })}>Add</RowBtn></>} />; })}</div>
      )}
    </Sheet>
  );
}

function Shop({ save, setDeal }: { save: HSave; setDeal: (d: string) => void }) {
  const [id, setId] = useState<string | null>(null);
  const mine = save.players.filter((p) => p.t === save.team && (p.st === "nhl" || p.st === "ahl") && p.ovr >= 70).sort((a, b) => b.ovr - a.ovr);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const offers = useMemo(() => (id ? shopPlayer(save, id) : []), [id, save.day]);
  return (
    <Section title="Shop a player">
      <p className="mb-2 text-xs text-muted-foreground">Pick one of yours and see what other teams would give.</p>
      <Chips value={id ?? ""} onChange={(v) => setId(v === id ? null : v)} options={mine.slice(0, 26).map((p) => ({ v: p.id, label: `${lastName(p.n)} ${p.ovr}` }))} />
      {id && (offers.length ? <div className="nh-list mt-2">{offers.map((x) => <button key={x.t} type="button" onClick={() => setDeal(writeDeal(x.offer))} className="flex w-full items-center gap-3 py-2.5 text-left"><Mark team={save.teams[x.t]} size={26} /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug">{x.offer.bGive.map((a) => (a.k === "p" ? playerOf(save, a.id)?.n : pickText(save, a, x.t))).join(", ")}</span><span className="block text-xs text-muted-foreground">{x.why}</span></span></button>)}</div> : <p className="mt-2 text-sm text-muted-foreground">Nobody is offering anything for him right now. {hardBlocks(save, { a: save.team, b: (save.team + 1) % 32, aGive: [{ k: "p", id }], bGive: [] })[0] ?? ""}</p>)}
    </Section>
  );
}
function Log({ save }: { save: HSave }) {
  const log = [...(save.tradeLog ?? [])].reverse().slice(0, 8);
  if (!log.length) return null;
  return <Section title="Recent trades"><div className="nh-list">{log.map((r, i) => <div key={i} className="py-2.5 text-sm"><div className="flex items-start gap-2"><Mark team={save.teams[r.a]} size={20} /><span className="min-w-0 flex-1 leading-snug">{r.aGot.join(", ") || "Nothing"}</span></div><div className="mt-1 flex items-start gap-2"><Mark team={save.teams[r.b]} size={20} /><span className="min-w-0 flex-1 leading-snug">{r.bGot.join(", ") || "Nothing"}</span></div>{r.why && <p className="mt-1 text-xs text-muted-foreground">{r.why}</p>}</div>)}</div></Section>;
}
/** Open the trade desk on a player: yours goes on the table, someone else's comes with the price his team would take. */
export function dealFor(save: HSave, p: HPlayer): string {
  if (p.t === save.team) return "";
  const w = whatWouldItTake(save, p.id);
  return writeDeal(w && w.answer.ok ? w.offer : { a: save.team, b: p.t, aGive: [], bGive: [{ k: "p", id: p.id }] });
}

// ---------------------------------------------------------------- free agents, waivers, offer sheets

function Agents({ save, openPlayer }: Omit<P, "update">) {
  const [pos, setPos] = useState<"all" | "C" | "W" | "D" | "G">("all");
  const [n, setN] = useState(25);
  const [q, setQ] = useState("");
  // (A name typed looks through everybody, whatever position is picked.)
  const list = searching(q) ? byName(freeAgents(save), q) : freeAgents(save).filter((p) => pos === "all" || (pos === "W" ? p.p === "L" || p.p === "R" : p.p === pos));
  const s = capSheet(save, save.team);
  return (
    <Section title={save.phase === "offseason" ? "The market" : "Still looking for a team"}>
      <p className="mb-2 text-xs text-muted-foreground">{save.phase === "offseason" ? `${money(s.cap - s.total)} of cap room.` : `You can add ${money(Math.max(0, s.canAdd))} today.`} {save.off && ["review", "lottery", "resign", "draft"].includes(save.off.stage) ? "The best names arrive on July 1." : ""}</p>
      <NameSearch className="mb-2" value={q} onChange={(v) => { setQ(v); setN(25); }} />
      <Chips value={pos} onChange={(v) => { setPos(v); setN(25); }} options={[{ v: "all", label: "Everyone" }, { v: "C", label: "Centers" }, { v: "W", label: "Wingers" }, { v: "D", label: "Defense" }, { v: "G", label: "Goalies" }]} />
      <div className="nh-list">{list.slice(0, n).map((p) => { const a = askOf(save, p, save.season, false); return <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age}${seasonText(save, p) ? ` · ${seasonText(save, p)}` : ""}`} note={`Wants ${money(a.aav)} for ${a.years} year${a.years === 1 ? "" : "s"}`} right={<><Plate v={p.ovr} /><RowBtn onClick={() => openPlayer(p.id)}>Talk</RowBtn></>} />; })}</div>
      {!list.length && <Empty title={searching(q) ? "Nobody unsigned by that name" : "Nobody is unsigned right now"} hint={searching(q) ? undefined : save.phase === "offseason" ? "Try another position." : "Players come loose when teams let them go. July 1 is when the market opens."} />}
      {list.length > n && <Ghost className="mt-2 w-full" onClick={() => setN(n + 25)}>Show more</Ghost>}
      <Rule>{RULE_TEXT.ufa}</Rule>
    </Section>
  );
}

function Wire({ save, update, openPlayer }: P) {
  const list = save.waivers.filter((w) => w.from !== save.team).map((w) => ({ w, p: playerOf(save, w.id) })).filter((x): x is { w: (typeof save.waivers)[number]; p: HPlayer } => !!x.p).sort((a, b) => b.p.ovr - a.p.ovr);
  const mine = save.waivers.filter((w) => w.from === save.team).map((w) => playerOf(save, w.id)).filter((p): p is HPlayer => !!p);
  return (
    <>
      <Section title="On the wire">
        {list.length ? <div className="nh-list">{list.map(({ w, p }) => { const on = save.claims.includes(p.id); return <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age} · from ${save.teams[w.from]?.nick}`} note={dealText(save, p)} right={<><Plate v={p.ovr} /><RowBtn quiet={on} onClick={() => { update((s) => void (s.claims = on ? s.claims.filter((x) => x !== p.id) : [...s.claims, p.id])); toast(on ? "Claim taken back." : `Claim in on ${p.n}. You'll hear tomorrow.`); }}>{on ? "Claimed" : "Claim"}</RowBtn></>} />; })}</div> : <Empty title="Nobody on waivers today" hint="Teams put players on the wire when they send them to the AHL. Check back as the season moves." />}
        <Rule>{RULE_TEXT.waivers} A player you claim joins your NHL roster with his contract.</Rule>
      </Section>
      {mine.length > 0 && <Section title="Yours, waiting to clear"><div className="nh-list">{mine.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub="Joins the AHL team tomorrow if nobody claims him" right={<Plate v={p.ovr} />} />)}</div></Section>}
    </>
  );
}

function Sheets({ save, openPlayer }: Omit<P, "update">) {
  const list = sheetTargets(save).slice(0, 40);
  const openNow = save.off?.stage === "market";
  return (
    <Section title={<>Restricted free agents<Hard w="nhl.sheet" /></>}>
      {!openNow && <p className="mb-2 text-sm text-muted-foreground">Offer sheets open with free agency on July 1.</p>}
      {list.length ? <div className="nh-list">{list.map((p) => { const a = askOf(save, p, save.season, false); return <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age} · ${save.teams[p.t]?.nick} hold his rights`} note={`Would want about ${money(a.aav)}`} right={<><Plate v={p.ovr} />{openNow && <RowBtn onClick={() => openPlayer(p.id)}>Offer</RowBtn>}</>} />; })}</div> : <Empty title="Nobody to go after" hint="Every restricted free agent has signed." />}
      <Rule>{RULE_TEXT.sheet} His team can match and keep him.</Rule>
    </Section>
  );
}
