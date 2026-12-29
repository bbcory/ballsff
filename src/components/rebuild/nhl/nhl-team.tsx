/** Rebuild NHL — Team: the line sheet, the roster, the room and the bench. */
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useState } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { rosterProblem } from "@/lib/rebuild/nhl/assistant";
import { candidates, coachScore, fitFor, fitWord, hireCoach, systemFit, SYSTEMS } from "@/lib/rebuild/nhl/coaches";
import { autoLines, canPlay, dressedSkaters, lineChem, lineProblems, pairChem, unitGrades, unitKey, type Chem, type Lines } from "@/lib/rebuild/nhl/lines";
import { dailyBooks, waiverExempt } from "@/lib/rebuild/nhl/office";
import { callMeeting, hopedRole, leadership, lineWord, meetingBlock, moodParts, moodWord, room, roleNow } from "@/lib/rebuild/nhl/people";
import { RULE_TEXT } from "@/lib/rebuild/nhl/rules";
import { activeOf, moodOf, playerOf, type HSave } from "@/lib/rebuild/nhl/season";
import { potentialRead } from "@/lib/rebuild/nhl/traits";
import { isF, type HCoach, type HPlayer } from "@/lib/rebuild/nhl/types";
import { dealText, injuryText, lastName, seasonText } from "@/lib/rebuild/nhl/view";
import type { Update } from "./use-nhl-save";
import { Chips, Clock, Cta, Empty, Face, Flag, Ghost, Plate, PlayerRow, RatingBar, Rule, Section, Sheet, StatRow, Tabs } from "./nhl-ui";

export const TEAM_VIEWS = ["lines", "roster", "room", "bench"] as const;
export type TeamView = (typeof TEAM_VIEWS)[number];
interface P { save: HSave; update: Update; openPlayer: (id: string) => void }

export function TeamTab({ save, view, setView, update, openPlayer }: P & { view: TeamView; setView: (v: TeamView) => void }) {
  return (
    <>
      <Tabs value={view} onChange={setView} options={[{ v: "lines", label: "Lines" }, { v: "roster", label: "Roster" }, { v: "room", label: "The room" }, { v: "bench", label: "Coach" }]} />
      {view === "lines" && <LineSheet save={save} update={update} openPlayer={openPlayer} />}
      {view === "roster" && <Roster save={save} openPlayer={openPlayer} />}
      {view === "room" && <Room save={save} update={update} openPlayer={openPlayer} />}
      {view === "bench" && <Coach save={save} update={update} />}
    </>
  );
}

// ---------------------------------------------------------------- lines

type Spot = { k: "f" | "d" | "g" | "pp" | "pk"; r: number; i: number };
const at = (l: Lines, s: Spot): string => (s.k === "g" ? (l.g[s.i] ?? "") : (l[s.k][s.r]?.[s.i] ?? ""));
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const FW = ["LW", "C", "RW"];

