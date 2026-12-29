/**
 * Rebuild — Front Office: the cap sheet (with Cap Doctor and a five-year outlook) and every
 * transaction. Trades live in office-trade.tsx, free agents and waivers in office-agents.tsx.
 * All rules live in lib/rebuild/office.ts and trade.ts; these files only show them.
 * Dec 2026 redesign: every dollar on these screens belongs to the league year (phase.ts).
 */
import { useState } from "react";
import { Stethoscope } from "lucide-react";
import { capHit, fmtMoney, lastSeason } from "@/lib/rebuild/contracts";
import { capDoctor, capOutlook, capSheetNow, PS_MAX, rosterMax } from "@/lib/rebuild/office";
import { rosterOf, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import type { Pos } from "@/lib/rebuild/types";
import { AgentsView } from "./office-agents";
import { TradeView } from "./office-trade";
import { AlertRow, Flag, Legend, PlayerRow, SecLink, Section, StackBar, StatStrip, Tabs, type BarPart } from "./ui";
import { Hard, useHardWords } from "./hard";
import { Segmented } from "./kit";

export type OfficeView = "cap" | "trade" | "agents" | "moves";

type Update = (fn: (s: RebuildSave) => void) => void;

export { act } from "./act";

export function OfficeTab({
  save,
  view,
  setView,
  update,
  openPlayer,
  deal,
  setDeal,
}: {
  save: RebuildSave;
  view: OfficeView;
  setView: (v: OfficeView) => void;
  update: Update;
  openPlayer: (id: string) => void;
  deal: string | undefined;
  setDeal: (d: string | undefined) => void;
}) {
  return (
    <div>
      <Tabs
        value={view}
        onChange={setView}
        options={[
          { v: "cap", label: "Cap" },
          { v: "trade", label: "Trades" },
          { v: "agents", label: "Free agents" },
          { v: "moves", label: "Moves" },
        ]}
      />
      <div className="pt-3">
        {view === "cap" && <CapView save={save} openPlayer={openPlayer} />}
        {view === "trade" && <TradeView save={save} update={update} openPlayer={openPlayer} deal={deal} setDeal={setDeal} />}
        {view === "agents" && <AgentsView save={save} update={update} openPlayer={openPlayer} />}
        {view === "moves" && <MovesView save={save} openPlayer={openPlayer} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- cap

const GROUPS: { label: string; pos: Pos[] }[] = [
  { label: "Quarterback", pos: ["QB"] },
  { label: "Receivers", pos: ["WR", "TE"] },
  { label: "Offensive line", pos: ["OT", "IOL"] },
  { label: "Running back", pos: ["RB"] },
  { label: "Defensive line", pos: ["EDGE", "IDL"] },
  { label: "Linebacker", pos: ["LB"] },
  { label: "Secondary", pos: ["CB", "S"] },
  { label: "Specialists", pos: ["K", "P"] },
];

function CapView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const me = save.team;
  const team = save.teams[me];
  // The year on this screen is the league year being managed (next year once the season is over): phase.ts.
  const sheet = capSheetNow(save, me);
  const yr = sheet.year;
  const outlook = capOutlook(save, me);
  const tips = capDoctor(save, me);
  const deals = rosterOf(save, me)
    .filter((p) => p.st !== "ps")
    .sort((a, b) => capHit(b.k, yr) - capHit(a.k, yr));
  const dead = save.dead.filter((d) => d.t === me && d.s >= yr);
  const [all, setAll] = useState(false);
  const hard = useHardWords();
  /** The biggest saving on offer that is a restructure: the line under its "?". */
  const best = tips.filter((t) => t.saves && t.title.startsWith("Restructure")).sort((a, b) => b.saves! - a.saves!)[0];
  const total = sheet.cap + sheet.carry;
  const parts: BarPart[] = [
    { label: "Player contracts", v: sheet.payroll, color: "var(--foreground)" },
    { label: "Dead money", v: sheet.dead, color: "var(--destructive)" },
    { label: sheet.space < 0 ? "Over the cap" : "Space", v: Math.max(0, sheet.space), color: "var(--success)" },
  ];
  const onBooks = deals.filter((p) => p.k && lastSeason(p.k) >= yr);
  const byGroup = GROUPS.map((g) => ({ ...g, v: onBooks.filter((p) => g.pos.includes(p.p)).reduce((s, p) => s + capHit(p.k, yr), 0) })).sort((a, b) => b.v - a.v);
  const topGroup = Math.max(1, ...byGroup.map((g) => g.v));
  const topHit = Math.max(1, ...onBooks.map((p) => capHit(p.k, yr)));
  const capTop = Math.max(1, ...outlook.map((y) => Math.max(y.cap ?? 0, y.committed + y.dead)));
  const max = rosterMax(save);
  return (
    <>
      <div className="ps-paper ps-pad">
        <div className="text-xs font-semibold text-muted-foreground">
          {yr} cap space{sheet.projected ? " · as the league year will open" : ""}
          <Hard w="nfl.cap" now={sheet.space < 0 ? `You're ${fmtMoney(-sheet.space)} over it.` : `You have ${fmtMoney(sheet.space)} left in ${yr}.`} />
        </div>
        <div className={`rb-num mt-1 text-[3.6rem] ${sheet.space < 0 ? "text-destructive" : ""}`}>{fmtMoney(sheet.space)}</div>
        <StackBar className="mt-3" parts={parts} total={total} />
        <Legend parts={parts} fmt={fmtMoney} />
        <p className="mt-2 text-xs text-muted-foreground">
          Working cap {fmtMoney(total)}: the {fmtMoney(sheet.cap)} league cap{sheet.carry > 0 ? ` plus ${fmtMoney(sheet.carry)} of unused room carried over from ${yr - 1}` : ""}.
        </p>
      </div>
      <StatStrip
        className="mt-3 border-t border-border/70 pt-2"
        cells={[
          { label: "Active roster", value: `${sheet.active}/${max}`, tone: sheet.active > max ? "bad" : undefined },
          { label: "Practice squad", help: <Hard w="nfl.ps" now={`You have ${sheet.ps} of ${PS_MAX}.`} />, value: `${sheet.ps}/${PS_MAX}` },
          { label: "Injured reserve", help: <Hard w="nfl.ir" now={sheet.ir ? `You have ${sheet.ir} on it.` : "You have nobody on it."} />, value: sheet.ir },
        ]}
      />

      <Section
        title={
          <span className="flex items-center gap-1.5">
            <Stethoscope className="h-4 w-4 text-primary" aria-hidden /> Cap Doctor
          </span>
        }
        {...(hard && best ? { action: <span className="shrink-0 text-[11px] text-muted-foreground">Restructure<Hard w="nfl.restructure" now={`${best.title.replace("Restructure", "Restructuring")} would free ${fmtMoney(best.saves!)} this year.`} /></span> } : {})}
      >
        <div className="space-y-1.5">
          {tips.map((t, i) => (
            <AlertRow
              key={i}
              tone={t.saves ? "good" : i === 0 && sheet.space < 0 ? "bad" : undefined}
              title={t.title}
              detail={t.detail}
              right={t.saves ? <span className="rb-num shrink-0 text-lg text-success">+{fmtMoney(t.saves)}</span> : undefined}
              onClick={t.id ? () => openPlayer(t.id as string) : undefined}
            />
          ))}
        </div>
      </Section>

      <Section title="Five-year outlook" action={<span className="shrink-0 text-[11px] text-muted-foreground">Signed players only</span>}>
        <div className="ps-paper ps-pad">
          <div className="space-y-2">
            {outlook.map((y, i) => (
              <div key={y.season} className="grid grid-cols-[2.4rem_minmax(0,1fr)_4.2rem] items-center gap-2">
                <span className={`text-sm tabular-nums ${i === 0 ? "font-semibold" : "text-muted-foreground"}`}>{y.season}</span>
                <div>
                  <div className="ps-bar flex h-3 bg-surface-2">
                    <i className="h-full" style={{ width: `${(y.committed / capTop) * 100}%`, background: "var(--foreground)", opacity: i === 0 ? 1 : 0.6 }} />
                    <i className="h-full bg-destructive" style={{ width: `${(y.dead / capTop) * 100}%` }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {fmtMoney(y.committed + y.dead)} committed · {y.players} signed
                  </div>
                </div>
                <span className={`rb-num text-right text-lg ${y.space < 0 ? "text-destructive" : "text-success"}`}>{fmtMoney(y.space)}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">The right-hand number is room under that year's cap. Later years look roomier than they will be: re-signings, draft picks and free agents aren't in them yet.</p>
        </div>
      </Section>

      <Section title={`Where the ${yr} money goes`}>
        <div className="ps-paper ps-pad">
          <div className="space-y-1.5">
            {byGroup.map((g) => (
              <div key={g.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.6rem] items-center gap-2 text-sm">
                <span className="truncate text-muted-foreground">{g.label}</span>
                <span className="ps-bar h-2 bg-surface-2">
                  <i className="block h-full" style={{ width: `${(g.v / topGroup) * 100}%`, background: "var(--tm-ink)" }} />
                </span>
                <span className="rb-num text-right text-base">{fmtMoney(g.v)}</span>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Contracts" action={<span className="shrink-0 text-[11px] text-muted-foreground">{yr} cap hit<Hard w="nfl.caphit" now={onBooks[0] ? `Your highest is ${onBooks[0].n}: ${fmtMoney(capHit(onBooks[0].k, yr))}.` : undefined} /></span>}>
        <div className="rb-list">
          {(all ? deals : deals.slice(0, 12)).map((p) => {
            const ended = !!p.k && lastSeason(p.k) < yr;
            const final = !!p.k && lastSeason(p.k) === yr;
            const hit = capHit(p.k, yr);
            return (
              <PlayerRow
                key={p.id}
                p={p}
                team={team}
                tag={ended ? <Flag tone="gold">Deal up</Flag> : final ? <Flag tone="gold">Final year</Flag> : p.st === "ir" ? <Flag tone="bad">IR</Flag> : null}
                sub={
                  ended ? (
                    `Deal ended after ${lastSeason(p.k as NonNullable<typeof p.k>)} · free agent unless re-signed`
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="ps-bar h-1 w-16 shrink-0 bg-surface-2">
                        <i className="block h-full bg-foreground/70" style={{ width: `${(hit / topHit) * 100}%` }} />
                      </span>
                      <span className="truncate">
                        {p.k ? `thru ${lastSeason(p.k)}` : "no deal"}
                        {p.k?.real ? " · real deal" : p.k?.rk ? " · rookie deal" : ""}
                      </span>
                    </span>
                  )
                }
                right={<span className={`rb-num shrink-0 text-lg ${ended ? "text-muted-foreground" : ""}`}>{ended ? "—" : fmtMoney(hit)}</span>}
                onClick={() => openPlayer(p.id)}
              />
            );
          })}
        </div>
        {deals.length > 12 && (
          <div className="mt-2 flex justify-center">
            <SecLink onClick={() => setAll(!all)}>{all ? "Show the top 12" : `Show all ${deals.length}`}</SecLink>
          </div>
        )}
      </Section>

      {dead.length > 0 && (
        <Section title="Dead money" action={<span className="shrink-0 text-[11px] text-muted-foreground">Players no longer here<Hard w="nfl.dead" now={`You carry ${fmtMoney(sheet.dead)} in ${yr}.`} /></span>}>
          <div className="rb-list text-sm">
            {dead.map((d, i) => (
              <div key={i} className="flex items-center justify-between gap-2 py-1.5">
                <span className="truncate text-muted-foreground">
                  {d.n}
                  {d.s > yr ? ` · ${d.s}` : ""}
                </span>
                <span className="rb-num shrink-0 text-base text-destructive">{fmtMoney(d.amt)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- moves

function MovesView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [mine, setMine] = useState(true);
  const list = save.tx.filter((x) => !mine || x.t.includes(save.team)).slice(-150).reverse();
  let last = "";
  return (
    <>
      <Segmented
        value={mine ? "mine" : "all"}
        onChange={(v) => setMine(v === "mine")}
        options={[
          { v: "mine", label: "My team" },
          { v: "all", label: "Whole league" },
        ]}
      />
      <div className={list.length ? "ps-paper ps-pad ps-moves mt-2" : "mt-2"}>
        {list.map((x, i) => {
          const when = `${x.s} · ${x.w <= 0 ? "Offseason" : weekLabel(x.w)}`;
          const head = when !== last;
          last = when;
          return (
            <div key={i}>
              {head && <div className="mt-3 border-b border-border pb-1 text-[11px] font-semibold text-muted-foreground first:mt-0">{when}</div>}
              <button type="button" disabled={!x.ids?.length} onClick={() => x.ids?.[0] && openPlayer(x.ids[0])} className={`block w-full border-b border-border/50 py-2 text-left text-sm leading-snug active:bg-surface-2/60 ${x.t.includes(save.team) && !mine ? "rb-edge -ml-3 pl-3" : ""}`}>
                <span className="mr-1.5 text-[10px] font-semibold text-muted-foreground">{KIND[x.k] ?? "Move"}</span>
                {x.txt}
              </button>
            </div>
          );
        })}
      </div>
      {list.length === 0 && <p className="ps-note py-8 text-center text-sm text-muted-foreground">{mine ? "You haven't made a move yet. Signings, releases, trades and claims are logged here." : "No moves in the league yet."}</p>}
    </>
  );
}

const KIND: Record<string, string> = { trade: "Trade", sign: "Signing", cut: "Release", claim: "Claim", ir: "IR", draft: "Draft", extend: "Extension", restructure: "Restructure", tag: "Tag", retire: "Retired" };
