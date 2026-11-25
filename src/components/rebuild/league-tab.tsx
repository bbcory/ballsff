/**
 * Rebuild — League tab: schedule and scores, standings, league leaders.
 */
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { divisionTables, gamesInWeek, isPlayed, leaders, ROUND_NAME, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import type { Player, ScheduledGame, StatKey } from "@/lib/rebuild/types";
import { Chips, Face, Panel, Segmented, TeamMark, recordText } from "./kit";
import { AwardsView, HistoryView, NewsView, RecordsView } from "./league-extra";

export type LeagueView = "schedule" | "standings" | "leaders" | "news" | "awards" | "records" | "history";

export function LeagueTab({ save, view, setView, update, openGame, openPlayer }: { save: RebuildSave; view: LeagueView; setView: (v: LeagueView) => void; update: (fn: (s: RebuildSave) => void) => void; openGame: (id: string) => void; openPlayer: (id: string) => void }) {
  return (
    <div className="space-y-3">
      <Chips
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
      {view === "schedule" && <ScheduleView save={save} openGame={openGame} />}
      {view === "standings" && <StandingsView save={save} />}
      {view === "leaders" && <LeadersView save={save} openPlayer={openPlayer} />}
      {view === "news" && <NewsView save={save} openPlayer={openPlayer} />}
      {view === "awards" && <AwardsView save={save} openPlayer={openPlayer} />}
      {view === "records" && <RecordsView save={save} openPlayer={openPlayer} />}
      {view === "history" && <HistoryView save={save} update={update} openPlayer={openPlayer} />}
    </div>
  );
}

function ScheduleView({ save, openGame }: { save: RebuildSave; openGame: (id: string) => void }) {
  const [mode, setMode] = useState<"mine" | "week">("mine");
  const weeks = [...new Set(save.schedule.map((g) => g.week))].sort((a, b) => a - b);
  const [week, setWeek] = useState(() => Math.min(save.week, weeks[weeks.length - 1] ?? 1));
  const me = save.team;
  const mine = save.schedule.filter((g) => g.h === me || g.a === me).sort((a, b) => a.week - b.week);
  const wi = weeks.indexOf(week);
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
        <div className="overflow-hidden rounded-2xl border border-border">
          {mine.map((g, i) => (
            <GameRow key={g.id} save={save} g={g} perspective={me} odd={i % 2 === 1} onOpen={openGame} />
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-2 py-1">
            <button type="button" aria-label="Previous week" disabled={wi <= 0} onClick={() => setWeek(weeks[wi - 1] ?? week)} className="p-2 disabled:opacity-30">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="font-display text-lg">{weekLabel(week)}</div>
            <button type="button" aria-label="Next week" disabled={wi >= weeks.length - 1} onClick={() => setWeek(weeks[wi + 1] ?? week)} className="p-2 disabled:opacity-30">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border">
            {gamesInWeek(save, week).map((g, i) => (
              <GameRow key={g.id} save={save} g={g} odd={i % 2 === 1} onOpen={openGame} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function GameRow({ save, g, perspective, odd, onOpen }: { save: RebuildSave; g: ScheduledGame; perspective?: number; odd: boolean; onOpen: (id: string) => void }) {
  const played = isPlayed(g);
  const away = save.teams[g.a];
  const home = save.teams[g.h];
  const label = g.po ? ROUND_NAME[g.po] : `Wk ${g.week}`;
  if (perspective != null) {
    const isHome = g.h === perspective;
    const opp = isHome ? away : home;
    const us = isHome ? g.hs : g.as;
    const them = isHome ? g.as : g.hs;
    const res = !played ? "" : (us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T";
    return (
      <button type="button" onClick={() => played && onOpen(g.id)} className={`flex w-full items-center gap-2.5 px-3 py-2 text-left ${odd ? "bg-surface" : "bg-background"} ${played ? "active:bg-surface-2" : ""}`}>
        <span className="w-16 shrink-0 text-xs text-muted-foreground">{label}</span>
        <span className="w-6 text-xs text-muted-foreground">{g.po === 4 ? "vs" : isHome ? "vs" : "at"}</span>
        <TeamMark team={opp} size={26} />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{opp?.n}</span>
        {played ? (
          <span className={`text-sm font-semibold tabular-nums ${res === "W" ? "text-success" : res === "L" ? "text-destructive" : ""}`}>
            {res} {us}-{them}
            {g.ot ? " OT" : ""}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Upcoming</span>
        )}
      </button>
    );
  }
  const aw = played && (g.as ?? 0) > (g.hs ?? 0);
  const hw = played && (g.hs ?? 0) > (g.as ?? 0);
  const involves = g.h === save.team || g.a === save.team;
  return (
    <button type="button" onClick={() => played && onOpen(g.id)} className={`flex w-full items-center gap-2 px-3 py-2 text-left ${odd ? "bg-surface" : "bg-background"} ${involves ? "border-l-2 border-primary" : ""}`}>
      <div className="min-w-0 flex-1 space-y-1">
        <div className={`flex items-center gap-2 text-sm ${aw ? "font-bold" : ""}`}>
          <TeamMark team={away} size={22} />
          <span className="flex-1 truncate">{away?.n}</span>
          <span className="tabular-nums">{played ? g.as : ""}</span>
        </div>
        <div className={`flex items-center gap-2 text-sm ${hw ? "font-bold" : ""}`}>
          <TeamMark team={home} size={22} />
          <span className="flex-1 truncate">{home?.n}</span>
          <span className="tabular-nums">{played ? g.hs : ""}</span>
        </div>
      </div>
      <span className="w-16 text-right text-xs text-muted-foreground">{played ? (g.ot ? "Final/OT" : "Final") + (g.real ? " ·real" : "") : label}</span>
    </button>
  );
}

function StandingsView({ save }: { save: RebuildSave }) {
  const [conf, setConf] = useState<"AFC" | "NFC">(save.teams[save.team]?.conf ?? "AFC");
  const tables = divisionTables(save).filter((d) => d.conf === conf);
  return (
    <>
      <Segmented
        value={conf}
        onChange={setConf}
        options={[
          { v: "AFC", label: "AFC" },
          { v: "NFC", label: "NFC" },
        ]}
      />
      {tables.map((d) => (
        <Panel key={d.div} title={`${d.conf} ${d.div}`}>
          <div className="mb-1 flex px-2 text-[10px] font-semibold uppercase text-muted-foreground">
            <span className="flex-1">Team</span>
            <span className="w-12 text-right">W-L</span>
            <span className="w-10 text-right">Div</span>
            <span className="w-12 text-right">PF</span>
            <span className="w-12 text-right">PA</span>
            <span className="w-10 text-right">Strk</span>
          </div>
          {d.teams.map((r) => {
            const t = save.teams[r.t];
            const last = r.form[r.form.length - 1];
            let n = 0;
            for (let i = r.form.length - 1; i >= 0 && r.form[i] === last; i--) n++;
            return (
              <div key={r.t} className={`flex items-center rounded-lg px-2 py-1.5 text-sm tabular-nums ${r.t === save.team ? "bg-surface-2 font-semibold" : ""}`}>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <TeamMark team={t} size={22} />
                  <span className="truncate">{t?.nick}</span>
                </span>
                <span className="w-12 text-right">{recordText(r.w, r.l, r.ties)}</span>
                <span className="w-10 text-right text-muted-foreground">{recordText(r.divW, r.divL, r.divT)}</span>
                <span className="w-12 text-right">{r.pf}</span>
                <span className="w-12 text-right">{r.pa}</span>
                <span className="w-10 text-right text-muted-foreground">{last ? `${last}${n}` : "—"}</span>
              </div>
            );
          })}
        </Panel>
      ))}
      <p className="text-xs text-muted-foreground">
        Ties are broken by head-to-head, division record, conference record and point differential.
      </p>
    </>
  );
}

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
  return (
    <>
      <div className="flex gap-1.5 overflow-x-auto pb-1" data-no-pull>
        {CATS.map((c) => (
          <button key={c.k} type="button" onClick={() => setCat(c.k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${cat === c.k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border">
        {list.map(({ p, v }, i) => (
          <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className={`flex w-full items-center gap-2.5 px-3 py-2 text-left active:bg-surface-2 ${i % 2 ? "bg-surface" : "bg-background"} ${p.t === save.team ? "border-l-2 border-primary" : ""}`}>
            <span className="w-5 text-center text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            <Face p={p} team={save.teams[p.t]} size={32} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{p.n}</div>
              <div className="text-xs text-muted-foreground">
                {p.p} · {save.teams[p.t]?.ab ?? "FA"}
              </div>
            </div>
            <span className="font-display text-lg tabular-nums">{v.toLocaleString()}</span>
          </button>
        ))}
        {list.length === 0 && <div className="p-4 text-sm text-muted-foreground">No stats yet.</div>}
      </div>
      <p className="text-xs text-muted-foreground">Season totals: real games before your save plus every simulated game.</p>
    </>
  );
}