function LineSheet({ save, update, openPlayer }: P) {
  const [view, setView] = useState<"even" | "special">("even");
  const [spot, setSpot] = useState<Spot | null>(null);
  const [why, setWhy] = useState<{ title: string; c: Chem } | null>(null);
  const l = save.lines;
  const roster = activeOf(save, save.team);
  const by = (id: string) => (id ? playerOf(save, id) : undefined);
  const bad = lineProblems(l, roster);
  const auto = !!save.assist?.lines;
  /** Put a player in a spot. If he's already on that part of the sheet, the two swap. */
  const put = (s: Spot, id: string) => {
    update((x) => {
      const cur = at(x.lines, s);
      const next: Lines = JSON.parse(JSON.stringify(x.lines)) as Lines;
      const swap = (rows: string[][]) => {
        for (const row of rows) for (let i = 0; i < row.length; i++) if (row[i] === id) row[i] = cur;
      };
      if (s.k === "g") {
        const j = next.g.indexOf(id);
        if (j >= 0) next.g[j] = cur;
        next.g[s.i] = id;
      } else {
        const dressed = new Set(dressedSkaters(next));
        if (s.k === "f" || s.k === "d") {
          swap(next.f);
          swap(next.d);
          (next[s.k][s.r] as string[])[s.i] = id;
          // Someone new to the lineup takes the special-teams work of the man he replaced.
          if (!dressed.has(id)) for (const u of [...next.pp, ...next.pk]) for (let i = 0; i < u.length; i++) if (u[i] === cur) u[i] = id;
        } else {
          const u = next[s.k][s.r] as string[];
          const j = u.indexOf(id);
          if (j >= 0) u[j] = cur;
          else for (const v of next[s.k]) for (let i = 0; i < v.length; i++) if (v !== u && v[i] === id) v[i] = cur;
          u[s.i] = id;
        }
      }
      x.lines = next;
      // Your hand on the sheet: the coach stops resetting it.
      if (x.assist?.lines) x.assist.lines = false;
    });
    if (auto) toast("You're setting the lines now. Your coach will leave them alone.");
    setSpot(null);
  };
  const slot = (s: Spot, label: string) => {
    const p = by(at(l, s));
    return (
      <button key={`${s.k}${s.r}${s.i}`} type="button" className="nh-slot" data-bad={!p || !canPlay(p) ? "1" : undefined} onClick={() => setSpot(s)}>
        <span className="text-[10px] font-semibold text-muted-foreground">{label}</span>
        {p ? <Face p={p} team={save.teams[save.team]} size={36} /> : <span className="h-9 w-9 border border-dashed border-border" />}
        <span className="w-full truncate text-[12px] font-semibold leading-tight">{p ? lastName(p.n) : "Empty"}</span>
        {p && <Plate v={p.ovr} size="sm" />}
      </button>
    );
  };
  const tag = (c: Chem, title: string) => <button type="button" onClick={() => setWhy({ title, c })} className={`min-h-8 text-xs font-semibold ${c.pct >= 1 ? "text-success" : c.pct < 0 ? "text-destructive" : "text-muted-foreground"}`}>Chemistry {c.pct > 0 ? "+" : ""}{c.pct}%</button>;
  const spare = roster.filter((p) => !dressedSkaters(l).includes(p.id) && !l.g.includes(p.id));
  return (
    <>
      {bad.length > 0 && <div className="mb-3 border-l-[3px] border-destructive pl-3 text-sm">{bad.slice(0, 3).map((b) => <p key={b}>{b}</p>)}</div>}
      <div className="flex items-center justify-between gap-2">
        <Chips value={view} onChange={setView} options={[{ v: "even", label: "Five on five" }, { v: "special", label: "Special teams" }]} />
        <Ghost className="shrink-0 !min-h-9 text-xs" onClick={() => { update((x) => void (x.lines = autoLines(activeOf(x, x.team), x.coaches[x.team]))); toast("Your coach filled the sheet."); }}>Coach's lines</Ghost>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">{auto ? "Your coach resets this before every game. Change a spot and it's yours." : "This sheet is yours. Injuries are filled in for you."}</p>
      {view === "even" ? (
        <>
          {l.f.map((row, r) => {
            const ps = row.map(by).filter((p): p is HPlayer => !!p);
            const c = lineChem(ps, r, save.chem[unitKey(row)] ?? 0);
            const g = unitGrades(ps);
            return (
              <div key={r} className="nh-unit mt-4">
                <div className="mb-1 flex items-center gap-2"><span className="flex-1 font-display text-base">{["First line", "Second line", "Third line", "Fourth line"][r]}</span><span className="text-[11px] text-muted-foreground">Off {g.off} · Def {g.def}</span>{tag(c, `${["First", "Second", "Third", "Fourth"][r]} line`)}</div>
                <div className="grid grid-cols-3 gap-1.5">{row.map((_, i) => slot({ k: "f", r, i }, FW[i] ?? ""))}</div>
              </div>
            );
          })}
          <div className="mt-5 grid gap-4">
            {l.d.map((row, r) => {
              const ps = row.map(by).filter((p): p is HPlayer => !!p);
              const c = pairChem(ps, save.chem[unitKey(row)] ?? 0);
              return (
                <div key={r} className="nh-unit">
                  <div className="mb-1 flex items-center gap-2"><span className="flex-1 font-display text-base">{["First pair", "Second pair", "Third pair"][r]}</span>{tag(c, `${["First", "Second", "Third"][r]} pair`)}</div>
                  <div className="grid grid-cols-2 gap-1.5">{row.map((_, i) => slot({ k: "d", r, i }, i === 0 ? "Left" : "Right"))}</div>
                </div>
              );
            })}
          </div>
          <div className="nh-unit mt-5"><div className="mb-1 font-display text-base">In goal</div><div className="grid grid-cols-2 gap-1.5">{[0, 1].map((i) => slot({ k: "g", r: 0, i }, i === 0 ? "Starter" : "Backup"))}</div></div>
          <Rule>The backup takes most second nights of back-to-backs, whoever you list first.</Rule>
        </>
      ) : (
        <>
          {l.pp.map((row, r) => <div key={r} className="nh-unit mt-4"><div className="mb-1 font-display text-base">Power play {r + 1}</div><div className="grid grid-cols-5 gap-1">{row.map((_, i) => slot({ k: "pp", r, i }, i === 4 ? "Point" : i === 3 && r === 1 ? "Point" : "Fwd"))}</div></div>)}
          {l.pk.map((row, r) => <div key={r} className="nh-unit mt-4"><div className="mb-1 font-display text-base">Penalty kill {r + 1}</div><div className="grid grid-cols-4 gap-1.5">{row.map((_, i) => slot({ k: "pk", r, i }, i < 2 ? "Fwd" : "D"))}</div></div>)}
        </>
      )}
      {spare.length > 0 && <Section title="Not dressed"><div className="nh-list">{spare.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={p.inj ? injuryText(p) : seasonText(save, p) || "Healthy"} right={<Plate v={p.ovr} />} />)}</div></Section>}
      {spot && <PickSpot save={save} spot={spot} onClose={() => setSpot(null)} put={put} openPlayer={openPlayer} />}
      <Sheet open={!!why} onClose={() => setWhy(null)} title={why?.title ?? ""} team={save.teams[save.team]}>
        {why && <><div className="nh-num text-4xl">{why.c.pct > 0 ? "+" : ""}{why.c.pct}%</div><p className="mt-1 text-sm text-muted-foreground">Added to how this group plays together.</p><div className="nh-list mt-3">{why.c.parts.map((x) => <div key={x.label} className="flex py-2 text-sm"><span className="flex-1">{x.label}</span><span className={`nh-num text-base ${x.pct > 0 ? "text-success" : x.pct < 0 ? "text-destructive" : ""}`}>{x.pct > 0 ? "+" : ""}{x.pct}</span></div>)}</div><Rule>Leave a group together for 20 games and it earns the full bonus. Every change starts the count again.</Rule></>}
      </Sheet>
    </>
  );
}
function PickSpot({ save, spot, onClose, put, openPlayer }: { save: HSave; spot: Spot; onClose: () => void; put: (s: Spot, id: string) => void; openPlayer: (id: string) => void }) {
  const cur = playerOf(save, at(save.lines, spot));
  const dressed = new Set(dressedSkaters(save.lines));
  const ok = (p: HPlayer) => (spot.k === "g" ? p.p === "G" : p.p !== "G") && (spot.k === "pp" || spot.k === "pk" ? dressed.has(p.id) : spot.k === "f" ? isF(p.p) : spot.k === "d" ? p.p === "D" : true) && (spot.k !== "pk" || (spot.i < 2 ? isF(p.p) : p.p === "D"));
  const list = activeOf(save, save.team).filter((p) => canPlay(p) && ok(p) && p.id !== cur?.id).sort((a, b) => b.ovr - a.ovr);
  const now = (p: HPlayer) => (dressed.has(p.id) || save.lines.g.includes(p.id) ? (p.p === "G" ? cap(lineWord(p, roleNow(save, p))) : `${cap(lineWord(p, roleNow(save, p)))} now`) : "Not dressed");
  return (
    <Sheet open onClose={onClose} title="Who goes here?" team={save.teams[save.team]}>
      {cur && <><PlayerRow save={save} p={cur} onClick={() => openPlayer(cur.id)} tag={<Flag>Here now</Flag>} sub={seasonText(save, cur) || "No games yet"} right={<Plate v={cur.ovr} />} /></>}
      <Section title="Put in"><div className="nh-list">{list.map((p) => <button key={p.id} type="button" onClick={() => put(spot, p.id)} className="block w-full text-left active:bg-surface"><PlayerRow save={save} p={p} pos={p.p === "D" || p.p === "G" ? undefined : `${{ C: "C", L: "LW", R: "RW" }[p.p]}`} sub={`${now(p)}${seasonText(save, p) ? ` · ${seasonText(save, p)}` : ""}`} right={<Plate v={p.ovr} />} /></button>)}</div></Section>
    </Sheet>
  );
}

