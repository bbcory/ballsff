/** Rebuild NHL — the summer, one stage at a time. One main action a stage; every rule is explained where it matters. */
import { portionsOf, whole } from "@/lib/rebuild/portions";
import { Hard } from "../hard";
import { useState } from "react";
import { Trophy } from "lucide-react";
import { toast } from "sonner";
import { celebrate } from "../ui";
import { hands } from "@/lib/rebuild/nhl/assistant";
import { AWARDS, type AwardKey } from "@/lib/rebuild/nhl/awards";
import { onClock } from "@/lib/rebuild/nhl/draft";
import { freeAgents } from "@/lib/rebuild/nhl/market";
import { capSheet } from "@/lib/rebuild/nhl/office";
import { answerArb, answerSheet, assistStage, fileArb, MARKET_DAYS, marketDay, stageSteps, pendingOf, qualify, signEntry, stageBlocks, STAGE_DATE, STAGE_NAME, STAGES, type Pending } from "@/lib/rebuild/nhl/offseason";
import { RULE_TEXT } from "@/lib/rebuild/nhl/rules";
import { playerOf, type HSave } from "@/lib/rebuild/nhl/season";
import { money, seasonLabel } from "@/lib/rebuild/nhl/types";
import { FINISH, ordinal } from "@/lib/rebuild/nhl/view";
import type { HomeProps } from "./nhl-home";
import { Cta, Flag, Ghost, Mark, Plate, PlayerRow, RowBtn, Rule, Section, SecLink, StatRow } from "./nhl-ui";


export function SummerDesk(props: HomeProps) {
  const { save, update, work, busy, go } = props;
  const off = save.off!;
  const ix = STAGES.indexOf(off.stage);
  const blocks = stageBlocks(save);
  const job = off.stage === "resign" ? "resign" : off.stage === "draft" ? "draft" : off.stage === "market" ? "market" : off.stage === "camp" ? "camp" : null;
  const handed = !!job && hands(save, job);
  const on = () => {
    const was = off.stage;
    const run = function* (s: HSave) {
      if (handed) for (const t of assistStage(s)) toast(t);
      const why = yield* stageSteps(s);
      if (why.length) toast.error(why[0] ?? "");
    };
    const goAhead = (s: HSave) => void whole(run(s));
    const slow = was === "market" || was === "camp" || was === "lottery";
    work(was === "camp" ? "Setting the schedule…" : slow ? "The league gets to work…" : "One moment…", goAhead, () => {
      window.scrollTo({ top: 0 });
      if (save.phase === "season") celebrate({ tag: "Opening night", title: `The ${seasonLabel(save.season)} season` });
    }, (s) => portionsOf(run(s), () => (s.off?.day ?? MARKET_DAYS) / MARKET_DAYS));
  };
  const words: Record<string, [string, string]> = {
    review: ["On to the draft lottery", "Coaches change jobs, then the draw"],
    lottery: ["Deal with your expiring contracts", "Before July 1"],
    resign: ["Go to the draft", "Anyone you haven't signed or qualified leaves on July 1"],
    draft: ["Open free agency", "July 1"],
    market: ["Go to training camp", off.day < MARKET_DAYS ? "The rest of the market plays out first" : "Everyone reports in September"],
    camp: ["Start the season", "Your roster is set"],
  };
  const [label, sub] = words[off.stage] ?? ["Next", ""];
  const mineUp = off.stage === "draft" && !save.draft?.done;
  return (
    <>
      <Section title={STAGE_NAME[off.stage]} action={<span className="text-xs text-muted-foreground">{STAGE_DATE[off.stage]}</span>}>
        <div className="flex gap-1" role="img" aria-label={`Step ${ix + 1} of ${STAGES.length}`}>{STAGES.map((s, i) => <i key={s} className="h-1.5 flex-1" style={{ background: i < ix ? "var(--tm-ink)" : i === ix ? "var(--primary)" : "var(--surface-2)" }} />)}</div>
      </Section>
      <div className="mt-3">
        {mineUp && !handed ? (
          <Cta onClick={() => go({ tab: "draft", view: "board" })} sub={onClock(save)?.t === save.team ? `Pick ${onClock(save)?.n} is yours` : undefined}>Go to the draft table</Cta>
        ) : (
          <Cta disabled={!!busy || (blocks.length > 0 && !handed)} onClick={on} sub={busy ? undefined : handed ? "Your assistant handles this stage first" : (blocks[0] ?? sub)}>{busy ?? label}</Cta>
        )}
      </div>
      {off.stage === "review" && <Review {...props} />}
      {off.stage === "lottery" && <Lottery {...props} />}
      {off.stage === "resign" && <Expiring {...props} />}
      {off.stage === "draft" && <Section title="Your picks"><p className="text-sm">{save.draft?.done ? `The draft is over. You took ${save.draft.log.filter((l) => l.t === save.team).length} players.` : `You have ${save.picks.filter((p) => p.y === off.ended && p.t === save.team).length} picks.`}</p>{save.draft?.done && <DraftClass {...props} />}</Section>}
      {off.stage === "market" && <Market {...props} />}
      {off.stage === "camp" && <Camp {...props} />}
      <OfferSheetCard save={save} update={update} />
      {off.log.length > 0 && off.stage !== "review" && <Section title="What the league did"><div className="nh-list">{off.log.slice(0, 14).filter(Boolean).map((t, i) => <p key={i} className="py-2 text-sm leading-snug">{t}</p>)}</div></Section>}
    </>
  );
}

