/**
 * Rebuild — League: scores and schedule, standings (by division, or the whole conference with the
 * playoff line drawn in), league leaders, news, awards, records and history.
 * Records and stats belong to the season that's been played (phase.played); when the new league
 * year hasn't kicked off yet these screens say so and show last season's final numbers.
 */
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { leagueRanks, ordinal, playoffRace, record } from "@/lib/rebuild/hq";
import { phaseOf } from "@/lib/rebuild/phase";
import { divisionTables, gamesInWeek, isPlayed, leaders, playoffSeeds, ROUND_NAME, standings, weekLabel, type RebuildSave, type Standing } from "@/lib/rebuild/season";
import type { Player, ScheduledGame, StatKey } from "@/lib/rebuild/types";
import "./app/poster-league.css";
import { Chips, Face, Segmented, TeamMark } from "./kit";
import { PlayerSearch } from "./player-search";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { AwardsView, HistoryView, NewsView, RecordsView } from "./league-extra";
import { Form, Section, Tabs } from "./ui";
import { stampOf } from "./use-save";

export type LeagueView = "schedule" | "standings" | "leaders" | "news" | "awards" | "records" | "history";

export function LeagueTab({ save, view, setView, update, openGame, openPlayer, openTeam }: { save: RebuildSave; view: LeagueView; setView: (v: LeagueView) => void; update: (fn: (s: RebuildSave) => void) => void; openGame: (id: string) => void; openPlayer: (id: string) => void; openTeam: (t: number) => void }) {
  const list = () =>
    save.players.map((p) => {
      const t = save.teams[p.t];
      return { id: p.id, n: p.n, pos: p.p, ovr: p.ovr, team: t?.ab ?? "Free agent", also: t ? `${t.n} ${t.ab}` : "free agent" };
    });
  return (
    <div>
      <PlayerSearch list={list} face={(id) => {
        const p = save.players.find((x) => x.id === id);
        return p ? <Face p={p} team={save.teams[p.t]} size={34} className="!rounded-md" /> : null;
      }} stamp={save.updated} openPlayer={openPlayer}>
      <Tabs
        className="ps-tabs-wrap"
        value={view}
        onChange={setView}
        options={[
          { v: "schedule", label: "Scores" },
          { v: "standings", label: "Standings" },
          { v: "news", label: "News" },
          { v: "leaders", label: "Leaders" },
          { v: "awards", label: "Awards" },
          { v: "records", label: "Records" },
          { v: "history", label: "History" },
        ]}
      />
      <div className="pt-3">
        {view === "schedule" && <ScheduleView save={save} openGame={openGame} openTeam={openTeam} />}
        {view === "standings" && <StandingsView save={save} openTeam={openTeam} />}
        {view === "leaders" && <LeadersView save={save} openPlayer={openPlayer} />}
        {view === "news" && <NewsView save={save} openPlayer={openPlayer} />}
        {view === "awards" && <AwardsView save={save} openPlayer={openPlayer} />}
        {view === "records" && <RecordsView save={save} openPlayer={openPlayer} />}
        {view === "history" && <HistoryView save={save} update={update} openPlayer={openPlayer} />}
      </div>
      </PlayerSearch>
    </div>
  );
}

// ---------------------------------------------------------------- schedule

