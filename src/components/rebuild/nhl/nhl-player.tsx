/** Rebuild NHL — one player: who he is, how he's growing, what he costs, how he feels, and every move you can make with him. */
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { celebrate, Spark } from "../ui";
import { AWARDS, careerOf, type AwardKey } from "@/lib/rebuild/nhl/awards";
import { arbEligible, askOf, buyoutOf, doBuyout, judgeOffer, signPlayer } from "@/lib/rebuild/nhl/market";
import { activate, callUp, capSheet, clauseOf, lastSeason, placeOnIR, rosterMax, sendDown, waiverExempt, yearsLeft } from "@/lib/rebuild/nhl/office";
import { offerSheet, qualify, signEntry } from "@/lib/rebuild/nhl/offseason";
import { DRIVES, driveOf, hopedRole, leadership, lineWord, moodParts, moodWord, nameCaptain, promiseRole, room, turnDown } from "@/lib/rebuild/nhl/people";
import { ROLES } from "@/lib/rebuild/nhl/ratings";
import { IR_MIN_DAYS, LTIR_MIN_DAYS, MAX_YEARS_OTHER, MAX_YEARS_OWN, maxSalary, minSalary, offerSheetCost, ROSTER_MAX, RULE_TEXT } from "@/lib/rebuild/nhl/rules";
import { playerOf, type HSave } from "@/lib/rebuild/nhl/season";
import { ARC_LABEL, ARC_NOTE, CARD_GAMES, cardOf, CONF_LABEL, fieldTimeOf, hasCard, hasStage, potentialRead, STAGE_GAMES, TRAIT_NOTE, traitOf, traitRead, traitText } from "@/lib/rebuild/nhl/traits";
import { ATTR_NAME, gaa, GL_ATTRS, money, POS_NAME, pts, seasonLabel, SK_ATTRS, type HPlayer, type HStat } from "@/lib/rebuild/nhl/types";
import { dealText, heightText, injuryText, sv } from "@/lib/rebuild/nhl/view";
import { act, type Update } from "./use-nhl-save";
import { dealFor, writeDeal } from "./nhl-office";
import { Clock, Cta, Empty, Face, Flag, Ghost, Plate, RatingBar, Rule, Section, Sheet, StatRow, Stepper } from "./nhl-ui";

interface P { save: HSave; p: HPlayer; update: Update }

export function PlayerSheet({ save, id, onClose, update, goTrade }: { save: HSave; id: string | undefined; onClose: () => void; update: Update; goTrade: (deal: string) => void }) {
  const p = id ? playerOf(save, id) : undefined;
  return (
    <Sheet open={!!id} onClose={onClose} title={p?.n ?? "Player"} team={save.teams[p?.t ?? save.team] ?? save.teams[save.team]}>
      {p ? <Card key={p.id} save={save} p={p} update={update} goTrade={goTrade} /> : <Empty title="He's out of the league" hint="Retired players and prospects nobody drafted drop off the list." />}
    </Sheet>
  );
}

