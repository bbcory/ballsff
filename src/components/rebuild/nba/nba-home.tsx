/**
 * Rebuild NBA — Home. The team's desk for today: where you stand, the one thing to do next
 * (tonight's game, the next stretch of the schedule, the offseason step), what needs you,
 * and what's going on around the league. Facts and sentences come from lib/rebuild/nba/brief.ts.
 */
import { newsWords } from "@/lib/rebuild/news-words";
import { apart } from "@/lib/rebuild/team-colors";
import { Hard } from "../hard";
import { portionsOf, whole } from "@/lib/rebuild/portions";
import { TeamObject } from "@/components/rebuild/app/stage";
import { useState } from "react";
import { CalendarDays, ChevronRight, FastForward, Play, Tv, ClipboardList } from "lucide-react";
import { useHoopPrefs } from "./gameday/prefs";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { AMOUNTS } from "@/lib/rebuild/nba/play/franchise";
import { toast } from "sonner";
import { AlertRow, Empty, Flag, Form, Ghost, Plate } from "../ui";
import { Court, NbBadge, NbClock, NbCta, NbLink, NbRow, NbSection, lastName, ps } from "./nba-ui";
import { DeadlineDesk } from "./nba-events";
import { OffseasonDesk } from "./nba-offseason";
import { LeagueDesk } from "./nba-friends";
import { StoryCard } from "./nba-story";
import type { NbaUpdate, NbaWork } from "./use-nba-save";
import { dateText, seasonText } from "@/lib/rebuild/nba/cba";
import { chanceWord, gameBrief, keyNight, lastGame, nextDate, ordinal, perGame, raceLine, resultLine, seedLine, seedMeaning, teamLeaders, teamRanks, todayText, upcoming, winChance } from "@/lib/rebuild/nba/brief";
import { deadSheet } from "@/lib/rebuild/nba/market";
import { confOrder, seriesDouble, seriesScoring, standings } from "@/lib/rebuild/nba/league";
import { byId, rosterOf, type Inbox, type NbaSave } from "@/lib/rebuild/nba/save";
import { nextUserGame, ROUND_NAME, seriesOf, seriesText, simDay, decisionSteps, nextGameSteps, stillAlive, userGameToday } from "@/lib/rebuild/nba/season";
import { fullName, type NGame } from "@/lib/rebuild/nba/types";

export interface HomeProps {
  save: NbaSave;
  update: NbaUpdate;
  work: NbaWork;
  busy: string | null;
  openGame: (id: number) => void;
  openPlayer: (id: string) => void;
  goTab: (tab: "hub" | "team" | "office" | "draft" | "league", view?: string, deal?: string) => void;
  openLive: (mode: "watch" | "coach" | "play") => void;
  goTrade: (deal?: string) => void;
}

const STOP_TEXT: Record<string, string> = {
  key: "A game worth showing up for",
  inbox: "Something needs you",
  phase: "The season moved on",
  season: "The season is over",
  game: "Game day",
  limit: "Caught up",
};