function ScheduleView({ save, openGame, openTeam }: { save: RebuildSave; openGame: (id: string) => void; openTeam: (t: number) => void }) {
  const [mode, setMode] = useState<"mine" | "week">("mine");
  const weeks = [...new Set(save.schedule.map((g) => g.week))].sort((a, b) => a - b);
  const [week, setWeek] = useState(() => Math.max(weeks[0] ?? 1, Math.min(save.week, weeks[weeks.length - 1] ?? 1)));
  const me = save.team;
  const mine = save.schedule.filter((g) => g.h === me || g.a === me).sort((a, b) => a.week - b.week);
  const wi = weeks.indexOf(week);
  const ranks = useMemo(() => leagueRanks(save), [save, stampOf(save)]);
  const rows = standings(save);
  const myRow = rows[me];
  const next = mine.find((g) => !isPlayed(g));
  // Bye weeks belong on a schedule too.
  const regular = mine.filter((g) => !g.po);
  const byes = regular.length ? Array.from({ length: 18 }, (_, i) => i + 1).filter((w) => !regular.some((g) => g.week === w)) : [];
  const list: ({ bye: number } | ScheduledGame)[] = [...mine, ...byes.map((w) => ({ bye: w }))].sort((a, b) => ("bye" in a ? a.bye : a.week) - ("bye" in b ? b.bye : b.week));
  const left = regular.filter((g) => !isPlayed(g));
  const avgLeft = left.length ? left.reduce((s, g) => s + (ranks[g.h === me ? g.a : g.h]?.ovrRank ?? 16), 0) / left.length : 0;
  return (
    <>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { v: "mine", label: "My schedule" },
          { v: "week", label: "Around the league" },
        ]}
      />
      {mode === "mine" ? (
        <>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold text-muted-foreground">{save.season} season</div>
              <div className="rb-num mt-1 text-[2.6rem]">{record(myRow)}</div>
            </div>
            <div className="pb-1 text-right text-xs text-muted-foreground">
              {myRow && myRow.form.length > 0 && <Form results={myRow.form.slice(-8) as ("W" | "L" | "T")[]} className="mb-1" />}
              {left.length > 0 ? (
                <div>
                  {left.length} left · opponents average {ordinal(Math.round(avgLeft))} by roster
                </div>
              ) : (
                <div>Regular season complete</div>
              )}
            </div>
          </div>
          <div className="rb-list mt-2">
            {list.map((x) =>
              "bye" in x ? (
                <div key={`bye-${x.bye}`} className="flex items-center gap-2.5 py-2 text-sm text-muted-foreground">
                  <span className="w-11 shrink-0 text-xs">Wk {x.bye}</span>
                  <span className="font-display text-base">Bye</span>
                </div>
              ) : (
                <MyGame key={x.id} save={save} g={x} next={next?.id === x.id} rank={ranks[x.h === me ? x.a : x.h]?.ovrRank ?? 0} oppRow={rows[x.h === me ? x.a : x.h]} onOpen={openGame} onTeam={openTeam} />
              ),
            )}
          </div>
          {mine.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">The schedule comes out when the season is set up.</p>}
        </>
      ) : (
        <>
          <div className="mt-3 flex items-center justify-between border-y border-border">
            <button type="button" aria-label="Previous week" disabled={wi <= 0} onClick={() => setWeek(weeks[wi - 1] ?? week)} className="flex h-11 w-11 items-center justify-center disabled:opacity-25">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="font-display text-xl">{weekLabel(week)}</div>
            <button type="button" aria-label="Next week" disabled={wi >= weeks.length - 1} onClick={() => setWeek(weeks[wi + 1] ?? week)} className="flex h-11 w-11 items-center justify-center disabled:opacity-25">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="rb-list">
            {gamesInWeek(save, week).map((g) => (
              <ScoreRow key={g.id} save={save} g={g} rows={rows} onOpen={openGame} />
            ))}
          </div>
          {gamesInWeek(save, week).length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No games this week.</p>}
        </>
      )}
    </>
  );
}