// ---------------------------------------------------------------- roster

function Roster({ save, openPlayer }: Omit<P, "update">) {
  const [view, setView] = useState<"nhl" | "ahl" | "out">("nhl");
  const all = save.players.filter((p) => p.t === save.team);
  const nhl = all.filter((p) => p.st === "nhl");
  const ir = all.filter((p) => p.st === "ir" || p.st === "ltir").sort((a, b) => (a.inj?.d ?? 0) - (b.inj?.d ?? 0));
  const ahl = all.filter((p) => p.st === "ahl").sort((a, b) => b.ovr - a.ovr);
  const out = all.filter((p) => p.st === "out").sort((a, b) => potentialRead(save, b).mid - potentialRead(save, a).mid);
  const books = dailyBooks(save, save.team);
  const bad = rosterProblem(save);
  // One quiet "?" for the whole list, on the first man it applies to.
  const firstSafe = nhl.filter((p) => isF(p.p) && !p.inj && !p.tr && waiverExempt(save, p)).sort((a, b) => b.ovr - a.ovr)[0]?.id;
  const safe = arcadeOn() ? "Safe to send down" : "Exempt";
  const group = (t: string, list: HPlayer[]) => <Section title={`${t} (${list.length})`}><div className="nh-list">{list.sort((a, b) => b.ovr - a.ovr).map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={p.inj ? undefined : p.tr ? <Flag tone="bad">Wants out</Flag> : waiverExempt(save, p) ? <span className="inline-flex items-center"><Flag>{safe}</Flag>{p.id === firstSafe && <Hard w="nhl.waivers" now={`${p.n} can go to the AHL without any team claiming him.`} />}</span> : undefined} sub={p.inj ? injuryText(p) : `${p.age} · ${seasonText(save, p) || "No games yet"}`} note={dealText(save, p)} right={<>{p.inj && <Clock days={p.inj.d} />}<Plate v={p.ovr} /></>} />)}</div></Section>;
  return (
    <>
      <StatRow cells={[{ label: "NHL roster", v: books.nhl, sub: save.phase === "season" && save.day > save.deadline ? "No limit now" : "23 at most", tone: books.nhl > 23 && save.phase === "season" && save.day <= save.deadline ? "bad" : undefined }, { label: "Contracts", v: books.contracts, sub: "50 at most" }, { label: "Injured lists", v: ir.length }]} />
      {bad && <p className="mt-3 border-l-[3px] border-destructive pl-3 text-sm">{bad} Tap a player to send him down, call one up or use injured reserve.</p>}
      <div className="mt-3"><Chips value={view} onChange={setView} options={[{ v: "nhl", label: "NHL" }, { v: "ahl", label: `AHL (${ahl.length})` }, { v: "out", label: `Prospects (${out.length})` }]} /></div>
      {view === "nhl" && <>{group("Forwards", nhl.filter((p) => isF(p.p)))}{group("Defense", nhl.filter((p) => p.p === "D"))}{group("Goalies", nhl.filter((p) => p.p === "G"))}{ir.length > 0 && group("Injured reserve", ir)}<Rule>{RULE_TEXT.waivers} “{safe}” players go up and down freely.</Rule><Rule>{RULE_TEXT.ir}<Hard w="nhl.ir" now={`You have ${ir.length} on injured lists.`} /></Rule></>}
      {view === "ahl" && <Section title={save.teams[save.team]?.ahl ?? "AHL"}><div className="nh-list">{ahl.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={save.waivers.some((w) => w.id === p.id) ? <Flag tone="bad">On waivers</Flag> : waiverExempt(save, p) ? <Flag>{safe}</Flag> : undefined} sub={`${p.age} · could be ${potentialRead(save, p).text}`} note={dealText(save, p)} right={<Plate v={p.ovr} />} />)}</div></Section>}
      {view === "out" && <Section title="Rights you hold">{out.length ? <div className="nh-list">{out.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={p.k ? <Flag tone="good">Signed</Flag> : undefined} sub={`${p.age} · could be ${potentialRead(save, p).text}`} note={`${p.club ?? ""}${p.lg ? ` (${p.lg})` : ""}${!p.k && p.rt && p.rt < 9999 ? ` · sign by June 1, ${p.rt}` : ""}`} right={<Plate v={p.ovr} />} />)}</div> : <Empty title="No prospects elsewhere" />}<Rule>{RULE_TEXT.rights}</Rule></Section>}
    </>
  );
}