export function NbaHome(props: HomeProps) {
  const { save, update, work, busy, openGame, openPlayer, goTab } = props;
  const team = save.teams[save.team]!;
  const row = standings(save)[save.team]!;
  const ranks = teamRanks(save)[save.team]!;
  const gp = row.w + row.l;
  const next = nextDate(save);
  const today = userGameToday(save);
  const coming = nextUserGame(save);
  const last = lastGame(save, save.team);
  // (Whoever wanted a word and plays somewhere else by now, or for nobody, has nothing more to say to him.)
  const gone = (i: Inbox) => i.k === "talk" && !!i.ref && i.ref !== "story" && byId(save, i.ref)?.t !== save.team;
  const inbox = save.inbox.filter((i) => !i.done && !deadSheet(save, i) && !gone(i) && i.ref !== "story" && !(save.phase === "off" && i.k === "injury")).slice(0, 5);

  // In arcade a sim goes in portions with the screen alive between them; otherwise all in one go. Same days either way.
  const sim = (run: (s: NbaSave) => Generator<void, unknown>) =>
    work(
      "Simming…",
      (s) => void whole(run(s)),
      (s) => {
        const from = s.day;
        const last = Math.max(from + 1, ...s.games.map((g) => g.d));
        return portionsOf(run(s), () => (s.day - from) / (last - from));
      },
    );
  const simOn = () =>
    sim(function* (s) {
      const r = yield* decisionSteps(s, { keyOf: (g) => keyNight(s, g) });
      toast(STOP_TEXT[r.why] ?? "Caught up", { description: r.note ?? `${r.days} day${r.days === 1 ? "" : "s"} played.` });
    });

  return (
    <div>
      {/* Center court: who you are and where you stand. (The arcade look's offseason: one slim row, as in football, so the step comes first.) */}
      {arcadeOn() && save.phase === "off" ? (
        <div className="ps-paper ps-slim mb-4 flex items-center gap-2.5">
          <TeamObject sport="nba" ab={team.ab} size={46} className="shrink-0" />
          <div className="nb-num shrink-0 text-[2rem]">
            {row.w}-{row.l}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-bold">
              {team.city} {team.n}
            </div>
            <div className="text-xs text-muted-foreground">Last season</div>
          </div>
        </div>
      ) : (
      <div className="rx-hq px-3 pb-3.5 pt-2">
        <div className="flex items-center gap-3">
          <TeamObject sport="nba" ab={team.ab} size={112} className="-ml-1.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {team.city} · {seasonText(save.season)}
              {save.era && save.era !== seasonText(save.season) ? ` · from ${save.era}` : ""}
            </div>
            <div className="nb-word truncate text-[2.1rem]">{team.n}</div>
          </div>
        </div>
        <div className="mt-2 flex items-end gap-4">
          <div className="nb-num text-[3.4rem]">
            {row.w}
            <span className="mx-0.5 text-muted-foreground">-</span>
            {row.l}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <div className="truncate text-sm font-semibold">{save.phase === "off" ? "Offseason" : seedLine(save, save.team)}</div>
            <div className="truncate text-[11px] text-muted-foreground">{save.phase === "reg" ? (gp >= 10 ? seedMeaning(row.seed, save.lg.playIn) : todayText(save)) : save.phase === "off" ? "Build next year's team" : stillAlive(save) ? "Still playing" : "Your season is over"}</div>
            {row.last.length > 0 && save.phase === "reg" && <Form className="mt-1.5" results={row.last.map((v) => (v ? "W" : "L"))} />}
          </div>
        </div>
        {gp >= 5 && save.phase !== "off" && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {(
              [
                ["Offense", ranks.ppg.toFixed(1), ranks.offRank],
                ["Defense", ranks.opp.toFixed(1), ranks.defRank],
                ["Net", `${ranks.net >= 0 ? "+" : ""}${ranks.net.toFixed(1)}`, ranks.netRank],
              ] as const
            ).map(([k, v, r]) => (
              <div key={k} className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{k}</div>
                <div className="nb-num text-2xl">{v}</div>
                <div className={`text-[11px] font-semibold ${r <= 10 ? "text-success" : r > save.teams.length - 10 ? "text-destructive" : "text-muted-foreground"}`}>{ordinal(r)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      <DeadlineDesk save={save} update={update} goTrade={() => goTab("office", "trade")} />

      {/* The one thing to do. */}
      <div className="mt-4">
        {save.league && <LeagueDesk save={save} goTrade={props.goTrade} />}
        {save.phase === "off" ? (
          <div className={save.league ? "mt-7" : ""}>
            <OffseasonDesk {...props} />
          </div>
        ) : today ? (
          <GameDesk {...props} g={today} />
        ) : save.league ? null : !stillAlive(save) ? (
          <NbSection title="Your season is over">
            <p className="text-sm text-muted-foreground">The playoffs go on without you. Sim to the end, then the offseason starts: awards, the lottery, the draft and free agency.</p>
            <NbCta className="mt-3" icon={FastForward} onClick={simOn} disabled={!!busy}>
              {busy ?? "Sim to the offseason"}
            </NbCta>
          </NbSection>
        ) : (
          <NbSection title={coming ? `Next: ${coming.h === save.team ? "vs" : "at"} ${save.teams[coming.h === save.team ? coming.a : coming.h]!.n}` : "No game scheduled"}>
            {coming && (
              <p className="text-sm text-muted-foreground">
                {dateText(save.season, coming.d, true)} · {coming.d - save.day} day{coming.d - save.day === 1 ? "" : "s"} away
                {keyNight(save, coming) ? ` · ${keyNight(save, coming)}` : ""}
              </p>
            )}
            <NbCta className="mt-3" icon={Play} onClick={() => sim(nextGameSteps)} disabled={!!busy}>
              {busy ?? "Go to game day"}
            </NbCta>
            <div className="mt-2">
              <Ghost icon={FastForward} onClick={simOn} disabled={!!busy} className="w-full">
                Sim to my next decision
              </Ghost>
            </div>
          </NbSection>
        )}
      </div>

      <StoryCard save={save} update={update} open={() => openPlayer("story")} />

      {inbox.length > 0 && (
        <NbSection title="Needs you" open>
          <div className="space-y-1.5">
            {inbox.map((i) => (
              <InboxRow key={i.id} item={i} {...props} />
            ))}
          </div>
        </NbSection>
      )}

      {next && save.phase === "reg" && (
        <NbSection title="On the calendar">
          <div className="flex items-center gap-3">
            <NbClock v={next.days} calm={next.days > 7} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                {next.label} in {next.days} day{next.days === 1 ? "" : "s"}
              </div>
              <div className="text-[11px] leading-snug text-muted-foreground">{next.note}</div>
            </div>
          </div>
        </NbSection>
      )}

      {last && save.phase !== "off" && (
        <NbSection title="Last game" action={<NbLink onClick={() => openGame(last.id)}>Box score</NbLink>}>
          <button type="button" onClick={() => openGame(last.id)} className="flex w-full items-center gap-3 text-left">
            <span className={`nb-num text-3xl ${resultLine(save, last, save.team).startsWith("W") ? "text-success" : "text-destructive"}`}>{resultLine(save, last, save.team).slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{resultLine(save, last, save.team).slice(2)}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{dateText(save.season, last.d, true)}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </NbSection>
      )}

      {save.phase === "reg" && gp > 0 && <RaceStrip save={save} onAll={() => goTab("league", "standings")} />}

      <Leaders {...props} />

      {save.phase !== "off" && <Ahead save={save} onAll={() => goTab("league", "schedule")} />}

      <NbSection title="Around the league" action={<NbLink onClick={() => goTab("league", "news")}>All news</NbLink>}>
        {save.news.length === 0 ? (
          <Empty title="Quiet so far" hint="Trades, signings, injuries and big nights show up here." />
        ) : (
          <ul className="nb-list">
            {save.news.slice(0, 5).map((n, i) => (
              <li key={i} className="py-2">
                <div className="text-sm font-semibold leading-snug">{n.t}</div>
                {n.x && <div className="text-[11px] leading-snug text-muted-foreground">{arcadeOn() ? newsWords(n.x) : n.x}{/buyout/i.test(`${n.t} ${n.x}`) && <Hard w="nba.buyoutmkt" />}</div>}
              </li>
            ))}
          </ul>
        )}
      </NbSection>
    </div>
  );
}

function InboxRow({ item, update, goTab, openPlayer, goTrade }: HomeProps & { item: Inbox }) {
  const done = () =>
    update((s) => {
      const it = s.inbox.find((x) => x.id === item.id);
      if (it) it.done = 1;
    }, ["inbox", item.id]);
  const open = () => {
    if (item.k === "offer") goTrade(item.ref);
    else if (item.k === "injury" && item.ref) openPlayer(item.ref);
    else if (item.k === "talk" && item.ref) openPlayer(item.ref);
    else if (item.k === "deadline") goTab("office", "trade");
    else if (item.k === "contract" && item.ref) openPlayer(item.ref);
    else if (item.k === "contract") goTab("office", "contracts");
    else if (item.k === "vote") goTab("league", "office");
    else if (item.k === "league") goTab("league", "cup");
    else if (item.k === "owner") goTab("team", "staff");
    if (item.k !== "offer" && item.k !== "talk" && item.k !== "vote") done();
  };
  const tone = item.k === "injury" ? "bad" : item.k === "offer" || item.k === "deadline" ? "team" : item.k === "contract" || item.k === "owner" ? "warn" : undefined;
  return <AlertRow tone={tone} title={item.t} detail={item.x && arcadeOn() ? newsWords(item.x) : item.x} onClick={open} />;
}

/** Play it yourself: how much of the 48 minutes is yours, then the floor. */
function PlayTonight({ onPlay, disabled }: { onPlay: () => void; disabled: boolean }) {
  const [prefs, setPrefs] = useHoopPrefs();
  const now = AMOUNTS.find((a) => a.v === prefs.amount) ?? AMOUNTS[1]!;
  return (
    <>
      <NbCta className="mt-3" icon={Play} onClick={onPlay} disabled={disabled}>
        Play the game
      </NbCta>
      <div className="mt-2 flex gap-1.5">
        {AMOUNTS.map((a) => (
          <button key={String(a.v)} type="button" onClick={() => setPrefs({ amount: a.v })} className={`min-h-9 min-w-0 flex-1 px-1 text-[11px] font-semibold leading-tight ${prefs.amount === a.v ? `bg-foreground text-background${ps("nb-on")}` : "border border-border bg-surface"}`}>
            {a.short}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{arcadeOn() ? now.quick : now.note} Your bench plays the rest, and the box score is a full 48.</p>
    </>
  );
}

/** Tonight's game: the matchup, what the numbers say, and how you want to play it. */
function GameDesk({ save, update, work, busy, openGame, openPlayer, openLive, g }: HomeProps & { g: NGame }) {
  const b = gameBrief(save, g);
  const me = save.teams[save.team]!;
  const opp = save.teams[b.opp]!;
  const rows = standings(save);
  const series = g.k === "po" ? seriesOf(save, g) : undefined;
  const pct = Math.round(b.chance * 100);
  return (
    <NbSection title={g.k === "po" ? (ROUND_NAME[g.rd ?? 1] ?? "Playoffs") : g.k === "pi" ? "Play-in" : "Tonight"} action={b.key ? <Flag tone="gold">{b.key}</Flag> : undefined}>
      <div className="relative overflow-hidden rounded-lg border border-border bg-surface">
        <Court className="pointer-events-none absolute inset-x-0 -top-6 opacity-40" />
        <div className="relative p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <NbBadge team={me} size={40} />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{me.n}</div>
                <div className="text-[11px] text-muted-foreground">
                  {rows[save.team]!.w}-{rows[save.team]!.l}
                </div>
              </div>
            </div>
            <div className="shrink-0 px-1 text-center">
              <div className="nb-num text-xl text-muted-foreground">{b.home ? "VS" : "AT"}</div>
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{opp.n}</div>
                <div className="text-[11px] text-muted-foreground">
                  {rows[b.opp]!.w}-{rows[b.opp]!.l}
                </div>
              </div>
              <NbBadge team={opp} size={40} />
            </div>
          </div>
          {series && <div className="mt-2 text-center text-xs font-semibold">{seriesText(save, series)}</div>}
          <div className="mt-3">
            <div className="flex h-2 overflow-hidden rounded-full bg-surface-2">
              <span style={{ width: `${pct}%`, background: "var(--tm-ink)" }} />
              <span className="flex-1" style={{ background: apart(me.c, opp), opacity: 0.75 }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
              <span>
                <b className="text-foreground">{pct}%</b> · {chanceWord(b.chance)}
              </span>
              <span>{100 - pct}%</span>
            </div>
          </div>
        </div>
      </div>
      {b.reads.length > 0 && (
        <ul className="mt-2.5 space-y-1 text-sm">
          {b.reads.map((r) => (
            <li key={r} className="flex gap-2 leading-snug">
              <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tm-ink)]" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}
      {b.star && (
        <div className="mt-2">
          <NbRow p={b.star} team={opp} sub={`Their best · ${perGame(b.star)} (pts / reb / ast)`} onClick={() => openPlayer(b.star!.id)} />
        </div>
      )}
      {b.outs.length > 0 && (
        <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
          Out: {b.outs.map((o) => `${lastName(o.p.n)} (${o.mine ? me.ab : opp.ab})`).join(", ")}
        </p>
      )}
      <PlanRow save={save} update={update} g={g} />
      {!save.league && <PlayTonight onPlay={() => openLive("play")} disabled={!!busy} />}
      {!save.league && <div className="mt-2 grid grid-cols-3 gap-2">
        <Ghost icon={ClipboardList} onClick={() => openLive("coach")} disabled={!!busy}>
          Coach
        </Ghost>
        <Ghost icon={Tv} onClick={() => openLive("watch")} disabled={!!busy}>
          Watch
        </Ghost>
        <Ghost
          icon={FastForward}
          disabled={!!busy}
          onClick={() =>
            work("Playing…", (s) => {
              const id = g.id;
              simDay(s);
              setTimeout(() => openGame(id), 0);
            })
          }
        >
          {busy ?? "Sim it"}
        </Ghost>
      </div>}
    </NbSection>
  );
}

/** The game plan: who you run it through, who you double, and what a playoff opponent has changed. */
function PlanRow({ save, update, g }: { save: NbaSave; update: HomeProps["update"]; g: NGame }) {
  const [open, setOpen] = useState(false);
  const opp = g.h === save.team ? g.a : g.h;
  const feed = byId(save, save.gp?.feed);
  const dbl = byId(save, save.gp?.dbl);
  const mine = seriesScoring(save, g, save.team);
  const theirs = seriesScoring(save, g, opp);
  const hit = seriesDouble(save, g, opp);
  const set = (k: "feed" | "dbl", id: string) =>
    update((s) => {
      const gp = { ...(s.gp ?? {}) };
      if (gp[k] === id) delete gp[k];
      else gp[k] = id;
      s.gp = gp;
    }, "desk");
  const list = (t: number, k: "feed" | "dbl") => {
    const cur = k === "feed" ? save.gp?.feed : save.gp?.dbl;
    const ser = k === "feed" ? mine : theirs;
    return (
      <div className="flex flex-wrap gap-1.5">
        {rosterOf(save, t)
          .filter((p) => !p.inj && p.r !== "gl")
          .sort((a, b) => b.ovr - a.ovr)
          .slice(0, 6)
          .map((p) => {
            const on = cur === p.id;
            const v = ser.find((x) => x.id === p.id)?.ppg ?? (p.s.gp ? p.s.pts / p.s.gp : 0);
            return (
              <button key={p.id} type="button" onClick={() => set(k, p.id)} className={`h-9 rounded-md border px-3 text-[13px] font-semibold ${on ? "border-foreground bg-foreground text-background" : "border-border"}`}>
                {lastName(p.n)} <span className={on ? "" : "text-muted-foreground"}>{v.toFixed(0)}</span>
              </button>
            );
          })}
      </div>
    );
  };
  return (
    <div className="mt-3 border-t border-border pt-2.5">
      {theirs[0] && theirs[0].games > 0 && (
        <p className="mb-1.5 text-[13px] leading-snug">
          {theirs[0].n} is averaging {theirs[0].ppg.toFixed(1)} against you in this series.
          {hit ? ` They've started sending two men at ${byId(save, hit)?.n}.` : ""}
        </p>
      )}
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="text-[13px]">
          <b>Game plan</b>
          <span className="text-muted-foreground">
            {" "}
            {feed && feed.t === save.team ? `Run it through ${lastName(feed.n)}` : "Play your normal game"}
            {dbl && dbl.t === opp ? `, double ${lastName(dbl.n)}` : ""}
          </span>
        </span>
        <span className="text-xs font-semibold text-[var(--tm-ink)]">{open ? "Done" : "Change"}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-3">
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">Run it through</div>
            {list(save.team, "feed")}
          </div>
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">Double-team (his shots get harder, everyone else's get a little easier)</div>
            {list(opp, "dbl")}
          </div>
          <p className="text-[11px] text-muted-foreground">It holds for simmed, watched and coached games until you change it.</p>
        </div>
      )}
    </div>
  );
}

/** Your part of the standings with the lines that matter. */
function RaceStrip({ save, onAll }: { save: NbaSave; onAll: () => void }) {
  const conf = save.teams[save.team]!.conf;
  const order = confOrder(save, conf);
  const me = order.findIndex((r) => r.t === save.team);
  const from = Math.max(0, Math.min(order.length - 5, me - 2));
  const rows = order.slice(from, from + 5);
  return (
    <NbSection title="The race" action={<NbLink onClick={onAll}>Standings</NbLink>}>
      <p className="mb-1.5 text-[11px] leading-snug text-muted-foreground">{raceLine(save, save.team)}</p>
      <ul>
        {rows.map((r) => {
          const t = save.teams[r.t]!;
          const mine = r.t === save.team;
          const cut = r.seed === 6 || (save.lg.playIn && r.seed === 10);
          return (
            <li key={r.t} className={`flex items-center gap-2 py-1.5 ${cut ? "border-b-2 border-dashed border-[var(--tm-ink)]" : "border-b border-border/60"}`}>
              <span className="nb-num w-5 text-right text-base text-muted-foreground">{r.seed}</span>
              <NbBadge team={t} size={22} />
              <span className={`min-w-0 flex-1 truncate text-sm ${mine ? "font-bold" : "font-medium"}`}>{t.n}</span>
              <span className="nb-num text-base">
                {r.w}-{r.l}
              </span>
              <span className="w-9 text-right text-[11px] text-muted-foreground">{r.gb > 0 ? r.gb : "–"}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-[10px] text-muted-foreground">Dashed lines: top six are in{save.lg.playIn ? ", seven through ten go to the play-in" : ""}.</p>
    </NbSection>
  );
}

function Leaders({ save, openPlayer, goTab }: HomeProps) {
  const list = teamLeaders(save, save.team);
  if (!list.length) return null;
  const team = save.teams[save.team]!;
  return (
    <NbSection title="Your leaders" action={<NbLink onClick={() => goTab("team", "stats")}>Team stats</NbLink>}>
      <div className="nb-list">
        {list.map((l) => (
          <NbRow
            key={l.k}
            p={l.p}
            team={team}
            sub={l.k}
            onClick={() => openPlayer(l.p.id)}
            plate={false}
            right={
              <span className="flex items-center gap-2">
                <span className="nb-num text-2xl">{l.v.toFixed(1)}</span>
                <Plate v={l.p.ovr} size="sm" />
              </span>
            }
          />
        ))}
      </div>
    </NbSection>
  );
}

function Ahead({ save, onAll }: { save: NbaSave; onAll: () => void }) {
  const list = upcoming(save, save.team, 5);
  if (list.length < 2) return null;
  return (
    <NbSection title="After that" action={<NbLink onClick={onAll}>Schedule</NbLink>}>
      <ul className="nb-list">
        {list.map((g) => {
          const home = g.h === save.team;
          const opp = save.teams[home ? g.a : g.h]!;
          const c = winChance(save, g.h, g.a);
          const mine = home ? c : 1 - c;
          const key = keyNight(save, g);
          return (
            <li key={g.id} className="flex items-center gap-2 py-1.5">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="w-16 shrink-0 text-[11px] text-muted-foreground">{dateText(save.season, g.d)}</span>
              <NbBadge team={opp} size={22} />
              <span className="min-w-0 flex-1 truncate text-sm">
                <span className="text-muted-foreground">{home ? "vs" : "at"}</span> {fullName(opp)}
              </span>
              {key && <Flag tone="gold">Key</Flag>}
              <span className={`w-10 text-right text-[11px] font-semibold ${mine >= 0.6 ? "text-success" : mine <= 0.4 ? "text-destructive" : "text-muted-foreground"}`}>{Math.round(mine * 100)}%</span>
            </li>
          );
        })}
      </ul>
    </NbSection>
  );
}