/** One of your games: the left edge is the result, the right side the score or how good the opponent is. */
function MyGame({ save, g, next, rank, oppRow, onOpen, onTeam }: { onTeam: (t: number) => void; save: RebuildSave; g: ScheduledGame; next: boolean; rank: number; oppRow: Standing | undefined; onOpen: (id: string) => void }) {
  const me = save.team;
  const played = isPlayed(g);
  const isHome = g.h === me;
  const opp = save.teams[isHome ? g.a : g.h];
  const us = isHome ? g.hs : g.as;
  const them = isHome ? g.as : g.hs;
  const res = !played ? "" : (us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T";
  const edge = res === "W" ? "var(--success)" : res === "L" ? "var(--destructive)" : next ? "var(--tm-ink)" : "transparent";
  return (
    <button type="button" disabled={!played && !arcadeOn()} onClick={() => (played ? onOpen(g.id) : onTeam(isHome ? g.a : g.h))} className={`flex w-full items-center gap-2.5 py-2 text-left ${played ? "active:bg-surface-2/60" : ""} ${next ? "bg-surface" : ""}`} style={{ boxShadow: `inset 3px 0 0 ${edge}`, paddingLeft: "0.6rem" }}>
      <span className="w-11 shrink-0 text-xs text-muted-foreground">{g.po ? (ROUND_NAME[g.po] ?? "").split(" ")[0] : `Wk ${g.week}`}</span>
      <span className="w-5 shrink-0 text-xs text-muted-foreground">{g.po === 4 || isHome ? "vs" : "at"}</span>
      <TeamMark team={opp} size={26} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{opp?.nick}</span>
        <span className="block truncate text-[11px] text-muted-foreground">
          {record(oppRow)} · {ordinal(rank)} roster
          {next ? " · next up" : ""}
        </span>
      </span>
      {played ? (
        <span className="shrink-0 text-right">
          <span className={`rb-num block text-xl ${res === "W" ? "text-success" : res === "L" ? "text-destructive" : ""}`}>
            {us}-{them}
          </span>
          <span className="block text-[10px] text-muted-foreground">
            {res === "W" ? "Won" : res === "L" ? "Lost" : "Tied"}
            {g.ot ? " in OT" : ""}
          </span>
        </span>
      ) : (
        <span className={`shrink-0 text-[11px] font-semibold ${rank <= 8 ? "text-destructive" : rank > 24 ? "text-success" : "text-muted-foreground"}`}>{rank <= 8 ? "Hard" : rank > 24 ? "Soft" : "Even"}</span>
      )}
    </button>
  );
}

/** Any game on the scoreboard: both teams with records, winner in bold. */
function ScoreRow({ save, g, rows, onOpen }: { save: RebuildSave; g: ScheduledGame; rows: Standing[]; onOpen: (id: string) => void }) {
  const played = isPlayed(g);
  const aw = played && (g.as ?? 0) > (g.hs ?? 0);
  const hw = played && (g.hs ?? 0) > (g.as ?? 0);
  const involves = g.h === save.team || g.a === save.team;
  const line = (t: number, won: boolean, score: number | null | undefined) => (
    <div className={`flex items-center gap-2 text-sm ${played && !won ? "text-muted-foreground" : ""}`}>
      <TeamMark team={save.teams[t]} size={22} />
      <span className={`min-w-0 flex-1 truncate ${won ? "font-bold" : ""}`}>{save.teams[t]?.nick}</span>
      {!played && <span className="text-[11px] tabular-nums text-muted-foreground">{record(rows[t])}</span>}
      {played && <span className={`rb-num w-7 text-right text-lg ${won ? "" : "text-muted-foreground"}`}>{score}</span>}
    </div>
  );
  return (
    <button type="button" disabled={!played} onClick={() => onOpen(g.id)} className={`flex w-full items-center gap-3 py-2 text-left ${played ? "active:bg-surface-2/60" : ""} ${involves ? "rb-edge -ml-3 pl-3" : ""}`}>
      <div className="min-w-0 flex-1 space-y-1">
        {line(g.a, aw, g.as)}
        {line(g.h, hw, g.hs)}
      </div>
      <span className="w-14 shrink-0 text-right text-[11px] text-muted-foreground">
        {played ? (g.ot ? "Final, OT" : "Final") : g.po ? ROUND_NAME[g.po] : "Upcoming"}
        {played && g.real ? <span className="block">Real result</span> : null}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- standings

function StandingsView({ save, openTeam }: { save: RebuildSave; openTeam: (t: number) => void }) {
  const myConf = save.teams[save.team]?.conf ?? "AFC";
  const [conf, setConf] = useState<"AFC" | "NFC">(myConf);
  const [mode, setMode] = useState<"div" | "conf">("div");
  const ph = phaseOf(save);
  const last = save.history[save.history.length - 1];
  // Between the rollover and Week 1 nobody has a record yet: show last season's final table instead of 32 rows of 0-0.
  const showLast = ph.kind === "offseason" && !!last;
  const final = ph.kind === "wrapup" || (ph.kind === "playoffs" && save.week > 18);
  const seeds = playoffSeeds(save)[conf];
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Segmented
          value={conf}
          onChange={setConf}
          options={[
            { v: "AFC", label: "AFC" },
            { v: "NFC", label: "NFC" },
          ]}
        />
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { v: "div", label: "Divisions" },
            { v: "conf", label: "Playoff race" },
          ]}
        />
      </div>
      {showLast && last ? (
        <LastSeason save={save} conf={conf} />
      ) : mode === "div" ? (
        <>
          {final && <p className="mt-2 text-xs text-muted-foreground">Final {ph.played} regular-season standings.</p>}
          {divisionTables(save)
            .filter((d) => d.conf === conf)
            .map((d) => (
              <Section key={d.div} title={`${d.conf} ${d.div}`}>
                <Head />
                <div className="rb-list">
                  {d.teams.map((r, i) => (
                    <Row key={r.t} save={save} openTeam={openTeam} r={r} place={i + 1} seed={seeds.indexOf(r.t) + 1} />
                  ))}
                </div>
              </Section>
            ))}
        </>
      ) : (
        <Section title={final ? `${conf} playoff field` : `${conf} if it ended today`} action={<span className="shrink-0 text-[11px] text-muted-foreground">Seven get in</span>}>
          <Head />
          <div className="rb-list">
            {playoffRace(save, conf, 9).map((x) => {
              const r = standings(save)[x.t];
              if (!r) return null;
              return (
                <div key={x.t}>
                  {x.spot === 8 && <div className="!border-t-2 !border-t-destructive/70 py-1 text-[10px] font-semibold text-destructive">Outside the field</div>}
                  <Row save={save} openTeam={openTeam} r={r} place={x.spot} seed={x.spot <= 7 ? x.spot : 0} back={x.back} />
                </div>
              );
            })}
          </div>
        </Section>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Ties are broken by head-to-head, division record, conference record and point differential. Seeds 1 to 4 are the division winners.</p>
    </>
  );
}

function Head() {
  return (
    <div className="flex items-center gap-2 pb-1 text-[10px] font-semibold text-muted-foreground">
      <span className="flex-1">Team</span>
      <span className="w-11 text-right">W-L</span>
      <span className="w-8 text-right">Div</span>
      <span className="w-9 text-right">Diff</span>
      <span className="ps-last w-[3.4rem] text-right">Last 5</span>
    </div>
  );
}

function Row({ save, r, place, seed, back, openTeam }: { openTeam: (t: number) => void; save: RebuildSave; r: Standing; place: number; seed: number; back?: number }) {
  const t = save.teams[r.t];
  const diff = r.pf - r.pa;
  // (New look: a team in the table opens its page.)
  const Tag = arcadeOn() ? "button" : "div";
  return (
    <Tag {...(Tag === "button" ? { type: "button" as const, onClick: () => openTeam(r.t) } : {})} className={`flex w-full items-center gap-2 py-1.5 text-left text-sm ${r.t === save.team ? "rb-edge -ml-3 pl-3 font-semibold" : ""}`}>
      <span className={`w-4 shrink-0 text-center text-xs tabular-nums ${seed ? "font-bold text-primary" : "text-muted-foreground"}`} title={seed ? `${ordinal(seed)} seed` : undefined}>
        {seed || place}
      </span>
      <TeamMark team={t} size={22} />
      <span className="min-w-0 flex-1 truncate">
        {t?.nick}
        {back ? <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">{back} back</span> : null}
      </span>
      <span className="w-11 text-right tabular-nums">{record(r)}</span>
      <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">
        {r.divW}-{r.divL}
      </span>
      <span className={`w-9 text-right text-xs tabular-nums ${diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground"}`}>{diff > 0 ? `+${diff}` : diff}</span>
      <span className="ps-last flex w-[3.4rem] justify-end">
        <Form results={r.form.slice(-5) as ("W" | "L" | "T")[]} />
      </span>
    </Tag>
  );
}

/** Last season's final table, from the archive, while the new season hasn't kicked off. */
function LastSeason({ save, conf }: { save: RebuildSave; conf: "AFC" | "NFC" }) {
  const last = save.history[save.history.length - 1];
  if (!last) return null;
  const divs = [...new Set(save.teams.filter((t) => t.conf === conf).map((t) => t.div))];
  const FIN = ["", "Wild Card", "Divisional", "Conf. title game", "Lost Super Bowl", "Champions"];
  return (
    <>
      <p className="mt-2 text-xs text-muted-foreground">
        The {save.season} season hasn't kicked off. These are the final {last.s} standings.
      </p>
      {divs.map((div) => {
        const rows = last.rows.filter((r) => save.teams[r.t]?.conf === conf && save.teams[r.t]?.div === div).sort((a, b) => b.w - a.w || b.pf - b.pa - (a.pf - a.pa));
        return (
          <Section key={div} title={`${conf} ${div} · ${last.s}`}>
            <div className="rb-list">
              {rows.map((r, i) => {
                const fin = last.finish[r.t] ?? 0;
                const diff = r.pf - r.pa;
                return (
                  <div key={r.t} className={`flex items-center gap-2 py-1.5 text-sm ${r.t === save.team ? "rb-edge -ml-3 pl-3 font-semibold" : ""}`}>
                    <span className="w-4 shrink-0 text-center text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                    <TeamMark team={save.teams[r.t]} size={22} />
                    <span className="min-w-0 flex-1 truncate">{save.teams[r.t]?.nick}</span>
                    {fin > 0 && <span className={`shrink-0 text-[11px] ${fin === 5 ? "font-bold text-primary" : "text-muted-foreground"}`}>{FIN[fin]}</span>}
                    <span className="w-11 text-right tabular-nums">{record(r)}</span>
                    <span className={`w-9 text-right text-xs tabular-nums ${diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground"}`}>{diff > 0 ? `+${diff}` : diff}</span>
                  </div>
                );
              })}
            </div>
          </Section>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- leaders

const CATS: { k: StatKey; label: string; filter?: (p: Player) => boolean }[] = [
  { k: "py", label: "Passing yards" },
  { k: "ptd", label: "Passing TDs" },
  { k: "ry", label: "Rushing yards" },
  { k: "rtd", label: "Rushing TDs" },
  { k: "rc", label: "Receptions" },
  { k: "wy", label: "Receiving yards" },
  { k: "wtd", label: "Receiving TDs" },
  { k: "sks", label: "Sacks" },
  { k: "dint", label: "Interceptions" },
  { k: "tk", label: "Tackles" },
  { k: "fgm", label: "Field goals made" },
];

function LeadersView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [cat, setCat] = useState<StatKey>("py");
  const def = CATS.find((c) => c.k === cat) ?? (CATS[0] as (typeof CATS)[number]);
  const list = leaders(save, cat, 25, def.filter);
  const top = Math.max(1, list[0]?.v ?? 1);
  const ph = phaseOf(save);
  const mine = list.filter((x) => x.p.t === save.team).length;
  return (
    <>
      <Chips className="ps-more" value={cat} onChange={setCat} options={CATS.map((c) => ({ v: c.k, label: c.label }))} />
      <div className="flex items-baseline justify-between text-xs text-muted-foreground">
        <span>{save.season} regular season</span>
        {list.length > 0 && <span>{mine ? `${mine} of yours in the top ${list.length}` : `None of yours in the top ${list.length}`}</span>}
      </div>
      <div className="rb-list mt-1">
        {list.map(({ p, v }, i) => (
          <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className={`flex w-full items-center gap-2.5 py-2 text-left active:bg-surface-2/60 ${p.t === save.team ? "rb-edge -ml-3 pl-3" : ""}`}>
            <span className={`rb-num w-6 shrink-0 text-center text-lg ${i < 3 ? "text-primary" : "text-muted-foreground"}`}>{i + 1}</span>
            <Face p={p} team={save.teams[p.t]} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{p.n}</span>
              <span className="mt-1 flex items-center gap-2">
                <span className="w-12 shrink-0 text-[11px] text-muted-foreground">
                  {p.p} · {save.teams[p.t]?.ab ?? "FA"}
                </span>
                {/* Against the league leader. */}
                <span className="h-1 flex-1 bg-surface-2">
                  <i className="block h-full" style={{ width: `${(v / top) * 100}%`, background: p.t === save.team ? "var(--tm-ink)" : "var(--foreground)", opacity: p.t === save.team ? 1 : 0.6 }} />
                </span>
              </span>
            </span>
            <span className="rb-num w-14 shrink-0 text-right text-xl">{v.toLocaleString()}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {ph.kind === "offseason" || ph.kind === "preseason" ? `The ${save.season} season hasn't kicked off. Last season's numbers are on each player's page and in Awards.` : "No stats in this category yet."}
        </p>
      )}
      {list.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Season totals: real games before your save plus every game played in it.</p>}
    </>
  );
}