function Review({ save, openPlayer, go }: HomeProps) {
  const off = save.off!;
  const h = save.history[save.history.length - 1]!;
  const row = h.rows[save.team]!;
  const champ = save.teams[h.champ];
  const y = save.awards?.[off.ended];
  return (
    <>
      <Section title={`${seasonLabel(off.ended)} is in the books`}>
        <div className="nh-box flex items-center gap-3 p-3"><Trophy className="h-7 w-7 shrink-0 text-primary" aria-hidden /><div className="min-w-0 flex-1"><div className="font-display text-xl leading-tight">{champ?.n}</div><div className="text-xs text-muted-foreground">Stanley Cup champions</div></div><Mark team={champ} size={34} /></div>
        <p className="mt-3 text-sm">You finished {row[1]}-{row[2]}-{row[3]} with {row[0]} points. {FINISH[h.finish[save.team] ?? 0]}.</p>
      </Section>
      {y && (
        <Section title="Awards" action={<SecLink onClick={() => go({ tab: "league", view: "awards" })}>All of them</SecLink>}>
          <div className="nh-list">
            {(Object.keys(AWARDS) as AwardKey[]).filter((k) => y[k]).map((k) => {
              const w = y[k]!;
              return <button key={k} type="button" disabled={!w.id || !playerOf(save, w.id)} onClick={() => openPlayer(w.id)} className="flex w-full items-center gap-2.5 py-2 text-left"><Mark team={save.teams[w.t]} size={22} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{w.n}</span><span className="block text-xs text-muted-foreground">{w.l}</span></span><span className="shrink-0 text-right text-xs font-semibold">{AWARDS[k].n}</span></button>;
            })}
          </div>
        </Section>
      )}
      {off.retired.length > 0 && <Section title="Retiring"><div className="nh-list">{off.retired.slice(0, 10).map((r) => <div key={r.id} className="flex items-center gap-2.5 py-2 text-sm"><Mark team={save.teams[r.t]} size={22} /><span className="min-w-0 flex-1 truncate font-semibold">{r.n}</span><span className="text-xs text-muted-foreground">{r.age}, {r.gp} games{r.pts ? `, ${r.pts} points` : ""}</span></div>)}</div></Section>}
    </>
  );
}

function Lottery({ save }: HomeProps) {
  const d = save.draft;
  if (!d) return null;
  const mine = d.first.indexOf(save.team) + 1;
  const own = save.picks.find((p) => p.y === d.year && p.r === 1 && p.o === save.team);
  return (
    <Section title="The order">
      <p className="text-sm">{own && own.t !== save.team ? `Your first-rounder landed ${ordinal(mine)}. It belongs to the ${save.teams[own.t]?.nick}.` : `You pick ${ordinal(mine)} in the first round.`}</p>
      <div className="mt-2 grid grid-cols-2 gap-x-4">
        {d.first.slice(0, 16).map((o, i) => {
          const pk = save.picks.find((p) => p.y === d.year && p.r === 1 && p.o === o);
          const won = d.lottery.won.indexOf(o);
          const up = won >= 0 ? (d.lottery.moved[won] ?? 0) : 0;
          return <div key={i} className="flex items-center gap-2 border-t border-border/70 py-1.5"><span className="nh-num w-6 text-right text-lg text-muted-foreground">{i + 1}</span><Mark team={save.teams[pk?.t ?? o]} size={22} />{pk && pk.t !== o && <span className="text-[11px] text-muted-foreground">from {save.teams[o]?.ab}</span>}{up > 0 && <Flag tone="good">Up {up}</Flag>}</div>;
        })}
      </div>
      <Rule>{RULE_TEXT.lottery}</Rule>
    </Section>
  );
}

function CapLine({ save }: { save: HSave }) {
  const s = capSheet(save, save.team);
  const room = s.cap - s.total;
  return <StatRow cells={[{ label: "Cap room", v: money(room), tone: room < 0 ? "bad" : undefined, sub: `${money(s.cap)} cap` }, { label: "NHL roster", v: s.nhl, sub: "23 by opening night" }, { label: "Contracts", v: s.contracts, sub: "50 at most", tone: s.contracts > 50 ? "bad" : undefined }]} />;
}