function Card({ save, p, update, goTrade }: P & { goTrade: (deal: string) => void }) {
  const mine = p.t === save.team;
  const team = save.teams[p.t];
  const prospect = p.st === "dp";
  const pot = potentialRead(save, p);
  const role = ROLES[p.role];
  const s = save.stats[p.id];
  const po = save.post[p.id];
  const st = room(save);
  const trophies = Object.entries(save.awards ?? {}).flatMap(([y, a]) => (Object.keys(AWARDS) as AwardKey[]).filter((k) => a[k]?.id === p.id).map((k) => `${AWARDS[k].n} ${seasonLabel(Number(y))}`));
  const where = prospect ? `${p.lg ?? ""}${p.club ? `, ${p.club}` : ""}` : p.st === "fa" ? "Free agent" : p.st === "ahl" ? team?.ahl : p.st === "out" ? `${p.club ?? "Elsewhere"} (rights: ${team?.ab})` : team?.n;
  return (
    <>
      <div className="flex items-start gap-3">
        <Face p={p} team={team} size={84} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1">{st.c === p.id && <Flag tone="gold">Captain</Flag>}{st.a.includes(p.id) && <Flag>Alternate</Flag>}{p.tr && <Flag tone="bad">Wants a trade</Flag>}{hasStage(p) && <Flag tone="gold">Big Stage</Flag>}{p.st === "ltir" && <><Flag tone="bad">Long-term IR</Flag><Hard w="nhl.ltir" now={`${p.n} is on it now.`} /></>}{p.st === "ir" && <><Flag tone="bad">Injured reserve</Flag><Hard w="nhl.ir" now={`${p.n} is on it now.`} /></>}</div>
          <div className="mt-1 text-sm font-semibold leading-snug">{POS_NAME[p.p]}{role ? ` · ${role.label}` : ""}</div>
          <div className="text-xs leading-relaxed text-muted-foreground">{where}{p.j ? ` · #${p.j}` : ""}<br />{p.age}, {heightText(p.ht)}, {p.wt} lb, {p.p === "G" ? "catches" : "shoots"} {p.sh === "L" ? "left" : "right"}{p.nat ? ` · ${p.nat}` : ""}<br />{p.dr?.[2] ? `Drafted ${p.dr[0]}, no. ${p.dr[2]}` : prospect ? `${p.dr?.[0]} draft, ranked ${p.rk}` : "Undrafted"}</div>
        </div>
        <Plate v={p.ovr} size="xl" />
      </div>
      {p.inj && <div className="nh-box mt-3 flex items-center gap-3 p-2.5"><Clock days={p.inj.d} /><span className="text-sm">{injuryText(p)}</span></div>}
      <Moves save={save} p={p} update={update} goTrade={goTrade} />
      {mine && p.tr && st.told[p.id] !== save.season && <Request save={save} p={p} update={update} goTrade={goTrade} />}
      <Talks save={save} p={p} update={update} />

      {!prospect && (
        <Section title="This season">
          {s?.gp ? <Stats p={p} s={s} /> : <p className="text-sm text-muted-foreground">{p.st === "ahl" ? "With the AHL team. No NHL games yet." : "No NHL games yet."}</p>}
          {po?.gp ? <><p className="mb-1 mt-3 text-xs font-semibold text-muted-foreground">Playoffs</p><Stats p={p} s={po} /></> : null}
          {trophies.length > 0 && <p className="mt-2 text-xs text-primary">{trophies.join(", ")}</p>}
        </Section>
      )}
      <Section title="How he grows">
        <StatRow cells={[{ label: "Now", v: p.ovr }, { label: "Could be", v: pot.text, sub: pot.exact ? "Known" : "Scouts' range" }, { label: "Read", v: <span className="text-base">{traitText(traitRead(save, p))}</span>, sub: CONF_LABEL[traitRead(save, p).conf] }]} />
        <Growth save={save} p={p} />
        {p.rh && p.rh.length > 1 && <div className="mt-3 flex items-center gap-3"><Spark points={p.rh.map((x) => x[1])} w={150} h={34} /><span className="text-xs text-muted-foreground">{p.rh[0]?.[1]} in {seasonLabel(p.rh[0]?.[0] ?? save.season)} to {p.ovr} now</span></div>}
      </Section>
      <Section title="Skills">
        {(p.p === "G" ? GL_ATTRS : SK_ATTRS).filter((k) => p.a[k] != null && (k !== "fo" || p.p === "C")).map((k) => <RatingBar key={k} label={ATTR_NAME[k]} v={p.a[k] ?? 0} />)}
        <p className="mt-1.5 text-[11px] text-muted-foreground">The thin mark is an average NHL regular.</p>
        {role && <p className="mt-2 text-sm">{role.note}</p>}
      </Section>
      {mine && !prospect && p.st !== "out" && <Mood save={save} p={p} update={update} />}
      <Section title="Contract"><Deal save={save} p={p} /></Section>
      {!!p.yrs?.length && (
        <Section title="Career">
          <div className="flex pb-1 text-[11px] font-semibold text-muted-foreground"><span className="w-16">Season</span><span className="flex-1">Team</span>{(p.p === "G" ? ["GP", "W", "SV%"] : ["GP", "G", "A", "P"]).map((h) => <span key={h} className="w-10 text-right">{h}</span>)}</div>
          <div className="nh-list">{[...p.yrs].reverse().map((y, i) => <div key={i} className="flex py-1.5 text-sm tabular-nums"><span className="w-16 text-muted-foreground">{seasonLabel(y[0])}</span><span className="min-w-0 flex-1 leading-snug">{y[2]}{y[1] !== "NHL" ? ` (${y[1]})` : ""}</span>{(p.p === "G" ? [y[3], y[4], `.${String(y[5]).padStart(3, "0")}`] : [y[3], y[4], y[5], y[4] + y[5]]).map((v, j) => <span key={j} className="w-10 text-right">{v}</span>)}</div>)}</div>
          <CareerLine save={save} p={p} />
        </Section>
      )}
    </>
  );
}
function CareerLine({ save, p }: Omit<P, "update">) {
  const c = careerOf(save, p.id);
  if (!c.gp) return null;
  return <p className="mt-2 text-xs text-muted-foreground">NHL career: {c.gp.toLocaleString("en-US")} games, {p.p === "G" ? `${c.w ?? 0} wins, ${c.so ?? 0} shutouts` : `${c.g ?? 0} goals, ${c.a ?? 0} assists, ${pts(c)} points`}.</p>;
}
const n = (v: number | undefined, w: string) => `${v ?? 0} ${w}${v === 1 ? "" : "s"}`;
function Stats({ p, s }: { p: HPlayer; s: HStat }) {
  const gp = s.gp ?? 1;
  return p.p === "G" ? (
    <StatRow cells={[{ label: "Record", v: `${s.w ?? 0}-${s.l ?? 0}-${s.otl ?? 0}` }, { label: "Save %", v: sv(s) }, { label: "Goals against", v: gaa(s).toFixed(2), sub: `${s.so ?? 0} shutout${s.so === 1 ? "" : "s"}` }]} />
  ) : (
    <>
      <StatRow cells={[{ label: "Games", v: gp }, { label: "Goals", v: s.g ?? 0 }, { label: "Assists", v: s.a ?? 0 }, { label: "Points", v: pts(s) }]} />
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{((s.toi ?? 0) / gp / 60).toFixed(1)} minutes a night, {s.sog ?? 0} shots, {(s.pm ?? 0) > 0 ? `+${s.pm}` : (s.pm ?? 0)}, {n(s.ppp, "power-play point")}, {n(s.hit, "hit")}, {n(s.blk, "block")}, {n(s.pim, "penalty minute")}{(s.fow ?? 0) + (s.fol ?? 0) > 60 ? `, ${Math.round(((s.fow ?? 0) / ((s.fow ?? 0) + (s.fol ?? 0))) * 100)}% on faceoffs` : ""}.</p>
    </>
  );
}
function Growth({ save, p }: Omit<P, "update">) {
  const r = traitRead(save, p);
  const card = cardOf(p);
  const t = traitOf(p);
  if (r.tier == null) return <p className="mt-3 text-sm text-muted-foreground">Your scouts haven't seen enough of him to say how he'll grow.</p>;
  const games = fieldTimeOf(p);
  return (
    <div className="mt-3 space-y-1.5 text-sm">
      <p>{TRAIT_NOTE[r.tier]}</p>
      {r.arc != null && p.age < 28 && <p className="text-muted-foreground">{ARC_LABEL[r.arc]}: {ARC_NOTE[r.arc]}</p>}
      {hasCard(p) ? <p><b>Calling Card, {card.n}.</b> {card.note}{hasStage(p) ? " He's better still in the playoffs." : ""}</p> : r.conf === "known" && t >= 2 ? <p className="text-muted-foreground">Calling Card in {Math.max(1, Math.ceil(CARD_GAMES[t] - games))} more NHL games.</p> : null}
      {hasCard(p) && t === 3 && !hasStage(p) && <p className="text-muted-foreground">Big Stage in {Math.max(1, Math.ceil(STAGE_GAMES - games))} more.</p>}
    </div>
  );
}

