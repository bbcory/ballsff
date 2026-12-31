/**
 * Rebuild NBA — the Office tab: the cap desk (with the cap ladder), contracts, the trade desk,
 * free agents and roster moves.
 */
import { newsWords } from "@/lib/rebuild/news-words";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Empty, Flag, Ghost } from "../ui";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { WordKey } from "@/lib/rebuild/words";
import { NbClock, NbLink, NbRow, NbSection, NbTabs, lastName } from "./nba-ui";
import { AgentsView, TermsSheet } from "./nba-agents";
import { dealText as dealLine } from "./nba-team";
import { TradeDesk } from "./nba-trade";
import type { NbaUpdate, NbaWork } from "./use-nba-save";
import { DAY, levels, RULES, seasonText, TWO_WAY_GAMES, ZONE_NAME, zoneOf, type CapZone, type Levels } from "@/lib/rebuild/nba/cba";
import { talkState } from "@/lib/rebuild/nba/market";
import { capSheet, payroll, signOptions } from "@/lib/rebuild/nba/office";
import { byId, lastYear, rosterOf, salaryIn, type NbaSave } from "@/lib/rebuild/nba/save";
import { money, type NPlayer } from "@/lib/rebuild/nba/types";

export type OfficeView = "cap" | "contracts" | "trade" | "agents" | "moves";
export const OFFICE_VIEWS: OfficeView[] = ["cap", "contracts", "trade", "agents", "moves"];

interface Props {
  save: NbaSave;
  view: OfficeView;
  setView: (v: OfficeView) => void;
  update: NbaUpdate;
  work: NbaWork;
  busy: string | null;
  openPlayer: (id: string) => void;
  openTeam: (t: number) => void;
  deal: string | undefined;
  setDeal: (d: string | undefined) => void;
}

export function OfficeTab(props: Props) {
  const { save, view, setView, deal, setDeal, update, openPlayer } = props;
  const talkId = view === "contracts" && deal?.startsWith("talk:") ? deal.slice(5) : undefined;
  const talkPlayer = byId(save, talkId);
  return (
    <div>
      <NbTabs
        value={view}
        onChange={(v) => {
          setView(v);
        }}
        options={[
          { v: "cap", label: "Cap desk" },
          { v: "contracts", label: "Contracts" },
          { v: "trade", label: "Trades", count: save.offers.length || undefined },
          { v: "agents", label: "Free agents" },
          { v: "moves", label: "Moves" },
        ]}
      />
      <div className="pt-4">
        {view === "cap" && <CapDesk save={save} />}
        {view === "contracts" && <Contracts save={save} openPlayer={openPlayer} talk={(id) => setDeal(`talk:${id}`)} />}
        {view === "trade" && <TradeDesk {...props} />}
        {view === "agents" && <AgentsView save={save} update={update} openPlayer={openPlayer} deal={deal} setDeal={setDeal} />}
        {view === "moves" && <Moves save={save} openPlayer={openPlayer} />}
      </div>
      {talkPlayer && talkPlayer.t === save.team && <TermsSheet save={save} p={talkPlayer} mode="extend" update={update} onClose={() => setDeal(undefined)} />}
    </div>
  );
}

// ---------------------------------------------------------------- the cap desk

const ZONE_SHORT: Record<CapZone, string> = { room: "Under the cap", over: "Over the cap", tax: "In the tax", apron1: "Over 1st apron", apron2: "Over 2nd apron" };
const ZONE_TONE: Record<CapZone, string> = { room: "var(--success)", over: "var(--foreground)", tax: "var(--warning)", apron1: "var(--destructive)", apron2: "var(--destructive)" };

/**
 * The cap ladder: this season and the next three, each a column with your payroll marked
 * against the league's lines (floor, cap, tax, first apron, second apron).
 */