// ---------------------------------------------------------------- the room

function Room({ save, update, openPlayer }: P) {
  const st = room(save);
  const m = Math.round(moodOf(save, save.team));
  const men = activeOf(save, save.team).sort((a, b) => (a.mo ?? 60) - (b.mo ?? 60));
  const block = meetingBlock(save);
  const letters = [st.c, ...st.a].map((id) => playerOf(save, id ?? "")).filter((p): p is HPlayer => !!p && p.t === save.team);
  return (
    <>
      <Section title="Morale"><div className="flex items-end gap-3"><span className="nh-num text-5xl">{m}</span><span className="pb-1 text-sm">{moodWord(m)}</span></div><div className="mt-2 h-2 bg-surface-2"><div className="h-full" style={{ width: `${m}%`, background: "var(--tm-ink)" }} /></div><p className="mt-2 text-xs text-muted-foreground">A happy room plays a little harder. An unhappy player asks for more money, then for a trade.</p></Section>
      <Section title="Letters"><div className="grid grid-cols-3 gap-2">{letters.map((p, i) => <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="nh-box flex min-w-0 flex-col items-center gap-1.5 px-1 py-2.5"><span className="nh-num text-xl text-primary">{i === 0 && p.id === st.c ? "C" : "A"}</span><Face p={p} team={save.teams[save.team]} size={42} /><span className="w-full truncate text-center text-xs font-semibold">{lastName(p.n)}</span><span className="text-[11px] text-muted-foreground">Leads {leadership(p)}</span></button>)}</div><p className="mt-2 text-xs text-muted-foreground">A strong captain lifts everyone. Open a player to give him the C.</p></Section>
      <Section title="Players' meeting"><Ghost className="w-full" disabled={!!block} onClick={() => { let t = ""; update((s) => void (t = callMeeting(s))); toast(t); }}>Call a meeting</Ghost><p className="mt-1.5 text-xs text-muted-foreground">{block ?? "It helps most in a losing streak with a captain they listen to. It can also fall flat."}</p></Section>
      <Section title="Everyone, unhappiest first"><div className="nh-list">{men.map((p) => { const w = moodParts(save, p)[0]; const v = Math.round(p.mo ?? 60); return <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} tag={p.tr ? <Flag tone="bad">Wants out</Flag> : st.promise[p.id] ? <Flag tone="gold">Promised</Flag> : undefined} sub={w ? w.label : "Nothing on his mind"} note={`Expects the ${lineWord(p, hopedRole(p))}`} right={<span className={`nh-num w-8 text-right text-xl ${v < 45 ? "text-destructive" : v >= 64 ? "text-success" : ""}`}>{v}</span>} />; })}</div></Section>
    </>
  );
}