function Deal({ save, p }: Omit<P, "update">) {
  if (!p.k) return <p className="text-sm">{dealText(save, p)}.{p.st === "out" && p.rt ? ` You need to sign him by June 1, ${p.rt >= 9999 ? "of his last college year" : p.rt}.` : ""}</p>;
  const from = Math.max(0, save.season - p.k.s);
  const c = clauseOf(p, save.season);
  const rows = p.k.cap.slice(from).map((v, i) => ({ y: p.k!.s + from + i, v, cl: p.k!.cl?.[from + i] }));
  return (
    <>
      <div className="flex gap-1.5">{rows.slice(0, 8).map((r) => <div key={r.y} className="min-w-0 flex-1 border-t-[3px] border-[var(--tm-ink)] bg-surface px-1 py-1.5 text-center"><div className="text-[10px] text-muted-foreground">{seasonLabel(r.y).slice(2)}</div><div className="nh-num mt-1 text-[clamp(.8rem,3.6vw,1.05rem)]">{money(r.v)}</div>{r.cl && <div className="mt-0.5 text-[9px] text-muted-foreground">{r.cl === "M" ? "List" : r.cl}</div>}</div>)}</div>
      <p className="mt-2 text-xs text-muted-foreground">{arcadeOn() ? (p.k.ex === "U" ? "Then he can sign anywhere." : "Then you keep first rights to him.") : `Then ${p.k.ex === "U" ? "unrestricted" : "restricted"}.`}{p.t === save.team && <Hard w={p.k.ex === "U" ? "nhl.ufa" : "nhl.rfa"} now={`${p.n}'s deal ends after ${seasonLabel(p.k.s + p.k.cap.length - 1)}.`} />} {p.k.k === "elc" ? <>Entry-level deal.<Hard w="nhl.elc" /> </> : ""}{p.st !== "out" ? <>{waiverExempt(save, p) ? (arcadeOn() ? "Safe to send to the AHL." : "Doesn't need waivers to go to the AHL.") : arcadeOn() ? "Send him to the AHL and other teams get a day to take him." : "Needs waivers to go to the AHL."}<Hard w="nhl.waivers" /></> : ""}</p>
      {c && <Rule>{c === "NMC" ? RULE_TEXT.nmc : c === "NTC" ? RULE_TEXT.ntc : RULE_TEXT.mntc}<Hard w="nhl.nmc" /></Rule>}
    </>
  );
}