function CapLadder({ save }: { save: NbaSave }) {
  const sheet = capSheet(save, save.team);
  const cols = sheet.years.map((pay, i) => {
    const lv = levels(Math.round(save.cap * 1.07 ** i));
    return { pay, lv, season: save.season + i };
  });
  const H = 232;
  const top = (lv: Levels) => lv.apron2 * 1.09;
  const bottom = (lv: Levels) => lv.floor * 0.72;
  const y = (v: number, lv: Levels) => Math.max(0, Math.min(H, H - ((v - bottom(lv)) / (top(lv) - bottom(lv))) * H));
  const LINES: [keyof Levels, string][] = [
    ["apron2", "Apron 2"],
    ["apron1", "Apron 1"],
    ["tax", "Tax"],
    ["cap", "Cap"],
    ["floor", "Floor"],
  ];
  const base = cols[0]!.lv;
  return (
    <div>
      <div className="relative ml-[4.6rem]" style={{ height: H }}>
        {LINES.map(([k, label]) => (
          <div key={k} className="absolute inset-x-0" style={{ top: y(base[k], base) }}>
            <div className={`border-t ${k === "cap" ? "border-foreground/60" : k === "floor" ? "border-dashed border-border" : k === "tax" ? "border-warning/70" : "border-destructive/60"}`} />
            <div className="absolute -left-[4.6rem] -top-[7px] w-[4.3rem] whitespace-nowrap text-right text-[10px] leading-[14px] text-muted-foreground">
              <span className="font-semibold text-foreground">{label}</span> {money(base[k]).replace(/\.\d+M/, "M")}
            </div>
          </div>
        ))}
        <div className="absolute inset-0 grid grid-cols-4 gap-2 px-2">
          {cols.map((c, i) => {
            const zone = zoneOf(c.pay, c.lv);
            const h = H - y(c.pay, c.lv);
            return (
              <div key={c.season} className="relative">
                <div className="absolute inset-x-1 bottom-0 rounded-t-sm" style={{ height: Math.max(3, h), background: `color-mix(in oklch, ${ZONE_TONE[zone]} ${i === 0 ? 72 : 38}%, transparent)`, borderTop: `3px solid ${ZONE_TONE[zone]}` }} />
                <div className="absolute inset-x-0 text-center" style={{ bottom: Math.min(H - 30, Math.max(4, h + 4)) }}>
                  <span className="nb-num rounded bg-background/85 px-1 text-base">{money(c.pay)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="ml-[4.6rem] mt-1 grid grid-cols-4 gap-2 px-2 text-center text-[10px] text-muted-foreground">
        {cols.map((c, i) => (
          <div key={c.season}>
            <div className={i === 0 ? "font-semibold text-foreground" : ""}>{seasonText(c.season)}</div>
            <div>{ZONE_SHORT[zoneOf(c.pay, c.lv)]}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Each column is money already committed for that season. Later seasons assume the cap grows 7% a year (the lines move up with it), so the bars show where you'd stand, not the raw dollars.</p>
    </div>
  );
}

function CapDesk({ save }: { save: NbaSave }) {
  const sheet = capSheet(save, save.team);
  const fo = save.fo[save.team]!;
  const lv = sheet.lv;
  const [open, setOpen] = useState<string | null>(null);
  const sample = save.players.find((p) => p.t === -1) ?? save.players[0]!;
  const opts = signOptions(save, save.team, sample);
  const can = (way: string) => {
    const o = opts.find((x) => x.way === way);
    return o && !o.why ? o : null;
  };
  // (The arcade look says it plainly and keeps the hard word behind a "?" (hard.tsx).)
  const plain = arcadeOn();
  const over = (line: number) => money(sheet.payroll - line);
  const ZONE_WORD: Record<CapZone, [WordKey, string]> = {
    room: ["nba.room", `You have ${money(sheet.room)} under the cap.`],
    over: ["nba.cap", `You're ${over(lv.cap)} over the cap.`],
    tax: ["nba.tax", `You're ${over(lv.tax)} over the tax line.`],
    apron1: ["nba.apron1", `You're ${over(lv.apron1)} over it.`],
    apron2: ["nba.apron2", `You're ${over(lv.apron2)} over it.`],
  };
  const tools: { label: string; ok: boolean; note: string; word?: WordKey }[] = [
    { word: "nba.room", label: "Sign with cap room", ok: sheet.room > 0, note: sheet.room > 0 ? `${money(sheet.room)} of room` : `${money(-sheet.room)} over the cap` },
    { word: "nba.mle", label: "Full mid-level exception", ok: !!can("mle"), note: can("mle") ? `${money(can("mle")!.max)} left` : (opts.find((x) => x.way === "mle")?.why ?? "For teams that didn't use cap room") },
    { word: "nba.taxmle", label: "Taxpayer mid-level", ok: !!can("taxmle"), note: can("taxmle") ? `${money(can("taxmle")!.max)} left` : (opts.find((x) => x.way === "taxmle")?.why ?? "Not available") },
    { word: "nba.bae", label: "Bi-annual exception", ok: !!can("bae"), note: can("bae") ? money(can("bae")!.max) : (opts.find((x) => x.way === "bae")?.why ?? "Not available") },
    { word: "nba.match", label: "Take back extra salary in a trade", ok: sheet.zone !== "apron1" && sheet.zone !== "apron2", note: sheet.zone === "apron1" || sheet.zone === "apron2" ? plain ? "No: your payroll is too high to take back more than you send" : "Over the first apron: dollar for dollar only" : sheet.room > 0 ? "Up to your cap room, then by the matching rules" : "Up to 125–200% of what you send" },
    { word: "nba.apron2", label: "Combine contracts in a trade", ok: sheet.zone !== "apron2", note: sheet.zone === "apron2" ? (plain ? "No: your payroll is too high to add salaries together" : "Not over the second apron") : plain ? "Yes. Doing it caps your payroll for the season" : "Allowed (it locks you under the second apron)" },
    { label: "Minimum deals and your own free agents", ok: true, note: "Always" },
  ];
  const days = save.phase === "reg" ? DAY.deadline - save.day : -1;
  const short = lv.floor - sheet.payroll;
  return (
    <div>
      <NbSection title="Where you stand">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Payroll</div>
            <div className="nb-num text-[2.6rem]">{money(sheet.payroll)}</div>
          </div>
          <div className="pb-1 text-right">
            <div className="text-sm font-semibold" style={{ color: ZONE_TONE[sheet.zone] }}>
              {ZONE_NAME[sheet.zone]}
              <Hard w={ZONE_WORD[sheet.zone][0]} now={ZONE_WORD[sheet.zone][1]} />
            </div>
            <div className="text-[11px] text-muted-foreground">
              {sheet.room > 0 ? `${money(sheet.room)} under the cap` : sheet.toTax > 0 ? `${money(sheet.toTax)} under the tax line` : sheet.toApron1 > 0 ? `${money(sheet.toApron1)} under the first apron` : sheet.toApron2 > 0 ? `${money(sheet.toApron2)} under the second apron` : `${money(-sheet.toApron2)} over the second apron`}
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Flag>
            {sheet.std} of 15 players · {sheet.tw} of 3 two-way
            <Hard w="nba.twoway" now={`You have ${sheet.tw} of 3.`} />
          </Flag>
          {sheet.hard > 0 && (
            <Flag tone="bad">
              {plain ? `Payroll can't pass ${money(sheet.hard === 1 ? lv.apron1 : lv.apron2)} this season` : `Locked under the ${sheet.hard === 1 ? "first" : "second"} apron this season`}
              <Hard w="nba.hardcap" now={`Your line is ${money(sheet.hard === 1 ? lv.apron1 : lv.apron2)}.`} />
            </Flag>
          )}
          {sheet.tax > 0 && <Flag tone="bad">Tax bill {money(sheet.tax)}</Flag>}
          {sheet.repeater && (
            <Flag tone="bad">
              {plain ? "Higher tax rates" : "Repeat taxpayer rates"}
              <Hard w="nba.tax" now="You paid it in three of the last four seasons." />
            </Flag>
          )}
          {short > 0 && save.phase === "reg" && (
            <Flag tone="gold">
              {plain ? `${money(short)} short of the least you may pay` : `${money(short)} under the floor`}
              <Hard w="nba.floor" now={`You need ${money(short)} more salary.`} />
            </Flag>
          )}
        </div>
      </NbSection>

      <NbSection title={<>The cap ladder<Hard w="nba.apron2" now={`This season: first apron ${money(lv.apron1)}, second ${money(lv.apron2)}.`} /></>}>
        <CapLadder save={save} />
      </NbSection>

      <NbSection title="What you can do right now">
        <ul className="nb-list">
          {tools.map((t) => (
            <li key={t.label} className="flex items-start gap-2.5 py-2">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${t.ok ? "bg-success" : "bg-destructive"}`} />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold ${t.ok ? "" : "text-muted-foreground"}`}>
                  {t.label}
                  {t.word && <Hard w={t.word} now={t.note.endsWith(".") ? t.note : `${t.note}.`} />}
                </span>
                <span className="block text-[11px] leading-snug text-muted-foreground">{t.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </NbSection>

      {sheet.tax > 0 && (
        <NbSection title={<>The tax<Hard w="nba.tax" now={`Your bill today: ${money(sheet.tax)}.`} /></>}>
          <p className="text-sm leading-snug">
            You're {money(-sheet.toTax)} over the line. At today's payroll the bill at season's end is <b>{money(sheet.tax)}</b>
            {sheet.repeater ? ", at repeat-payer rates (tax in three of the last four seasons)." : "."} Your owner {fo.owner.spend >= 70 ? "will pay to win." : fo.owner.spend >= 45 ? "will pay it for a contender, and won't like it for anything less." : "does not want to pay this."}
          </p>
        </NbSection>
      )}

      {fo.dead.some((d) => d.s + d.y.length > save.season) && (
        <NbSection title={<>Dead money<Hard w="nba.dead" /></>}>
          <ul className="nb-list">
            {fo.dead
              .filter((d) => d.s + d.y.length > save.season)
              .map((d, i) => (
                <li key={i} className="flex items-center justify-between py-1.5 text-sm">
                  <span>{d.n}</span>
                  <span className="text-[12px] text-muted-foreground">
                    {d.y
                      .map((v, k) => ({ v, yr: d.s + k }))
                      .filter((x) => x.yr >= save.season && x.v > 0)
                      .map((x) => `${money(x.v)} in ${seasonText(x.yr)}`)
                      .join(" · ")}
                  </span>
                </li>
              ))}
          </ul>
          <p className="mt-1 text-[11px] text-muted-foreground">Guaranteed money owed to players you waived. It counts against the cap until it runs out.</p>
        </NbSection>
      )}

      {days >= 0 && (
        <NbSection title="Trade deadline">
          <NbClock v={days} label={days === 0 ? "Today is the last day to make a trade" : `day${days === 1 ? "" : "s"} left to make a trade this season`} calm={days > 10} />
        </NbSection>
      )}

      <NbSection title="The rules, in plain words">
        <ul className="nb-list">
          {RULES.map((r) => {
            const num = ruleNumber(r.k, lv);
            return (
              <li key={r.k}>
                <button type="button" className="flex w-full items-center gap-2 py-2.5 text-left" onClick={() => setOpen(open === r.k ? null : r.k)}>
                  <span className="min-w-0 flex-1 text-sm font-semibold">{r.title}</span>
                  {num && <span className="nb-num text-base text-muted-foreground">{num}</span>}
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open === r.k ? "rotate-180" : ""}`} />
                </button>
                {open === r.k && <p className="pb-3 text-[13px] leading-relaxed text-muted-foreground">{r.body}</p>}
              </li>
            );
          })}
        </ul>
      </NbSection>
    </div>
  );
}

function ruleNumber(k: string, lv: Levels): string {
  switch (k) {
    case "cap":
      return money(lv.cap);
    case "floor":
      return money(lv.floor);
    case "tax":
      return money(lv.tax);
    case "apron1":
      return money(lv.apron1);
    case "apron2":
      return money(lv.apron2);
    case "mle":
      return money(lv.mle);
    case "bae":
      return money(lv.bae);
    case "max":
      return `${money(Math.round(lv.cap * 0.25))}–${money(Math.round(lv.cap * 0.35))}`;
    default:
      return "";
  }
}

// ---------------------------------------------------------------- contracts

function Contracts({ save, openPlayer, talk }: { save: NbaSave; openPlayer: (id: string) => void; talk: (id: string) => void }) {
  const team = save.teams[save.team]!;
  const roster = rosterOf(save, save.team)
    .filter((p) => p.c && p.c.k !== "tw")
    .sort((a, b) => salaryIn(b, save.season) - salaryIn(a, save.season));
  const years = [0, 1, 2, 3].map((i) => save.season + i);
  const eligible = roster.filter((p) => talkState(save, p).can && lastYear(p) <= save.season + 1 && p.ovr >= 70);
  const cell = (p: NPlayer, yr: number) => {
    const v = salaryIn(p, yr);
    if (!v) return <span className="text-muted-foreground/50">–</span>;
    const c = p.c!;
    const i = yr - c.s;
    const opt = (c.opt && i === c.y.length - 1) || c.to?.includes(yr);
    const ng = c.ng?.includes(i);
    return (
      <span className={opt ? "text-[var(--tm-ink)]" : ng ? "text-muted-foreground" : ""}>
        {money(v).replace("$", "")}
        {opt ? (c.opt === "P" && i === c.y.length - 1 ? "ᵖ" : "ᵗ") : ng ? "*" : ""}
      </span>
    );
  };
  return (
    <div>
      {eligible.length > 0 && (
        <NbSection title={<>Can sign an extension<Hard w="nba.extension" /></>}>
          <ul className="nb-list">
            {eligible.map((p) => (
              <li key={p.id}>
                <NbRow
                  p={p}
                  team={team}
                  size={32}
                  sub={`${dealLine(p, save.season)} · asks about ${money(talkState(save, p).ask.sal)}`}
                  onClick={() => openPlayer(p.id)}
                  right={
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        talk(p.id);
                      }}
                      className="h-8 shrink-0 rounded bg-foreground px-3 text-xs font-semibold text-background"
                    >
                      Talk
                    </button>
                  }
                />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">An extension adds years to a deal that's down to its last two seasons. Sign it before he reaches free agency and nobody else gets to bid.</p>
        </NbSection>
      )}
      <NbSection title="Every contract" action={<span className="text-[11px] text-muted-foreground">$ millions</span>}>
        <div className="flex items-center gap-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="min-w-0 flex-1">Player</span>
          {years.map((y) => (
            <span key={y} className="w-[3.1rem] text-right">
              {String(y - 1).slice(2)}-{String(y).slice(2)}
            </span>
          ))}
        </div>
        <ul className="nb-list">
          {roster.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-1 py-2 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{lastName(p.n)}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {p.p} · {p.age} · {p.ovr}
                  </span>
                </span>
                {years.map((y) => (
                  <span key={y} className="w-[3.1rem] text-right text-xs tabular-nums">
                    {cell(p, y)}
                  </span>
                ))}
              </button>
            </li>
          ))}
          <li className="flex items-center gap-1 py-2">
            <span className="min-w-0 flex-1 text-sm font-semibold">Total (with dead money)</span>
            {years.map((y) => (
              <span key={y} className="nb-num w-[3.1rem] text-right text-sm">
                {money(payroll(save, save.team, y)).replace("$", "")}
              </span>
            ))}
          </li>
        </ul>
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
          <span className="text-[var(--tm-ink)]">ᵖ</span> player option (he decides) · <span className="text-[var(--tm-ink)]">ᵗ</span> team option (you decide) · * not guaranteed. Two-way deals aren't listed: they don't count against the cap.
        </p>
      </NbSection>
    </div>
  );
}

// ---------------------------------------------------------------- moves

/** A G League line for a player who's down there, from what he is (the affiliate's games aren't simmed). */
function gLine(save: NbaSave, p: NPlayer): string {
  const g = Math.max(0, Math.floor((save.day - 30) / 3.4));
  if (save.phase !== "reg" || g < 2) return "The G League season is just getting going.";
  const pts = Math.max(4, (p.ovr - 48) * 0.9 + (p.td.us - 50) * 0.12);
  const big = p.p === "C" || p.p === "PF";
  const reb = big ? 6 + (p.a.drb - 60) * 0.08 : 3 + (p.a.drb - 55) * 0.05;
  const ast = 1.5 + Math.max(0, p.a.pas - 55) * 0.12;
  return `${save.teams[save.team]!.gl}: ${pts.toFixed(1)} points, ${Math.max(1, reb).toFixed(1)} rebounds, ${ast.toFixed(1)} assists a game`;
}

function Moves({ save, openPlayer }: { save: NbaSave; openPlayer: (id: string) => void }) {
  const team = save.teams[save.team]!;
  const roster = rosterOf(save, save.team);
  const down = roster.filter((p) => p.r === "gl" || p.r === "tw").sort((a, b) => b.ovr - a.ovr);
  const young = roster.filter((p) => p.r === "nba" && p.exp <= 2 && (p.s.gp ? p.s.min / p.s.gp : 0) < 12).sort((a, b) => b.pot - a.pot);
  const tenDay = roster.filter((p) => p.c?.k === "d10");
  const log = save.news.filter((n) => n.tm === save.team && (n.k === "sign" || n.k === "cut" || n.k === "trade")).slice(0, 20);
  return (
    <div>
      <NbSection title={`${team.gl}`}>
        {down.length === 0 ? (
          <Empty title="Nobody with the affiliate" hint="Two-way players and young players you send down get minutes there instead of sitting on your bench." />
        ) : (
          <ul className="nb-list">
            {down.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} size={32} sub={p.r === "tw" ? `Two-way · ${p.twg ?? 0} of ${TWO_WAY_GAMES} NBA games used` : "On assignment"} note={gLine(save, p)} onClick={() => openPlayer(p.id)} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">Young players who play grow faster than young players who sit. Send down, call up or convert a two-way from the player's page.</p>
      </NbSection>
      {young.length > 0 && (
        <NbSection title="Young and not playing">
          <ul className="nb-list">
            {young.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} size={32} sub={`${p.age} · ${p.s.gp ? `${(p.s.min / p.s.gp).toFixed(0)} minutes a game` : "hasn't played"}`} note="A G League assignment would get him real minutes." onClick={() => openPlayer(p.id)} />
              </li>
            ))}
          </ul>
        </NbSection>
      )}
      {tenDay.length > 0 && (
        <NbSection title="10-day deals">
          <ul className="nb-list">
            {tenDay.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} size={32} sub={`${Math.max(0, (p.c?.end ?? save.day) - save.day)} days left`} onClick={() => openPlayer(p.id)} />
              </li>
            ))}
          </ul>
        </NbSection>
      )}
      <NbSection title="Your moves" action={arcadeOn() ? <span className="shrink-0 text-xs font-semibold text-muted-foreground">{log.length ? `${log.length} this stretch` : ""}</span> : <NbLink onClick={() => undefined}>{log.length ? `${log.length} this stretch` : ""}</NbLink>}>
        {log.length === 0 ? (
          <Empty title="No moves yet" hint="Signings, waivers and trades you make are logged here." />
        ) : (
          <ul className="nb-list">
            {log.map((n, i) => (
              <li key={i} className="py-2">
                <div className="text-sm font-semibold leading-snug">{n.t}</div>
                {n.x && <div className="text-[11px] leading-snug text-muted-foreground">{arcadeOn() ? newsWords(n.x) : n.x}</div>}
              </li>
            ))}
          </ul>
        )}
      </NbSection>
      <div className="mt-4">
        <Ghost onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="w-full">
          Back to top
        </Ghost>
      </div>
    </div>
  );
}
