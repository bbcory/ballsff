/** Rebuild NHL — Home: where you stand, the one thing to do next, and what needs you. Changes with the time of year. */
import { TeamObject } from "@/components/rebuild/app/stage";
import { useState } from "react";
import { ArrowRightLeft, CalendarDays, HeartPulse, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AlertRow, celebrate } from "../ui";
import { decisions, gameInterest, hands, isKeyNight, JOBS, liveOffers, rosterProblem, stepDay, stopFor } from "@/lib/rebuild/nhl/assistant";
import { GOAL_TEXT, jobWord, takeJob } from "@/lib/rebuild/nhl/owner";
import { moodWord, room } from "@/lib/rebuild/nhl/people";
import { compareRows, dayText, gamesOn, moodOf, nextGame, playerOf, playoffField, ROUND_NAME, standings, type HSave, type Series } from "@/lib/rebuild/nhl/season";
import { shortDay } from "@/lib/rebuild/nhl/store";
import { executeTrade } from "@/lib/rebuild/nhl/trade";
import { pickWord, tradeAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "../sure";
import { lastName } from "../kit";
import type { HGame } from "@/lib/rebuild/nhl/types";
import { goalieText, injuryText, lastGames, ordinal, otText, resultFor } from "@/lib/rebuild/nhl/view";
import type { Roll, Update, Work } from "./use-nhl-save";
import { Clock, Cta, Face, Ghost, Mark, Plate, Rule, Section, SecLink, Toggle } from "./nhl-ui";
import { AssetLine } from "./nhl-office";
import { SummerDesk } from "./nhl-summer";

export type Go = (n: { tab?: "hub" | "team" | "office" | "draft" | "league"; view?: string | undefined; deal?: string | undefined }) => void;
export interface HomeProps {
  save: HSave;
  update: Update;
  work: Work;
  roll: Roll;
  busy: string | null;
  openPlayer: (id: string) => void;
  openGame: (id: string) => void;
  go: Go;
  bench: () => void;
}

export function NhlHome(props: HomeProps) {
  const { save } = props;
  return (
    <>
      <Boards save={save} />
      {save.owner?.fired ? <JobHunt {...props} /> : save.phase === "offseason" ? <SummerDesk {...props} /> : <SeasonDesk {...props} />}
      {!save.owner?.fired && <OwnerCard save={save} />}
      <Assistant {...props} />
      <News {...props} />
    </>
  );
}

function Boards({ save }: { save: HSave }) {
  const t = save.teams[save.team]!;
  const rows = standings(save);
  const r = rows[save.team]!;
  const div = rows.filter((x) => save.teams[x.t]?.div === t.div).sort(compareRows);
  const place = div.findIndex((x) => x.t === save.team) + 1;
  const last = lastGames(save, save.team, 10);
  const summer = save.phase === "offseason";
  return (
    <div className="rx-hq">
      <div className="flex items-center">
        <TeamObject sport="nhl" ab={t.ab} size={112} className="my-1 ml-2 shrink-0" />
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 pb-2 pt-3">
          <div><div className="nh-num text-[2.1rem]">{r.w}-{r.l}-{r.otl}</div><div className="mt-1 text-[11px] text-muted-foreground">{summer ? `Last season, ${r.pts} points` : `${r.pts} points`}</div></div>
          <div className="min-w-0 text-right"><div className="font-display text-base leading-none">{r.gp ? `${ordinal(place)} · ` : ""}{t.div}</div><div className="mt-1 text-[11px] leading-tight text-muted-foreground">{r.gp ? `Goals ${r.gf}-${r.ga}${r.strk && !summer ? ` · ${r.strk}` : ""}` : "Season opens tonight"}</div></div>
        </div>
      </div>
      {last.length > 0 && !summer && (
        <div className="flex gap-1 px-3 pb-3 pt-1" role="img" aria-label="Last ten games, newest on the right">
          {last.map((g) => { const x = resultFor(g, save.team); return <span key={g.id} className="nh-res" data-r={x}>{x === "O" ? "OT" : x}</span>; })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the season

function SeasonDesk({ save, update, work, roll, busy, openPlayer, openGame, go, bench }: HomeProps) {
  const [more, setMore] = useState(false);
  const po = save.phase === "playoffs";
  const today = gamesOn(save, save.day).find((g) => g.h === save.team || g.a === save.team);
  const next = today ?? nextGame(save);
  const bad = rosterProblem(save);
  const capOnly = !!bad && bad.includes("cap");
  const stuck = bad && (!hands(save, "roster") || capOnly || po) ? bad : null;
  const out = po && !next;
  const ds = decisions(save).filter((d) => d.t !== stuck);
  const key = today && isKeyNight(save, today);
  const r = standings(save)[save.team]!;

  /** Play days until `until` says stop, or something needs you. */
  const sim = (until: (s: HSave, days: number) => boolean, keyNights: boolean) => {
    let days = 0;
    let why: string | null = null;
    let cup: number | undefined;
    roll(
      (s) => {
        const was = s.phase;
        const step = stepDay(s);
        days++;
        if (step.champ != null) cup = step.champ;
        if (s.phase === "offseason" || (was === "season" && s.phase === "playoffs")) return false;
        why = stopFor(s, step, keyNights);
        if (why) return false;
        // Between your playoff rounds, or after you're out, only the calendar stops it.
        return !until(s, days);
      },
      (s) => (s.phase === "playoffs" ? `${ROUND_NAME[(s.po?.round ?? 1) - 1]}…` : `Simming… ${shortDay(s, s.day)}`),
      (s) => {
        if (cup != null) celebrate(cup === s.team ? { tag: "Champions", title: "The Cup is yours", sub: s.teams[cup]?.n, tone: "gold" } : { tag: "Final", title: `${s.teams[cup]?.nick} win the Cup` });
        else if (why) toast(why);
        else if (s.phase === "playoffs" && !po) toast("The regular season is over. The playoffs are next.");
      },
    );
  };
  const tonight = () => {
    const id = today?.id;
    work("Playing tonight's games…", (s) => void stepDay(s), () => id && openGame(id));
  };
  const where = (k: string, id?: string) => (k === "request" && id ? () => openPlayer(id) : k === "offer" ? undefined : k === "deadline" ? () => go({ tab: "office", view: "trade" }) : k === "roster" ? () => go({ tab: "team", view: "roster" }) : undefined);
  const hurt = save.players.filter((p) => p.t === save.team && p.inj && (p.st === "nhl" || p.st === "ir" || p.st === "ltir")).sort((a, b) => b.ovr - a.ovr);
  const desk = [...save.news].reverse().filter((n) => n.s === save.season && ((n.k === "you") || (n.tm === save.team && (n.k === "injury" || n.k === "move" || n.k === "trade")))).slice(0, 6);
  return (
    <>
      <Section title={today ? (po ? "Tonight" : dayText(save, save.day)) : dayText(save, save.day)} {...(key ? { action: <span className="text-xs font-semibold text-primary">Worth watching</span> } : {})}>
        {today ? <Matchup save={save} g={today} openPlayer={openPlayer} /> : <p className="text-sm text-muted-foreground">{out ? "Your season is over. The rest of the playoffs go on." : next ? `No game tonight. Next: ${next.h === save.team ? "home to" : "at"} ${save.teams[next.h === save.team ? next.a : next.h]?.nick} on ${dayText(save, next.d)}.` : po ? "You're waiting on your next opponent." : "The regular season is done."}</p>}
      </Section>
      <div className="mt-3">
        {stuck ? (
          <Cta onClick={() => go(capOnly && !po ? { tab: "office", view: "cap" } : { tab: "team", view: po && capOnly ? "lines" : "roster" })} sub={stuck}>{capOnly ? "Get under the cap" : "Fix your roster"}</Cta>
        ) : (
          <Cta disabled={!!busy} icon={CalendarDays} onClick={() => sim((s) => s.phase === "playoffs" && !out && gamesOn(s, s.day).some((g) => g.h === s.team || g.a === s.team), true)} sub={busy ? undefined : out ? "To the Cup and into the summer" : "Stops when something needs you or a game is worth watching"}>
            {busy ?? (out ? "Play out the playoffs" : po ? "Sim to my next game" : "Sim to my next decision")}
          </Cta>
        )}
      </div>
      {!stuck && !out && (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Ghost disabled={!!busy || !today} onClick={bench}>{save.live ? "Back to the bench" : "Coach this game"}</Ghost>
            <Ghost disabled={!!busy} onClick={today ? tonight : () => sim((s) => gamesOn(s, s.day).some((g) => g.h === s.team || g.a === s.team), false)}>{today ? "Sim tonight" : "To my next game"}</Ghost>
          </div>
          <button type="button" onClick={() => setMore((v) => !v)} className="mt-1 min-h-9 w-full text-xs font-semibold text-muted-foreground">{more ? "Hide these" : "More ways to sim"}</button>
          {more && (
            <div className="grid grid-cols-2 gap-2">
              <Ghost disabled={!!busy} onClick={() => sim((_, d) => d >= 7, false)}>One week</Ghost>
              <Ghost disabled={!!busy} onClick={() => sim((_, d) => d >= 30, false)}>One month</Ghost>
              {!po && save.day < save.deadline && <Ghost disabled={!!busy} onClick={() => sim((s) => s.day >= s.deadline, false)}>To the trade deadline</Ghost>}
              <Ghost disabled={!!busy} onClick={() => sim(() => false, false)}>{po ? "To the Cup" : "To the playoffs"}</Ghost>
            </div>
          )}
        </>
      )}
      {ds.length > 0 && <Section title="Needs you"><div className="space-y-1.5">{ds.map((d, i) => { const f = where(d.k, d.id); return <AlertRow key={i} tone={d.k === "roster" ? "bad" : "warn"} title={d.t} {...(f ? { onClick: f } : {})} />; })}</div></Section>}
      <Offers save={save} update={update} openPlayer={openPlayer} />
      {po ? <Bracket save={save} openGame={openGame} /> : r.gp >= 5 && <Race save={save} go={go} />}
      {hurt.length > 0 && (
        <Section title="Injuries" action={<SecLink onClick={() => go({ tab: "team", view: "roster" })}>Roster</SecLink>}>
          <div className="nh-list">
            {hurt.slice(0, 5).map((p) => (
              <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-3 py-2 text-left">
                <Clock days={p.inj?.d ?? 0} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.n}</span><span className="block text-xs text-muted-foreground">{injuryText(p)}</span></span>
                <Plate v={p.ovr} size="sm" />
              </button>
            ))}
          </div>
        </Section>
      )}
      <RoomCard save={save} go={go} />
      {desk.length > 0 && (
        <Section title="Your desk">
          <div className="nh-list">
            {desk.map((n, i) => {
              const Icon = n.k === "injury" ? HeartPulse : n.k === "you" ? UserRound : ArrowRightLeft;
              return (
                <button key={i} type="button" disabled={!n.p || !playerOf(save, n.p)} onClick={() => n.p && openPlayer(n.p)} className="flex w-full items-start gap-2.5 py-2 text-left text-sm">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${n.k === "injury" ? "text-destructive" : "text-muted-foreground"}`} aria-hidden />
                  <span className="min-w-0 flex-1 leading-snug">{n.t}</span>
                  <span className="shrink-0 pt-0.5 text-[11px] text-muted-foreground">{shortDay(save, n.d)}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}
      <Results save={save} openGame={openGame} go={go} />
    </>
  );
}

function Matchup({ save, g, openPlayer }: { save: HSave; g: HGame; openPlayer: (id: string) => void }) {
  const rows = standings(save);
  const why = gameInterest(save, g).why;
  const s = g.po ? save.po?.rounds[g.po - 1]?.find((x) => (x.hi === g.h && x.lo === g.a) || (x.hi === g.a && x.lo === g.h)) : undefined;
  return (
    <div className="nh-box p-3">
      {[g.a, g.h].map((t) => {
        const r = rows[t]!;
        const mine = t === save.team ? playerOf(save, save.lines.g[0] ?? "") : undefined;
        const gl = mine && !mine.inj ? mine : save.players.filter((p) => p.t === t && p.p === "G" && p.st === "nhl" && !p.inj).sort((a, b) => b.ovr - a.ovr)[0];
        return (
          <div key={t} className="flex items-center gap-2.5 py-1.5">
            <Mark team={save.teams[t]} size={34} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{t === g.h ? "at " : ""}{save.teams[t]?.nick} <span className="font-normal text-muted-foreground">{r.w}-{r.l}-{r.otl}</span></div>
              {gl && <button type="button" onClick={() => openPlayer(gl.id)} className="block max-w-full truncate text-left text-xs text-muted-foreground">{gl.n} · {goalieText((g.po ? save.post : save.stats)[gl.id]) || "In goal"}</button>}
            </div>
            {gl && <Plate v={gl.ovr} />}
          </div>
        );
      })}
      {(why || s) && <div className="mt-1.5 border-t border-border pt-2 text-xs text-muted-foreground">{why}{s ? ` ${seriesText(save, s)}` : ""}</div>}
    </div>
  );
}
export function seriesText(save: HSave, s: Series): string {
  const [a, b] = s.w;
  if (a === b) return a === 0 ? "First to four." : `Tied ${a}-${b}.`;
  const up = save.teams[a > b ? s.hi : s.lo]?.nick;
  return Math.max(a, b) >= 4 ? `${up} won ${Math.max(a, b)}-${Math.min(a, b)}.` : `${up} lead ${Math.max(a, b)}-${Math.min(a, b)}.`;
}

export function Bracket({ save, openGame }: { save: HSave; openGame: (id: string) => void }) {
  const po = save.po;
  if (!po) return null;
  return (
    <Section title="The bracket">
      {[...po.rounds.keys()].reverse().map((rd) => (
        <div key={rd} className="mb-3">
          <div className="mb-1.5 text-xs font-semibold text-muted-foreground">{ROUND_NAME[rd]}</div>
          <div className="grid grid-cols-2 gap-2">
            {(po.rounds[rd] ?? []).map((s, i) => {
              const mine = s.hi === save.team || s.lo === save.team;
              const lastG = [...po.games].reverse().find((x) => x.po === rd + 1 && x.hs != null && ((x.h === s.hi && x.a === s.lo) || (x.h === s.lo && x.a === s.hi)));
              return (
                <button key={i} type="button" disabled={!lastG} onClick={() => lastG && openGame(lastG.id)} className={`border p-2 text-left ${mine ? "border-[var(--tm-ink)]" : "border-border"} ${rd === 3 ? "col-span-2" : ""}`}>
                  {([[s.hi, s.w[0]], [s.lo, s.w[1]]] as const).map(([t, w]) => (
                    <span key={t} className={`flex items-center gap-2 py-0.5 ${Math.max(...s.w) >= 4 && w < 4 ? "opacity-50" : ""}`}>
                      <Mark team={save.teams[t]} size={20} />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold">{save.teams[t]?.nick}</span>
                      <span className="nh-num text-lg">{w}</span>
                    </span>
                  ))}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </Section>
  );
}

/** The playoff race as points above or below the last spot in your conference. */
function Race({ save, go }: { save: HSave; go: Go }) {
  const rows = standings(save);
  const conf = save.teams[save.team]!.conf;
  const { field, divs } = playoffField(save, conf, rows);
  const order = rows.filter((r) => save.teams[r.t]?.conf === conf).sort(compareRows);
  const inn = field.includes(save.team);
  const line = rows[order.filter((r) => field.includes(r.t)).slice(-1)[0]?.t ?? 0]!;
  const first = order.find((r) => !field.includes(r.t));
  const at = order.findIndex((r) => r.t === save.team);
  // The teams around the cut, and the teams around you.
  const cut = first ? order.indexOf(first) : 8;
  const show = order.filter((_, i) => (i >= cut - 2 && i <= cut + 1) || Math.abs(i - at) <= 1);
  const hi = Math.max(...show.map((r) => r.pts));
  const lo = Math.min(...show.map((r) => r.pts)) - 4;
  const me = rows[save.team]!;
  const lead = (divs[save.teams[save.team]!.div] ?? [])[0] === save.team;
  return (
    <Section title={`${conf}ern race`} action={<SecLink onClick={() => go({ tab: "league", view: "standings" })}>Standings</SecLink>}>
      <p className="mb-2 text-sm">{lead ? `You lead the ${save.teams[save.team]!.div}.` : inn ? `You're in, ${me.pts - (first?.pts ?? 0)} point${me.pts - (first?.pts ?? 0) === 1 ? "" : "s"} clear of the first team out.` : line.pts - me.pts <= 0 ? "You're level with the last playoff spot." : `You're ${line.pts - me.pts} point${line.pts - me.pts === 1 ? "" : "s"} out of a playoff spot.`}</p>
      {show.map((r) => (
        <div key={r.t} className="flex items-center gap-2 py-1">
          <Mark team={save.teams[r.t]} size={22} />
          <span className="relative h-4 min-w-0 flex-1 bg-surface-2"><i className="absolute inset-y-0 left-0" style={{ width: `${((r.pts - lo) / Math.max(1, hi - lo)) * 100}%`, background: r.t === save.team ? "var(--tm-ink)" : field.includes(r.t) ? "color-mix(in oklch, var(--foreground) 45%, transparent)" : "color-mix(in oklch, var(--foreground) 18%, transparent)" }} /></span>
          <span className={`nh-num w-9 text-right text-lg ${r.t === save.team ? "" : "text-muted-foreground"}`}>{r.pts}</span>
          <span className="w-12 shrink-0 text-right text-[11px] text-muted-foreground">{84 - r.gp} left</span>
        </div>
      ))}
      <p className="mt-1.5 text-[11px] text-muted-foreground">Brighter bars hold a playoff spot today.</p>
    </Section>
  );
}

function RoomCard({ save, go }: { save: HSave; go: Go }) {
  const m = Math.round(moodOf(save, save.team));
  const c = playerOf(save, room(save).c ?? "");
  const low = save.players.filter((p) => p.t === save.team && p.st === "nhl" && (p.mo ?? 60) < 45).length;
  return (
    <Section title="The room" action={<SecLink onClick={() => go({ tab: "team", view: "room" })}>Open</SecLink>}>
      <div className="flex items-center gap-3">
        <span className="nh-num text-3xl">{m}</span>
        <div className="min-w-0 flex-1 text-sm leading-snug">{moodWord(m)}{low ? `, but ${low} player${low === 1 ? " isn't" : "s aren't"} happy` : ""}.{c ? <span className="block text-xs text-muted-foreground">{c.n} wears the C</span> : <span className="block text-xs text-warning">Nobody wears the C</span>}</div>
        {c && <Face p={c} team={save.teams[save.team]} size={38} />}
      </div>
    </Section>
  );
}

function Results({ save, openGame, go }: { save: HSave; openGame: (id: string) => void; go: Go }) {
  const last = lastGames(save, save.team, 5).reverse();
  if (!last.length) return null;
  return (
    <Section title="Last games" action={<SecLink onClick={() => go({ tab: "league", view: "schedule" })}>Schedule</SecLink>}>
      <div className="nh-list">
        {last.map((g) => {
          const home = g.h === save.team;
          const [us, them] = home ? [g.hs!, g.as!] : [g.as!, g.hs!];
          return (
            <button key={g.id} type="button" onClick={() => openGame(g.id)} className="flex w-full items-center gap-2.5 py-2 text-left text-sm">
              <span className="w-12 shrink-0 text-xs text-muted-foreground">{shortDay(save, g.d)}</span>
              <Mark team={save.teams[home ? g.a : g.h]} size={22} />
              <span className="min-w-0 flex-1 truncate">{home ? "vs" : "at"} {save.teams[home ? g.a : g.h]?.nick}</span>
              <span className={`nh-num text-lg ${us > them ? "text-success" : "text-destructive"}`}>{us > them ? "W" : "L"}</span>
              <span className="nh-num w-14 text-right text-lg">{us}-{them}{otText(g) && <span className="ml-0.5 font-sans text-[10px] text-muted-foreground">{otText(g).trim()}</span>}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function Offers({ save, update, openPlayer }: { save: HSave; update: Update; openPlayer: (id: string) => void }) {
  const live = liveOffers(save);
  if (!live.length) return null;
  return (
    <Section title="Trade offers">
      {live.map((x) => {
        const drop = (s: HSave) => { const st = room(s); st.offers = st.offers.filter((y) => y !== x); };
        return (
          <div key={`${x.d}${x.o.b}`} className="nh-box mb-2 p-3">
            <div className="flex items-center gap-2.5"><Mark team={save.teams[x.o.b]} size={26} /><span className="text-xs leading-snug text-muted-foreground">{x.why}</span></div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div className="min-w-0"><div className="mb-0.5 text-[11px] font-semibold text-muted-foreground">You send</div>{x.o.aGive.map((a, i) => <AssetLine key={i} save={save} a={a} openPlayer={openPlayer} />)}</div>
              <div className="min-w-0"><div className="mb-0.5 text-[11px] font-semibold text-muted-foreground">You get</div>{x.o.bGive.map((a, i) => <AssetLine key={i} save={save} a={a} openPlayer={openPlayer} />)}</div>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Ghost onClick={() => update(drop)}>Say no</Ghost>
              <Ghost solid onClick={async () => { const who = (l: typeof x.o.aGive) => l.map((a) => (a.k === "p" ? lastName(playerOf(save, a.id)?.n ?? "him") : pickWord(a.y, save.season, a.r))); if (!(await sure(() => tradeAsk(who(x.o.aGive), who(x.o.bGive)), "Trade"))) return; update((s) => { executeTrade(s, x.o); drop(s); }); celebrate({ tag: "Traded", title: `Deal with the ${save.teams[x.o.b]?.nick}` }); }}>Make the trade</Ghost>
            </div>
          </div>
        );
      })}
    </Section>
  );
}

function JobHunt({ save, update }: HomeProps) {
  return (
    <Section title="You've been let go">
      <p className="text-sm">The owner has moved on. Three other teams want to talk.</p>
      <div className="nh-list mt-2">
        {(save.owner?.offers ?? []).map((t) => {
          const row = save.history[save.history.length - 1]?.rows[t];
          return (
            <div key={t} className="flex items-center gap-3 py-3">
              <Mark team={save.teams[t]} size={34} />
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{save.teams[t]?.n}</div><div className="text-xs text-muted-foreground">{row ? `${row[1]}-${row[2]}-${row[3]} last season` : ""}</div></div>
              <Ghost onClick={() => update((s) => takeJob(s, t))}>Take it</Ghost>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function OwnerCard({ save }: { save: HSave }) {
  const o = save.owner;
  if (!o) return null;
  const can = save.settings.firing && save.settings.diff !== "sandbox";
  return (
    <Section title="The owner" action={<span className={`text-xs font-semibold ${can && o.job < 25 ? "text-destructive" : ""}`}>{can ? jobWord(o.job) : "Your job is safe"}</span>}>
      <p className="text-sm leading-snug">“{o.note}”</p>
      {save.phase !== "offseason" && <p className="mt-1.5 text-xs text-muted-foreground">This season's goal: <b className="text-foreground">{GOAL_TEXT[o.goal].toLowerCase()}</b>.</p>}
      {can && <div className="mt-2 h-1.5 bg-surface-2"><div className="h-full" style={{ width: `${o.job}%`, background: o.job < 25 ? "var(--destructive)" : "var(--tm-ink)" }} /></div>}
    </Section>
  );
}

function Assistant({ save, update }: HomeProps) {
  return (
    <Section title="Assistant GM">
      <div className="nh-list">{JOBS.map((j) => <Toggle key={j.k} on={hands(save, j.k)} onChange={(v) => update((s) => void ((s.assist ??= {})[j.k] = v))} label={j.label} note={j.note} />)}</div>
      <Rule>Your assistant never makes a trade, never makes a promise and never fires anyone.</Rule>
    </Section>
  );
}

function News({ save, go, openPlayer }: HomeProps) {
  const items = [...save.news].reverse().filter((n) => n.k !== "move" && n.k !== "injury" && n.k !== "you").slice(0, 6);
  if (!items.length) return null;
  return (
    <Section title="Around the league" action={<SecLink onClick={() => go({ tab: "league", view: "news" })}>All news</SecLink>}>
      <div className="nh-list">{items.map((n, i) => <button key={i} type="button" disabled={!n.p || !playerOf(save, n.p)} onClick={() => n.p && openPlayer(n.p)} className="flex w-full items-start gap-2.5 py-2 text-left text-sm leading-snug">{n.tm != null && <Mark team={save.teams[n.tm]} size={20} />}<span className="min-w-0 flex-1">{n.t}</span></button>)}</div>
    </Section>
  );
}