// ---------------------------------------------------------------- moves

function Moves({ save, p, update, goTrade }: P & { goTrade: (deal: string) => void }) {
  const mine = p.t === save.team;
  const wait = save.waivers.some((w) => w.id === p.id);
  const btns: { t: string; f: () => void; solid?: boolean }[] = [];
  const watch = save.watch?.includes(p.id);
  if (p.st === "dp") btns.push({ t: watch ? "Stop watching" : "Watch him closely", f: () => update((s) => void (s.watch = watch ? (s.watch ?? []).filter((x) => x !== p.id) : [...(s.watch ?? []), p.id])) });
  if (mine) {
    if (p.st === "nhl" && !p.inj) btns.push({ t: "Send to the AHL", f: () => void (async () => {
      if (!waiverExempt(save, p) && save.phase !== "offseason" && !(await askConfirm({ title: `Put ${p.n} on waivers?`, description: "Every other team gets a day to claim him. If one does, he's gone.", confirmLabel: "Send him down" }))) return;
      if (save.phase === "offseason") update((s) => { const q = playerOf(s, p.id); if (q && clauseOf(q, s.season) !== "NMC") q.st = "ahl"; });
      else act(update, (s) => sendDown(s, p.id));
    })() });
    if (p.st === "ahl" && !wait) btns.push({ t: "Call him up", f: () => act(update, (s) => callUp(s, p.id), `${p.n} is with the NHL team.`) });
    if (p.st === "nhl" && p.inj && p.inj.d >= IR_MIN_DAYS) btns.push({ t: "Injured reserve", f: () => act(update, (s) => placeOnIR(s, p.id, false), "Injured reserve. His roster spot is open.") });
    if ((p.st === "nhl" || p.st === "ir") && p.inj && p.inj.d >= LTIR_MIN_DAYS) btns.push({ t: "Long-term injured reserve", f: () => act(update, (s) => placeOnIR(s, p.id, true), "Long-term injured reserve. You get cap room while he's out.") });
    if ((p.st === "ir" || p.st === "ltir") && !p.inj) btns.push({ t: "Bring him back", f: () => act(update, (s) => activate(s, p.id), `${p.n} is back.`), solid: true });
    if (p.st === "out" && !p.k && !p.xp) btns.push({ t: "Sign his entry-level deal", f: () => act(update, (s) => signEntry(s, p.id)), solid: true });
    if (p.xp?.[1] === "R" && !p.k && p.qo == null) btns.push({ t: "Qualify him", f: () => update((s) => void qualify(s, p.id)) });
  }
  if (p.t >= 0 && p.st !== "dp" && (save.phase === "offseason" || (save.phase === "season" && save.day <= save.deadline)) && (p.k || p.st === "out"))
    btns.push({ t: mine ? "Trade him" : "Trade for him", f: () => { if (mine) { const t = (save.team + 1) % 32; goTrade(writeDeal({ a: save.team, b: t, aGive: [{ k: "p", id: p.id }], bGive: [] })); } else goTrade(dealFor(save, p)); } });
  const buy = mine && save.phase === "offseason" && p.k && !p.inj ? buyoutOf(save, p) : null;
  if (buy && buy.saved > 0) btns.push({ t: "Buy him out", f: () => void (async () => {
    if (await askConfirm({ title: `Buy out ${p.n}?`, description: `Saves ${money(buy.saved)} this season. He counts ${money(buy.amt[0] ?? 0)} now and stays on the books through ${seasonLabel(save.season + buy.amt.length - 1)}.`, confirmLabel: "Buy him out", destructive: true })) act(update, (s) => doBuyout(s, p.id));
  })() });
  if (!btns.length && !wait) return null;
  return <div className="mt-3">{wait && <p className="mb-2 text-sm">{arcadeOn() ? "Other teams have until tomorrow to take him." : "On waivers until tomorrow."}<Hard w="nhl.waivers" /></p>}<div className="grid grid-cols-2 gap-2">{btns.map((b) => <Ghost key={b.t} onClick={b.f} {...(b.solid ? { solid: true } : {})}>{b.t}</Ghost>)}</div></div>;
}

