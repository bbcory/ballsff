/** Rebuild MLB — Home: the board, the one thing to do next, and what needs you. Changes with the time of year. */
import { TeamObject } from "@/components/rebuild/app/stage";
import { useState } from "react";
import { ArrowRightLeft, CalendarDays, HeartPulse, Trophy, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AlertRow, celebrate } from "../ui";
import { advanceDay, decisions, draftDue, gameInterest, rosterProblem, stopHere, type Decision } from "@/lib/rebuild/mlb/flow";
import { advanceWinter } from "@/lib/rebuild/mlb/offseason";
import { GOAL_TEXT, takeJob } from "@/lib/rebuild/mlb/people";
import { getPlayer } from "@/lib/rebuild/mlb/roster";
import { dateLabel, keyDays } from "@/lib/rebuild/mlb/rules";
import { divisionOrder, gamesBack, myGameToday, nextStarter, type GameRec, type MlbSave, type Series } from "@/lib/rebuild/mlb/season";
import { executeTrade, hardBlocks } from "@/lib/rebuild/mlb/trade";
import { tradeAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "../sure";
import { lastName } from "../kit";
import { DIV_NAME, FINISH, lastGames, LG, ordinal, ROUND, seasonText } from "@/lib/rebuild/mlb/view";
import type { Roll, Update, Work } from "./use-mlb-save";
import { Cta, Ghost, Mark, Plate, Rule, Section, SecLink, Slots, Toggle } from "./mlb-ui";
import { WinterDesk } from "./mlb-winter";

export interface HomeProps {
  save: MlbSave;
  update: Update;
  work: Work;
  roll: Roll;
  busy: string | null;
  openPlayer: (id: string) => void;
  openGame: (id: string) => void;
  go: (n: { tab?: "hub" | "team" | "office" | "draft" | "league"; view?: string | undefined; deal?: string | undefined }) => void;
  manage: (from?: number) => void;
}

export function MlbHome(props: HomeProps) {
  const { save } = props;
  return (
    <>
      <BoardHeader save={save} />
      {save.owner?.fired ? <JobHunt {...props} /> : save.phase === "winter" ? <WinterDesk {...props} /> : save.phase === "over" ? <SeasonDone {...props} /> : <SeasonDesk {...props} />}
      {!save.owner?.fired && <OwnerCard save={save} />}
      <Assistant {...props} />
      <News save={save} go={props.go} openPlayer={props.openPlayer} />
    </>
  );
}

function BoardHeader({ save }: { save: MlbSave }) {
  const t = save.teams[save.team]!;
  const r = save.rec[save.team]!;
  const winter = save.phase === "winter";
  const order = divisionOrder(save, t.lg, t.div);
  const place = order.indexOf(save.team) + 1;
  const last = winter ? [] : lastGames(save, save.team, 10);
  return (
    <div className="rx-hq">
      <div className="flex items-center">
        <TeamObject sport="mlb" ab={t.ab} size={112} className="my-1 ml-2 shrink-0" />
        <div className="min-w-0 flex-1 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <Slots v={winter ? `${t.w}-${t.l}` : `${r.w}-${r.l}`} size="2.1rem" />
            <div className="min-w-0 text-right">
              <div className="font-display text-base leading-none">{winter ? `${save.history.length ? "Last season" : `${save.season - 1} season`}` : `${r.gp ? `${ordinal(place)} · ` : ""}${LG[t.lg]} ${DIV_NAME[t.div]}`}</div>
              <div className="mt-1 text-[11px] leading-tight text-muted-foreground">{winter ? (FINISH[t.po] ?? "") : r.gp ? `Runs ${r.rs}–${r.ra} · ${place === 1 ? "leading" : `${gamesBack(save, save.team, order[0]!)} back`}` : "Opening Day"}</div>
            </div>
          </div>
        </div>
      </div>
      {last.length > 0 && (
        <div className="flex gap-[3px] px-3 pb-2.5 pt-2" role="img" aria-label="Last ten games, newest on the right">
          {last.map((g) => {
            const won = (g.h === save.team ? g.hs! > g.as! : g.as! > g.hs!);
            return <span key={g.id} className="mb-tile" data-r={won ? "W" : "L"}>{won ? "W" : "L"}</span>;
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the season

function SeasonDesk({ save, update, work, roll, busy, openPlayer, openGame, go, manage }: HomeProps) {
  const [more, setMore] = useState(false);
  const g = myGameToday(save);
  const post = save.phase === "post";
  const ds = decisions(save);
  const played = g ? undefined : post ? save.post?.series.flatMap((s) => s.games).find((x) => x.day === save.post?.day && x.hs != null && (x.h === save.team || x.a === save.team)) : save.games.find((x) => x.day === save.day && x.hs != null && (x.h === save.team || x.a === save.team));
  const bad = rosterProblem(save);
  const draft = draftDue(save) && !save.assist["draft"];
  const kd = keyDays(save.day0);
  const say = (d: Decision | null) => d && toast(d.t);
  /** Play days until `until` says stop (or something needs you). */
  const sim = (until: (s: MlbSave, days: number) => boolean, gameStop?: number) => {
    let days = 0;
    let end: Decision | null = null;
    roll(
      (s) => {
        if (s.phase !== "season" && s.phase !== "post") return false;
        const was = s.phase;
        advanceDay(s);
        days++;
        end = stopHere(s, gameStop);
        if (end || (was === "season" && s.phase === "post") || until(s, days)) {
          setTimeout(() => say(end), 60);
          return false;
        }
        return true;
      },
      (s) => (s.phase === "post" ? "Playing October…" : `Simming… ${dateLabel(s.day0, s.day)}`),
    );
  };
  const where = (d: Decision) => (d.k === "draft" ? () => go({ tab: "draft", view: "draft" }) : d.k === "deadline" || d.k === "offer" ? () => go({ tab: "office", view: "trade" }) : d.k === "lineup" ? () => go({ tab: "team", view: "roster" }) : d.k === "people" ? () => { const i = [...save.inbox].reverse().find((x) => x.k === "people"); if (i?.id) openPlayer(i.id); } : undefined);
  // Out: never seeded, or a series already lost. A club with a first-round bye is still in.
  const out = post && (![0, 1].some((l) => save.post?.seeds[l]?.includes(save.team)) || !!save.post?.series.some((s) => (s.hi === save.team || s.lo === save.team) && s.w[s.hi === save.team ? 1 : 0] > s.len / 2));
  const inbox = [...save.inbox].reverse().slice(0, 6);
  return (
    <>
      {g ? <Section title={post ? "Tonight" : dateLabel(save.day0, save.day)}><Matchup save={save} g={g} openPlayer={openPlayer} /></Section> : <Section title={post ? "October" : dateLabel(save.day0, save.day)}><p className="text-sm text-muted-foreground">{played ? `Final: ${save.teams[played.a]?.nick} ${played.as}, ${save.teams[played.h]?.nick} ${played.hs}. The rest of the league still plays today.` : post ? (out ? "Your season is over. The rest of October plays on." : "You're waiting on your next opponent.") : "No game today."}</p></Section>}

      <div className="mt-3">
        {draft ? (
          <Cta onClick={() => go({ tab: "draft", view: "draft" })} sub="The season waits until your picks are in">Go to the draft</Cta>
        ) : bad ? (
          <Cta onClick={() => go({ tab: "team", view: "roster" })} sub={bad}>Fix your roster</Cta>
        ) : (
          <Cta disabled={!!busy} icon={CalendarDays} onClick={() => sim(() => false, post ? (out ? undefined : 60) : 60)} sub={busy ? undefined : "Stops when something needs you or a big game comes up"}>
            {busy ?? (post && out ? "Play out October" : "Sim to my next decision")}
          </Cta>
        )}
      </div>
      {!draft && !bad && (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Ghost disabled={!!busy || !g} onClick={() => manage()}>Manage it</Ghost>
            <Ghost disabled={!!busy || !g} onClick={() => manage(7)}>Take over in the 7th</Ghost>
            <Ghost
              disabled={!!busy}
              onClick={() => {
                const id = g ? String(g.id) : null;
                work("Playing today's games…", (s) => void advanceDay(s));
                if (id) setTimeout(() => openGame(id), 350);
              }}
            >
              {played ? "Finish the day" : "Sim today"}
            </Ghost>
          </div>
          <button type="button" onClick={() => setMore((v) => !v)} className="mt-1 min-h-9 w-full text-xs font-semibold text-muted-foreground">{more ? "Fewer ways to sim" : "More ways to sim"}</button>
          {more && (
            <div className="grid grid-cols-2 gap-2">
              <Ghost disabled={!!busy} onClick={() => sim((_, d) => d >= 7)}>One week</Ghost>
              <Ghost disabled={!!busy} onClick={() => sim((_, d) => d >= 30)}>One month</Ghost>
              {!post && save.day < kd.deadline && <Ghost disabled={!!busy} onClick={() => sim((s) => s.day >= kd.deadline)}>To the trade deadline</Ghost>}
              <Ghost disabled={!!busy} onClick={() => sim((s) => s.phase !== save.phase)}>{post ? "To the champion" : "To October"}</Ghost>
            </div>
          )}
        </>
      )}

      {ds.length > 0 && (
        <Section title="Needs you">
          <div className="space-y-1.5">{ds.map((d, i) => { const f = where(d); return <AlertRow key={i} tone={d.k === "lineup" ? "bad" : "warn"} title={d.t} {...(f ? { onClick: f } : {})} />; })}</div>
        </Section>
      )}
      <Offers save={save} update={update} openPlayer={openPlayer} />
      {post ? <Bracket save={save} openGame={openGame} /> : <Race save={save} go={go} />}
      {inbox.length > 0 && (
        <Section title="Your desk">
          <div className="mb-list">
            {inbox.map((i, k) => {
              const Icon = i.k === "injury" ? HeartPulse : i.k === "people" ? UserRound : ArrowRightLeft;
              return (
                <button key={k} type="button" disabled={!i.id} onClick={() => i.id && openPlayer(i.id)} className="flex w-full items-start gap-2.5 py-2 text-left text-sm">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${i.k === "injury" ? "text-destructive" : "text-muted-foreground"}`} aria-hidden />
                  <span className="min-w-0 flex-1 leading-snug">{i.t}</span>
                  <span className="shrink-0 pt-0.5 text-[11px] text-muted-foreground">{dateLabel(save.day0, i.d)}</span>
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

function Matchup({ save, g, openPlayer }: { save: MlbSave; g: GameRec; openPlayer: (id: string) => void }) {
  const gi = gameInterest(save, g);
  const s = save.post?.series.find((x) => x.games.includes(g));
  return (
    <div className="mb-box p-3">
      {[g.a, g.h].map((t) => {
        const sp = getPlayer(save, nextStarter(save, t).id);
        const r = save.rec[t]!;
        return (
          <div key={t} className="flex items-center gap-2.5 py-1.5">
            <Mark team={save.teams[t]} size={36} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{t === g.h ? "at " : ""}{save.teams[t]?.nick} <span className="font-normal text-muted-foreground">{r.w}-{r.l}</span></div>
              {sp && <button type="button" onClick={() => openPlayer(sp.id)} className="block max-w-full truncate text-left text-xs text-muted-foreground">{sp.n}, {sp.th}HP{seasonText(save, sp) ? ` · ${seasonText(save, sp)}` : ""}</button>}
            </div>
            {sp && <Plate v={sp.ovr} />}
          </div>
        );
      })}
      <div className="mt-1.5 border-t border-border pt-2 text-xs text-muted-foreground">
        {s ? `${ROUND[s.rd]}, game ${g.n}. ${seriesText(save, s)}` : `${save.teams[g.h]?.park}${gi.why ? ` · ${gi.why}` : ""}`}
      </div>
    </div>
  );
}
export function seriesText(save: MlbSave, s: Series): string {
  const [a, b] = s.w;
  const need = Math.floor(s.len / 2) + 1;
  if (a === b) return a === 0 ? `First to ${need} wins.` : `Tied ${a}-${b}.`;
  const up = save.teams[a > b ? s.hi : s.lo]?.nick;
  return Math.max(a, b) === need ? `${up} won ${Math.max(a, b)}-${Math.min(a, b)}.` : `${up} lead ${Math.max(a, b)}-${Math.min(a, b)}.`;
}

export function Bracket({ save, openGame }: { save: MlbSave; openGame: (id: string) => void }) {
  const post = save.post;
  if (!post) return null;
  return (
    <Section title="The bracket">
      {[3, 2, 1, 0].filter((rd) => post.series.some((s) => s.rd === rd)).map((rd) => (
        <div key={rd} className="mb-3">
          <div className="mb-1.5 text-xs font-semibold text-muted-foreground">{ROUND[rd]}</div>
          <div className="grid grid-cols-2 gap-2">
            {post.series.filter((s) => s.rd === rd).map((s) => {
              const mine = s.hi === save.team || s.lo === save.team;
              const lastG = [...s.games].reverse().find((x) => x.hs != null);
              return (
                <button key={s.key} type="button" disabled={!mine || !lastG} onClick={() => lastG && openGame(String(lastG.id))} className={`border p-2 text-left ${mine ? "border-[var(--tm-ink)]" : "border-border"} ${rd === 3 ? "col-span-2" : ""}`}>
                  {([[s.hi, s.w[0]], [s.lo, s.w[1]]] as const).map(([t, w], i) => (
                    <span key={i} className="flex items-center gap-2 py-0.5">
                      <Mark team={save.teams[t]} size={20} />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold">{save.teams[t]?.nick}</span>
                      <span className="mb-num text-lg">{w}</span>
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

/** The division race as distance: how many games behind the leader each club is. */
function Race({ save, go }: { save: MlbSave; go: HomeProps["go"] }) {
  const t = save.teams[save.team]!;
  const order = divisionOrder(save, t.lg, t.div);
  if ((save.rec[save.team]?.gp ?? 0) < 5) return null;
  const lead = order[0]!;
  const far = Math.max(8, ...order.map((x) => gamesBack(save, x, lead)));
  return (
    <Section title={`${LG[t.lg]} ${DIV_NAME[t.div]} race`} action={<SecLink onClick={() => go({ tab: "league", view: "standings" })}>Standings</SecLink>}>
      {order.map((x) => {
        const gb = gamesBack(save, x, lead);
        return (
          <div key={x} className="flex items-center gap-2 py-1">
            <span className="relative h-7 min-w-0 flex-1">
              <i className="absolute inset-x-0 top-1/2 h-px bg-border" />
              <span className="absolute top-0" style={{ left: `calc(${(1 - gb / far) * 100}% - ${(1 - gb / far) * 2.1}rem)` }}><Mark team={save.teams[x]} size={28} /></span>
            </span>
            <span className={`w-20 shrink-0 text-right text-xs tabular-nums ${x === save.team ? "font-bold" : "text-muted-foreground"}`}>{save.rec[x]!.w}-{save.rec[x]!.l}<br />{gb ? `${gb} back` : "leads"}</span>
          </div>
        );
      })}
    </Section>
  );
}

function Results({ save, openGame, go }: { save: MlbSave; openGame: (id: string) => void; go: HomeProps["go"] }) {
  const last = lastGames(save, save.team, 5).reverse();
  if (!last.length || save.phase === "post") return null;
  return (
    <Section title="Last games" action={<SecLink onClick={() => go({ tab: "league", view: "schedule" })}>Schedule</SecLink>}>
      <div className="mb-list">
        {last.map((g) => {
          const home = g.h === save.team;
          const [us, them] = home ? [g.hs!, g.as!] : [g.as!, g.hs!];
          return (
            <button key={g.id} type="button" onClick={() => openGame(String(g.id))} className="flex w-full items-center gap-2.5 py-2 text-left text-sm">
              <span className="w-12 shrink-0 text-xs text-muted-foreground">{dateLabel(save.day0, g.day)}</span>
              <Mark team={save.teams[home ? g.a : g.h]} size={22} />
              <span className="min-w-0 flex-1 truncate">{home ? "vs" : "at"} {save.teams[home ? g.a : g.h]?.nick}</span>
              <span className={`mb-num text-lg ${us > them ? "text-success" : "text-destructive"}`}>{us > them ? "W" : "L"}</span>
              <span className="mb-num w-12 text-right text-lg">{us}-{them}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

export function Offers({ save, update, openPlayer }: { save: MlbSave; update: Update; openPlayer: (id: string) => void }) {
  const live = (save.offersIn ?? []).map((o, i) => ({ o, i })).filter(({ o }) => save.day - o.d <= 7 && [...o.fromA, ...o.fromB].every((id) => (getPlayer(save, id)?.t ?? -1) === (o.fromA.includes(id) ? o.a : o.b)) && !hardBlocks(save, o).length);
  if (!live.length) return null;
  const chip = (id: string) => { const p = getPlayer(save, id); return p ? <button key={id} type="button" onClick={() => openPlayer(id)} className="flex w-full items-center gap-2 py-1 text-left"><span className="mb-pos">{p.p}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.n}</span><Plate v={p.ovr} size="sm" /></button> : null; };
  return (
    <Section title="Trade offers">
      {live.map(({ o, i }) => (
        <div key={i} className="mb-box mb-2 p-3">
          <div className="flex items-center gap-2"><Mark team={save.teams[o.b]} size={26} /><span className="text-xs leading-snug text-muted-foreground">{o.why}</span></div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="min-w-0"><div className="text-[11px] font-semibold text-muted-foreground">You send</div>{o.fromA.map(chip)}</div>
            <div className="min-w-0"><div className="text-[11px] font-semibold text-muted-foreground">You get</div>{o.fromB.map(chip)}</div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Ghost onClick={() => update((s) => void s.offersIn?.splice(i, 1))}>Say no</Ghost>
            <Ghost className="!border-foreground !bg-foreground text-background" onClick={async () => { const who = (ids: string[]) => ids.map((id) => lastName(getPlayer(save, id)?.n ?? "him")); if (!(await sure(() => tradeAsk(who(o.fromA), who(o.fromB)), "Trade"))) return; update((s) => { const d = s.offersIn?.[i]; if (d) { executeTrade(s, d); s.offersIn?.splice(i, 1); } }); celebrate({ tag: "Traded", title: `Deal with the ${save.teams[o.b]?.nick}` }); }}>Make the trade</Ghost>
          </div>
        </div>
      ))}
    </Section>
  );
}

// ---------------------------------------------------------------- after October

function SeasonDone({ save, work, busy, openGame }: HomeProps) {
  const h = save.history[save.history.length - 1];
  const champ = save.teams[h?.champ ?? 0];
  return (
    <>
      <Section title={`${save.season} is in the books`}>
        <div className="mb-box flex items-center gap-3 p-3">
          <Trophy className="h-7 w-7 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1"><div className="font-display text-xl leading-tight">{champ?.n}</div><div className="text-xs text-muted-foreground">World Series champions over the {save.teams[h?.runner ?? 0]?.nick}</div></div>
          <Mark team={champ} size={38} />
        </div>
        <p className="mt-3 text-sm">You finished {h?.w}-{h?.l}, {ordinal(h?.place ?? 1)} in the division. {FINISH[h?.po ?? 0]}.</p>
      </Section>
      <div className="mt-3"><Cta disabled={!!busy} onClick={() => work("Counting the votes…", (s) => void advanceWinter(s))} sub="Awards, the owner's verdict, then the winter">{busy ?? "Start the winter"}</Cta></div>
      <Bracket save={save} openGame={openGame} />
    </>
  );
}

function JobHunt({ save, update }: HomeProps) {
  return (
    <Section title="You've been let go">
      <p className="text-sm">{save.owner?.note} The club is moving on. Three others want to talk.</p>
      <div className="mb-list mt-2">
        {(save.owner?.offers ?? []).map((t) => (
          <div key={t} className="flex items-center gap-3 py-3">
            <Mark team={save.teams[t]} size={36} />
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{save.teams[t]?.n}</div><div className="text-xs text-muted-foreground">{save.teams[t]?.w}-{save.teams[t]?.l} last season</div></div>
            <Ghost onClick={() => update((s) => void takeJob(s, t))}>Take it</Ghost>
          </div>
        ))}
      </div>
    </Section>
  );
}

function OwnerCard({ save }: { save: MlbSave }) {
  const o = save.owner;
  if (!o) return null;
  const word = o.job >= 75 ? "Secure" : o.job >= 45 ? "Steady" : o.job >= 25 ? "Under pressure" : "On the edge";
  return (
    <Section title="The owner" action={<span className={`text-xs font-semibold ${o.job < 25 ? "text-destructive" : ""}`}>{save.settings.firing && save.settings.difficulty !== "sandbox" ? word : "Job is safe"}</span>}>
      <p className="text-sm leading-snug">“{o.note}”</p>
      <p className="mt-1.5 text-xs text-muted-foreground">This year's goal: <b className="text-foreground">{GOAL_TEXT[o.goal].toLowerCase()}</b>, about {o.wins} wins.</p>
      {save.settings.firing && save.settings.difficulty !== "sandbox" && <div className="mt-2 h-1.5 bg-surface-2"><div className="h-full" style={{ width: `${o.job}%`, background: o.job < 25 ? "var(--destructive)" : "var(--tm-ink)" }} /></div>}
    </Section>
  );
}

function Assistant({ save, update }: HomeProps) {
  const set = (k: string) => (v: boolean) => update((s) => void (s.assist[k] = v));
  return (
    <Section title="Assistant GM">
      <div className="mb-list">
        <Toggle on={!!save.assist["roster"]} onChange={set("roster")} label="Daily roster moves" note="Injured list, call-ups and the 26-man limit. You can still make any move yourself." />
        <Toggle on={!!save.assist["draft"]} onChange={set("draft")} label="The July draft" note="Your scouts make all 20 picks." />
        <Toggle on={!!save.assist["fa"]} onChange={set("fa")} label="Free agency" note="Signs players who help, inside the owner's budget." />
      </div>
      <Rule>Your assistant never trades and never makes promises.</Rule>
    </Section>
  );
}

function News({ save, go, openPlayer }: { save: MlbSave; go: HomeProps["go"]; openPlayer: (id: string) => void }) {
  const items = [...save.news].reverse().slice(0, 5);
  if (!items.length) return null;
  return (
    <Section title="Around the league" action={<SecLink onClick={() => go({ tab: "league", view: "news" })}>All news</SecLink>}>
      <div className="mb-list">{items.map((n, i) => <button key={i} type="button" disabled={!n.id} onClick={() => n.id && openPlayer(n.id)} className="block w-full py-2 text-left text-sm leading-snug">{n.t}</button>)}</div>
    </Section>
  );
}