// ---------------------------------------------------------------- the coach

function Grades({ c }: { c: HCoach }) {
  return <><RatingBar label="Offense" v={c.off} /><RatingBar label="Defense" v={c.def} /><RatingBar label="Special teams" v={c.st} /><RatingBar label="Developing players" v={c.dev} /></>;
}
function Coach({ save, update }: Omit<P, "openPlayer">) {
  const [open, setOpen] = useState(false);
  const c = save.coaches[save.team] as HCoach;
  const f = systemFit(save, save.team);
  const list = open ? candidates(save).sort((a, b) => coachScore(b) - coachScore(a)) : [];
  const years = save.season - c.y + 1;
  const fire = async (n: HCoach) => {
    if (!(await askConfirm({ title: `Fire ${c.n} and hire ${n.n}?`, description: `${save.phase === "offseason" ? "" : "The owner doesn't like a change in the middle of a season. "}${n.sys !== c.sys ? "A new system costs your lines half their chemistry." : "He plays the same system, so your lines keep their chemistry."}`, confirmLabel: "Make the change" }))) return;
    let t = "";
    update((s) => void (t = hireCoach(s, n.n)));
    toast.success(t);
    setOpen(false);
  };
  return (
    <>
      <Section title={c.n}>
        <p className="mb-2 text-xs text-muted-foreground">{c.real && c.y <= 2027 ? "" : years <= 1 ? "In his first year here. " : `${years} years behind your bench. `}{c.vet >= 65 ? "Trusts veterans over kids." : c.vet <= 35 ? "Gives young players a chance." : "Plays whoever has earned it."}</p>
        <Grades c={c} />
      </Section>
      <Section title={`System: ${SYSTEMS[c.sys].label}`}>
        <p className="text-sm">{SYSTEMS[c.sys].note} It wants {SYSTEMS[c.sys].wants}.</p>
        <p className={`mt-1.5 text-sm font-semibold ${f >= 0.35 ? "text-success" : f <= -0.35 ? "text-destructive" : ""}`}>{fitWord(f)} with this roster, compared with the rest of the league.</p>
      </Section>
      <Section title="Make a change">
        {!open ? <Cta onClick={() => { update((s) => void candidates(s)); setOpen(true); }}>See who's available</Cta> : <div className="nh-list">{list.map((n) => <div key={n.n} className="py-3"><div className="flex items-center gap-2"><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{n.n}</div><div className="text-xs text-muted-foreground">{SYSTEMS[n.sys].label} · {fitWord(fitFor(save, save.team, n.sys)).toLowerCase()}</div></div><Ghost onClick={() => void fire(n)}>Hire</Ghost></div><div className="mt-1.5"><Grades c={n} /></div></div>)}</div>}
      </Section>
    </>
  );
}