function Request({ save, p, update, goTrade }: P & { goTrade: (deal: string) => void }) {
  const line = Math.min(hopedRole(p), 3);
  return (
    <Section title="He wants out">
      <div className="nh-box p-3">
        <p className="text-sm">{moodParts(save, p).filter((x) => x.v < 0).slice(0, 2).map((x) => x.label).join(". ") || "He'd like a fresh start"}.</p>
        <div className="mt-2.5 space-y-2">
          <Ghost className="w-full" onClick={() => { let t = ""; update((s) => void (t = promiseRole(s, p.id, line))); toast(t); }}>Promise him {p.p === "G" ? (line === 1 ? "the starter's job" : "regular starts") : `a spot on the ${lineWord(p, line)}`}</Ghost>
          <Ghost className="w-full" onClick={() => goTrade("")}>Look for a trade</Ghost>
          <Ghost className="w-full" onClick={() => { let t = ""; update((s) => void (t = turnDown(s, p.id))); toast(t); }}>Tell him no</Ghost>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">A promise is judged over his next 15 games. Break it and the whole room hears about it.</p>
      </div>
    </Section>
  );
}

function Mood({ save, p, update }: P) {
  const m = Math.round(p.mo ?? 60);
  const parts = moodParts(save, p);
  const st = room(save);
  return (
    <Section title="How he feels" action={<span className="text-xs font-semibold">{moodWord(m)}</span>}>
      <div className="h-2 bg-surface-2"><div className="h-full" style={{ width: `${m}%`, background: m < 45 ? "var(--destructive)" : m >= 64 ? "var(--success)" : "var(--tm-ink)" }} /></div>
      <div className="nh-list mt-2">{parts.map((x) => <div key={x.label} className="flex items-center py-1.5 text-sm"><span className="flex-1">{x.label}</span><span className={`nh-num text-base ${x.v > 0 ? "text-success" : "text-destructive"}`}>{x.v > 0 ? `+${x.v}` : x.v}</span></div>)}</div>
      <p className="mt-1.5 text-xs text-muted-foreground">Cares most about: {DRIVES[driveOf(p)].label.toLowerCase()}. {DRIVES[driveOf(p)].note} Leadership {leadership(p)}.{st.promise[p.id] ? ` You promised him the ${lineWord(p, st.promise[p.id]!.line)} (${st.promise[p.id]!.games} of 15 games).` : ""}</p>
      {st.c !== p.id && p.p !== "G" && p.st === "nhl" && <Ghost className="mt-2 w-full" onClick={() => void (async () => { const old = playerOf(save, st.c ?? ""); if (await askConfirm({ title: `Make ${p.n} captain?`, description: old && old.t === save.team ? `${old.n} loses the C and will take it hard.` : "The team doesn't have a captain now.", confirmLabel: "Give him the C" })) { let t = ""; update((s) => void (t = nameCaptain(s, p.id))); toast.success(t); } })()}>Make him captain</Ghost>}
    </Section>
  );
}

// ---------------------------------------------------------------- contract talks