function Expiring({ save, update, openPlayer }: HomeProps) {
  const rows = pendingOf(save, save.team);
  const off = save.off!;
  const main = rows.filter((x) => x.p.ovr >= 70 || x.p.pot >= 80);
  const rest = rows.filter((x) => !main.includes(x));
  const one = (x: Pending) => {
    const arb = off.arb?.[x.p.id];
    return (
      <div key={x.p.id}>
        <PlayerRow save={save} p={x.p} onClick={() => openPlayer(x.p.id)} tag={<Flag tone={x.ufa ? "bad" : x.qualified ? "good" : undefined}>{x.ufa ? "Free July 1" : x.qualified ? "Rights kept" : "Restricted"}</Flag>} sub={`${x.p.age}, wants ${money(x.aav)} for ${x.years} year${x.years === 1 ? "" : "s"}`} right={<Plate v={x.p.ovr} />} />
        <div className="flex flex-wrap gap-2 pb-2.5">
          <RowBtn onClick={() => openPlayer(x.p.id)}>Talk contract</RowBtn>
          {!x.ufa && !x.qualified && <RowBtn quiet onClick={() => { update((s) => void qualify(s, x.p.id)); toast.success(`${x.p.n} is qualified at ${money(x.qo)}. You keep his rights.`); }}>Qualify at {money(x.qo)}</RowBtn>}
          {!x.ufa && !x.qualified && <Hard w="nhl.qo" now={`For ${x.p.n} it's ${money(x.qo)}.`} />}
          {x.qualified && x.arb && !arb && <RowBtn quiet onClick={() => { let why = ""; update((s) => { const r = fileArb(s, x.p.id); if (!r.ok) why = r.why; }); if (why) toast.error(why); }}>Go to arbitration</RowBtn>}
          {x.qualified && x.arb && !arb && <Hard w="nhl.arb" now={`${x.p.n} wants ${money(x.aav)}.`} />}
        </div>
        {arb && (
          <div className="nh-box mb-3 p-3">
            <p className="text-sm">The award: <b>{arb.years} year{arb.years === 1 ? "" : "s"} at {money(arb.aav)}</b>.{arb.walk ? "" : " It's binding at this price."}<Hard w="nhl.arb" now={`${x.p.n}: ${money(arb.aav)} a year.`} /></p>
            <div className="mt-2 grid grid-cols-2 gap-2"><Ghost solid onClick={() => { let t = ""; update((s) => void (t = answerArb(s, x.p.id, true))); toast.success(t); }}>Accept it</Ghost><Ghost disabled={!arb.walk} onClick={() => { let t = ""; update((s) => void (t = answerArb(s, x.p.id, false))); toast(t); }}>Walk away</Ghost></div>
          </div>
        )}
      </div>
    );
  };
  return (
    <>
      <Section title="Where you stand"><CapLine save={save} /></Section>
      <Section title="Up for a new deal">{main.length ? <div className="nh-list">{main.map(one)}</div> : <p className="text-sm text-muted-foreground">Nobody important is up this summer.</p>}</Section>
      {rest.length > 0 && <Section title="Depth"><div className="nh-list">{rest.map(one)}</div></Section>}
      <Rule>{RULE_TEXT.rfa}<Hard w="nhl.rfa" /></Rule>
      <Rule>{RULE_TEXT.ufa}<Hard w="nhl.ufa" /></Rule>
      <Rule>{RULE_TEXT.arb}</Rule>
    </>
  );
}

function DraftClass({ save, openPlayer }: HomeProps) {
  const mine = save.draft?.log.filter((l) => l.t === save.team) ?? [];
  return <div className="nh-list mt-2">{mine.map((l) => { const p = playerOf(save, l.id); return p ? <PlayerRow key={l.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`Pick ${l.n} · ${p.club ?? ""}`} right={<Plate v={p.ovr} />} /> : null; })}</div>;
}