type Kind = "own" | "extend" | "free" | "sheet";
function talkKind(save: HSave, p: HPlayer): Kind | null {
  const mine = p.t === save.team;
  if (save.phase === "playoffs") return null;
  if (mine && p.xp && !p.k) return "own";
  if (mine && save.phase === "season" && p.k && yearsLeft(p, save.season) === 1 && lastSeason(p.k) === save.season) return "extend";
  if (p.st === "fa") return "free";
  if (!mine && p.qo != null && !p.k && save.off?.stage === "market") return "sheet";
  return null;
}
function Talks({ save, p, update }: P) {
  const kind = talkKind(save, p);
  if (!kind) return null;
  return <Talk key={kind} save={save} p={p} update={update} kind={kind} />;
}
function Talk({ save, p, update, kind }: P & { kind: Kind }) {
  const season = kind === "extend" ? save.season + 1 : save.season;
  const own = kind === "own" || kind === "extend";
  const rfa = kind === "own" ? p.xp?.[1] === "R" : kind === "extend" ? p.k?.ex === "R" : false;
  const ask = useMemo(() => askOf(save, p, season, own, rfa), [save, p, season, own, rfa]);
  const [aav, setAav] = useState(kind === "sheet" ? Math.round((ask.aav * 1.1) / 25) * 25 : ask.aav);
  const [years, setYears] = useState(ask.years);
  const v = judgeOffer(save, p, save.team, aav, years, season, own, rfa);
  const s = capSheet(save, save.team);
  const step = aav >= 5000 ? 250 : aav >= 2000 ? 100 : 50;
  const max = own ? MAX_YEARS_OWN : MAX_YEARS_OTHER;
  const cost = kind === "sheet" ? offerSheetCost(aav, season).text : "";
  const full = kind === "free" && save.phase === "season" && s.nhl >= rosterMax(save) && p.ovr >= 70;
  const title = { own: "Re-sign him", extend: "Extend him", free: "Make an offer", sheet: "Offer sheet" }[kind];
  const send = () => {
    if (full) return void toast.error(`Your roster is full (${ROSTER_MAX}). Send someone down first.`);
    if (kind === "sheet") {
      let note = "";
      let ok = false;
      let got = false;
      update((x) => { const r = offerSheet(x, p.id, aav, years); ok = r.ok; note = r.ok ? r.note : r.why; got = r.ok && !r.matched; });
      if (got) celebrate({ tag: "Signed", title: p.n, sub: "They let him go" });
      else if (ok) toast(note);
      else toast.error(note);
      return;
    }
    if (act(update, (x) => signPlayer(x, p.id, x.team, aav, years, { restricted: rfa }))) celebrate({ tag: kind === "free" ? "Signed" : "Re-signed", title: p.n, sub: `${years} year${years === 1 ? "" : "s"}, ${money(aav)} a year` });
  };
  return (
    <Section title={kind === "sheet" ? <>{title}<Hard w="nhl.sheet" now={`If they don't match, it costs you ${cost}.`} /></> : title}>
      <div className="nh-box p-3">
        <p className="text-sm">He wants about <b>{money(ask.aav)}</b> a year for {ask.years} year{ask.years === 1 ? "" : "s"}.{kind === "extend" ? ` It starts in ${seasonLabel(season)}.` : ""}</p>
        <Stepper label="A year" value={money(aav)} onDown={() => setAav(Math.max(minSalary(season), aav - step))} onUp={() => setAav(Math.min(maxSalary(season), aav + step))} downOff={aav <= minSalary(season)} upOff={aav >= maxSalary(season)} />
        <Stepper label="Years" value={years} onDown={() => setYears(years - 1)} onUp={() => setYears(years + 1)} downOff={years <= 1} upOff={years >= max} />
        <div className="mt-1.5 h-2 bg-surface-2"><div className="h-full" style={{ width: `${Math.max(3, v.score)}%`, background: v.ok ? "var(--success)" : v.score > 35 ? "var(--warning)" : "var(--destructive)" }} /></div>
        <p className="mt-1.5 text-sm">{v.ok ? "He'd sign this. " : "Not yet. "}{v.why}</p>
        {kind === "sheet" && <p className="mt-1.5 text-xs text-muted-foreground">If they don't match, it costs you {cost}.</p>}
        {kind !== "extend" && <p className="mt-1.5 text-xs text-muted-foreground">{save.phase === "offseason" ? `Cap room after this: ${money(s.cap - s.total - aav)}.` : `You can add ${money(Math.max(0, s.canAdd))} today.`}</p>}
        <div className="mt-3"><Cta disabled={!v.ok} onClick={send}>{kind === "sheet" ? "Send the offer sheet" : "Offer it"}</Cta></div>
      </div>
      {rfa && arbEligible(p) && kind === "own" && <Rule>{RULE_TEXT.arb}</Rule>}
      {kind === "sheet" && <Rule>{RULE_TEXT.sheet}</Rule>}
    </Section>
  );
}