function Market({ save, work, busy, openPlayer, go }: HomeProps) {
  const off = save.off!;
  const best = freeAgents(save).slice(0, 6);
  const mine = pendingOf(save, save.team);
  return (
    <>
      <Section title="Where you stand"><CapLine save={save} /></Section>
      <Section title={off.day === 0 ? "The market is open" : `Day ${off.day + 1}`} action={<SecLink onClick={() => go({ tab: "office", view: "agents" })}>All free agents</SecLink>}>
        <p className="text-sm text-muted-foreground">{off.day === 0 ? "You get the first call. Every other team starts signing when you move the day on." : "The best names go in the first two or three days."}</p>
        <div className="nh-list mt-1">{best.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age}`} right={<Plate v={p.ovr} />} />)}</div>
        <Ghost className="mt-2 w-full" disabled={!!busy || off.day >= MARKET_DAYS || !!off.sheet} onClick={() => work("Phones are ringing…", (s) => void marketDay(s))}>{off.day >= MARKET_DAYS ? "The market has gone quiet" : "Move to the next day"}</Ghost>
      </Section>
      {mine.length > 0 && <Section title="Your unsigned players"><div className="nh-list">{mine.map((x) => <PlayerRow key={x.p.id} save={save} p={x.p} onClick={() => openPlayer(x.p.id)} sub={`Rights kept at ${money(x.qo)}. Wants ${money(x.aav)}.`} right={<RowBtn onClick={() => openPlayer(x.p.id)}>Talk</RowBtn>} />)}</div><p className="mt-1.5 text-xs text-muted-foreground">Anyone still unsigned at camp settles for his qualifying offer, or an arbitrator decides.</p></Section>}
      <Section title="Other teams' restricted players" action={<SecLink onClick={() => go({ tab: "office", view: "sheets" })}>Offer sheets</SecLink>}><p className="text-sm text-muted-foreground">{RULE_TEXT.sheet}</p></Section>
    </>
  );
}

function Camp({ save, update, openPlayer, go }: HomeProps) {
  const off = save.off!;
  const [all, setAll] = useState(false);
  const kids = save.players.filter((p) => p.t === save.team && p.st === "out" && !p.k && !p.xp).sort((a, b) => b.ovr - a.ovr);
  const show = all ? kids : kids.slice(0, 5);
  return (
    <>
      <Section title="Where you stand" action={<SecLink onClick={() => go({ tab: "team", view: "roster" })}>Set the roster</SecLink>}><CapLine save={save} />{stageBlocks(save).map((b) => <p key={b} className="mt-2 text-sm text-destructive">{b}</p>)}<Ghost className="mt-3 w-full" onClick={() => { let n: string[] = []; update((s) => void (n = assistStage(s))); toast.success(n.length ? `Done. ${n.length} move${n.length === 1 ? "" : "s"} made.` : "The roster is set."); }}>Let the coach set the roster</Ghost></Section>
      <Section title="Who changed over the summer">{off.changes?.length ? <div className="nh-list">{off.changes.map((c) => { const p = playerOf(save, c.id); const d = c.to - c.from; return p ? <PlayerRow key={c.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${c.age}, was ${c.from}`} right={<><span className={`nh-num text-lg ${d > 0 ? "text-success" : "text-destructive"}`}>{d > 0 ? `+${d}` : d}</span><Plate v={c.to} /></>} /> : null; })}</div> : <p className="text-sm text-muted-foreground">No big jumps or falls on your team.</p>}</Section>
      {kids.length > 0 && <Section title="Prospects without a contract"><div className="nh-list">{show.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age} · ${p.club ?? ""}${p.rt && p.rt <= save.season ? " · rights end next June" : ""}`} right={<><Plate v={p.ovr} /><RowBtn onClick={() => { let t = ""; let ok = false; update((s) => { const r = signEntry(s, p.id); ok = r.ok; t = r.ok ? r.note : r.why; }); if (ok) toast.success(t); else toast.error(t); }}>Sign</RowBtn></>} />)}</div>{kids.length > 5 && <button type="button" onClick={() => setAll((v) => !v)} className="min-h-9 w-full text-xs font-semibold text-muted-foreground">{all ? "Show fewer" : `Show all ${kids.length}`}</button>}<Rule>{RULE_TEXT.elc}</Rule><Rule>{RULE_TEXT.slide}</Rule></Section>}
    </>
  );
}

function OfferSheetCard({ save, update }: Pick<HomeProps, "save" | "update">) {
  const s = save.off?.sheet;
  const p = s ? playerOf(save, s.id) : undefined;
  if (!s || !p) return null;
  const answer = (match: boolean) => { let t = ""; update((x) => void (t = answerSheet(x, match))); toast(t); };
  return (
    <Section title={<>Offer sheet<Hard w="nhl.sheet" now={`Let ${p.n} go and you get ${s.text}.`} /></>}>
      <div className="nh-box p-3">
        <div className="flex items-center gap-2.5"><Mark team={save.teams[s.t]} size={26} /><p className="min-w-0 flex-1 text-sm leading-snug"><b>{p.n}</b> has signed with the {save.teams[s.t]?.nick}: {s.years} year{s.years === 1 ? "" : "s"} at {money(s.aav)}.</p><Plate v={p.ovr} /></div>
        <p className="mt-2 text-xs text-muted-foreground">Match it and he stays on those terms. Let him go and you get {s.text}.</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2"><Ghost onClick={() => answer(false)}>Take the picks</Ghost><Ghost solid onClick={() => answer(true)}>Match it</Ghost></div>
      </div>
    </Section>
  );
}
