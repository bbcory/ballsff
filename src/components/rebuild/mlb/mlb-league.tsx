/** Rebuild MLB — League: standings, schedule, leaders, award races, news and the history book. */
import { useState } from "react";
import { awardRaces } from "@/lib/rebuild/mlb/people";
import { dateLabel, keyDays } from "@/lib/rebuild/mlb/rules";
import { divisionOrder, gamesBack, pctOf, seedsOf, type MlbSave } from "@/lib/rebuild/mlb/season";
import { MODE_LABEL, teamMode } from "@/lib/rebuild/mlb/trade";
import { DIV_NAME, FINISH, LEADER_CATS, leadersOf, LG, ordinal } from "@/lib/rebuild/mlb/view";
import { orgOf } from "@/lib/rebuild/mlb/roster";
import { payrollOf, fmtMoney } from "@/lib/rebuild/mlb/money";
import { Bracket } from "./mlb-home";
import { PlayerSearch } from "../player-search";
import { Face, Chips, Empty, Ghost, Mark, Plate, PlayerRow, Rule, Section, Sheet, StatRow, Tabs } from "./mlb-ui";

export type LeagueView = "standings" | "schedule" | "leaders" | "awards" | "news" | "history";
export const LEAGUE_VIEWS: LeagueView[] = ["standings", "schedule", "leaders", "awards", "news", "history"];

export function LeagueTab({ save, view, setView, openPlayer, openGame, openTeam }: { save: MlbSave; view: LeagueView; setView: (v: LeagueView) => void; openPlayer: (id: string) => void; openGame: (id: string) => void; openTeam: (t: number) => void }) {
  const list = () =>
    save.players
      .filter((p) => p.t >= -1)
      .map((p) => {
        const t = save.teams[p.t];
        return { id: p.id, n: p.n, pos: p.p, ovr: p.ovr, team: t?.ab ?? "Free agent", also: t ? `${t.n} ${t.city} ${t.ab}` : "free agent" };
      });
  return (
    <>
      <PlayerSearch list={list} face={(id) => {
        const p = save.players.find((x) => x.id === id);
        return p ? <Face p={p} team={save.teams[p.t]} size={34} /> : null;
      }} stamp={save} openPlayer={openPlayer}>
      <Tabs value={view} onChange={setView} options={[{ v: "standings", label: "Standings" }, { v: "schedule", label: "Schedule" }, { v: "leaders", label: "Leaders" }, { v: "awards", label: "Awards" }, { v: "news", label: "News" }, { v: "history", label: "History" }]} />
      {view === "standings" && <Standings save={save} openTeam={openTeam} openGame={openGame} />}
      {view === "schedule" && <Schedule save={save} openGame={openGame} />}
      {view === "leaders" && <Leaders save={save} openPlayer={openPlayer} />}
      {view === "awards" && <Awards save={save} openPlayer={openPlayer} />}
      {view === "news" && <NewsList save={save} />}
      {view === "history" && <History save={save} />}
      </PlayerSearch>
    </>
  );
}

function Standings({ save, openTeam, openGame }: { save: MlbSave; openTeam: (t: number) => void; openGame: (id: string) => void }) {
  const my = save.teams[save.team]!.lg;
  const [lg, setLg] = useState<"0" | "1">(String(my) as "0" | "1");
  const [mode, setMode] = useState<"div" | "wc">("div");
  const L = Number(lg);
  const winter = save.phase === "winter";
  const rec = (t: number) => (winter ? { w: save.teams[t]!.w, l: save.teams[t]!.l, d: 0, form: "" } : { w: save.rec[t]!.w, l: save.rec[t]!.l, d: save.rec[t]!.rs - save.rec[t]!.ra, form: save.rec[t]!.form });
  const order = (d: number) => (winter ? save.teams.map((_, i) => i).filter((i) => save.teams[i]!.lg === L && save.teams[i]!.div === d).sort((a, b) => save.teams[b]!.w - save.teams[a]!.w) : divisionOrder(save, L, d));
  const line = (t: number, gb: string, cut = false) => {
    const r = rec(t);
    return (
      <button key={t} type="button" onClick={() => openTeam(t)} className={`flex w-full items-center gap-2 py-2 text-left text-sm ${cut ? "!border-t-2 !border-t-primary" : ""}`}>
        <Mark team={save.teams[t]} size={24} />
        <span className={`min-w-0 flex-1 truncate ${t === save.team ? "font-bold" : "font-medium"}`}>{save.teams[t]!.nick}</span>
        <span className="w-14 text-right tabular-nums">{r.w}-{r.l}</span>
        <span className="w-10 text-right tabular-nums text-muted-foreground">{gb}</span>
        {!winter && <span className={`w-11 text-right tabular-nums ${r.d > 0 ? "text-success" : r.d < 0 ? "text-destructive" : ""}`}>{r.d > 0 ? "+" : ""}{r.d}</span>}
      </button>
    );
  };
  const head = <div className="flex gap-2 pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" /><span className="w-14 text-right">W-L</span><span className="w-10 text-right">Back</span>{!winter && <span className="w-11 text-right">Runs</span>}</div>;
  const wc = () => {
    const seeds = seedsOf(save, L);
    const winners = seeds.slice(0, 3);
    const rest = save.teams.map((_, i) => i).filter((i) => save.teams[i]!.lg === L && !winners.includes(i)).sort((a, b) => pctOf(save.rec[b]) - pctOf(save.rec[a]) || a - b);
    const last = seeds[5]!;
    return (
      <>
        <Section title="Division leaders">{head}<div className="mb-list">{winners.map((t) => line(t, ""))}</div></Section>
        <Section title="Wild card">{head}<div className="mb-list">{rest.map((t, i) => { const g = gamesBack(save, t, last); return line(t, i < 3 ? (g < 0 ? `+${-g}` : "–") : String(g), i === 3); })}</div><Rule>Three wild cards. The gold line is the cut.</Rule></Section>
      </>
    );
  };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Chips value={lg} onChange={setLg} options={[{ v: "0", label: "American" }, { v: "1", label: "National" }]} />
        {!winter && <Chips value={mode} onChange={setMode} options={[{ v: "div", label: "Divisions" }, { v: "wc", label: "Wild card" }]} />}
      </div>
      {save.post && (save.phase === "post" || save.phase === "over") && <div className="mt-4"><Bracket save={save} openGame={openGame} /></div>}
      {winter && <p className="mt-2 text-xs text-muted-foreground">Final standings from last season.</p>}
      {mode === "wc" && !winter ? wc() : [0, 1, 2].map((d) => { const o = order(d); return <Section key={d} title={`${LG[L]} ${DIV_NAME[d]}`}>{head}<div className="mb-list">{o.map((t) => { const a = rec(o[0]!), b = rec(t); const g = (a.w - b.w + (b.l - a.l)) / 2; return line(t, g ? String(g) : "–"); })}</div></Section>; })}
    </>
  );
}

function Schedule({ save, openGame }: { save: MlbSave; openGame: (id: string) => void }) {
  const games = save.games.filter((g) => g.h === save.team || g.a === save.team);
  const months = [...new Set(games.map((g) => dateLabel(save.day0, g.day).slice(0, 3)))];
  const nowM = dateLabel(save.day0, Math.min(save.day, games[games.length - 1]?.day ?? 0)).slice(0, 3);
  const [m, setM] = useState(months.includes(nowM) ? nowM : (months[0] ?? ""));
  if (!games.length) return <Empty title="No schedule yet" hint="It comes out on Opening Day." />;
  const kd = keyDays(save.day0);
  const list = games.filter((g) => dateLabel(save.day0, g.day).startsWith(m));
  return (
    <>
      <Chips value={m} onChange={setM} options={months.map((x) => ({ v: x, label: x }))} />
      <div className="mb-list mt-1">
        {list.map((g) => {
          const home = g.h === save.team;
          const opp = save.teams[home ? g.a : g.h]!;
          const r = save.rec[home ? g.a : g.h]!;
          const done = g.hs != null;
          const us = home ? g.hs : g.as, th = home ? g.as : g.hs;
          return (
            <button key={g.id} type="button" disabled={!done} onClick={() => openGame(String(g.id))} className="flex w-full items-center gap-2.5 py-2 text-left text-sm">
              <span className={`w-12 shrink-0 text-xs ${g.day === save.day ? "font-bold text-primary" : "text-muted-foreground"}`}>{dateLabel(save.day0, g.day)}</span>
              <Mark team={opp} size={24} />
              <span className="min-w-0 flex-1 truncate">{home ? "vs" : "at"} {opp.nick} {!done && r.gp > 0 && <span className="text-xs text-muted-foreground">{r.w}-{r.l}</span>}</span>
              {done ? <><span className={`mb-num text-lg ${us! > th! ? "text-success" : "text-destructive"}`}>{us! > th! ? "W" : "L"}</span><span className="mb-num w-12 text-right text-lg">{us}-{th}</span></> : g.day === kd.deadline ? <span className="text-xs text-primary">Deadline</span> : null}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Leaders({ save, openPlayer }: { save: MlbSave; openPlayer: (id: string) => void }) {
  const [who, setWho] = useState<"all" | "mine">("all");
  if (!Object.keys(save.bat).length) return <Empty title="No stats yet" hint="Leaders show up once games are played." />;
  return (
    <>
      <Chips value={who} onChange={setWho} options={[{ v: "all", label: "Whole league" }, { v: "mine", label: "Your club" }]} />
      {LEADER_CATS.map((c) => {
        const rows = leadersOf(save, c, 5, who === "mine" ? save.team : undefined);
        return rows.length ? (
          <Section key={c.key} title={c.label}>
            <div className="mb-list">{rows.map((r, i) => <button key={r.p.id} type="button" onClick={() => openPlayer(r.p.id)} className="flex w-full items-center gap-2.5 py-1.5 text-left text-sm"><span className="mb-num w-5 text-lg text-muted-foreground">{i + 1}</span><Mark team={save.teams[r.p.t]} size={22} /><span className={`min-w-0 flex-1 truncate ${r.p.t === save.team ? "font-bold" : "font-medium"}`}>{r.p.n}</span><span className="mb-num text-xl">{r.v}</span></button>)}</div>
          </Section>
        ) : null;
      })}
    </>
  );
}

function Awards({ save, openPlayer }: { save: MlbSave; openPlayer: (id: string) => void }) {
  if (!Object.keys(save.bat).length) return <Empty title="No races yet" hint="Check back a few weeks into the season." />;
  return (
    <>
      {Object.entries(awardRaces(save, 5)).map(([k, list]) => list.length ? (
        <Section key={k} title={k}>
          <div className="mb-list">{list.map((r, i) => <button key={r.id} type="button" onClick={() => openPlayer(r.id)} className="flex w-full items-center gap-2.5 py-2 text-left"><span className="mb-num w-5 text-lg text-muted-foreground">{i + 1}</span><Mark team={save.teams[r.t]} size={24} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.n}</span><span className="block text-xs text-muted-foreground">{r.line}</span></span><span className="mb-num text-lg">{r.war.toFixed(1)}</span></button>)}</div>
        </Section>
      ) : null)}
      <Rule>Ranked by wins added over a replacement player, from what each man has actually done this season.</Rule>
    </>
  );
}

function NewsList({ save }: { save: MlbSave }) {
  const list = [...save.news].reverse().slice(0, 80);
  if (!list.length) return <Empty title="No news yet" />;
  return <div className="mb-list">{list.map((n, i) => <div key={i} className="flex gap-3 py-2.5 text-sm"><span className="w-12 shrink-0 text-xs text-muted-foreground">{n.d > 0 && n.d < 300 && n.y === save.season ? dateLabel(save.day0, n.d) : n.y}</span><span className="min-w-0 flex-1 leading-snug">{n.t}</span></div>)}</div>;
}

function History({ save }: { save: MlbSave }) {
  const h = [...save.history].reverse();
  if (!h.length) return <Empty title="Your history starts now" hint="Every season you finish is kept here." />;
  const titles = h.filter((x) => x.champ === save.team).length;
  return (
    <>
      <StatRow cells={[{ label: "Seasons", v: h.length }, { label: "Titles", v: titles }, { label: "Playoff years", v: h.filter((x) => x.po > 0).length }]} />
      {h.map((x) => (
        <Section key={x.y} title={String(x.y)}>
          <div className="flex items-center gap-3"><Mark team={save.teams[x.champ]} size={32} /><div className="min-w-0 flex-1 text-sm leading-snug"><b>{save.teams[x.champ]?.nick}</b> beat the {save.teams[x.runner]?.nick} in the World Series.<br /><span className="text-xs text-muted-foreground">You: {x.w}-{x.l}, {ordinal(x.place)} in the division. {FINISH[x.po]}.</span></div></div>
          {x.awards && <div className="mb-list mt-2">{Object.entries(x.awards).map(([k, v]) => <div key={k} className="py-1.5 text-xs"><span className="font-semibold">{k}:</span> <span className="text-muted-foreground">{v}</span></div>)}</div>}
        </Section>
      ))}
    </>
  );
}

/** Another club: how it's doing, what it's trying to do, and its best players. */
export function TeamSheet({ save, t, onClose, openPlayer, goTrade }: { save: MlbSave; t: number | undefined; onClose: () => void; openPlayer: (id: string) => void; goTrade: (deal: string) => void }) {
  const tm = t != null ? save.teams[t] : undefined;
  const m = t != null && tm ? teamMode(save, t) : null;
  const best = t != null ? orgOf(save, t).filter((p) => p.r40 && p.lv === 0).sort((a, b) => b.ovr - a.ovr).slice(0, 14) : [];
  const farm = t != null ? orgOf(save, t).filter((p) => p.lv > 0).sort((a, b) => b.pot - a.pot).slice(0, 5) : [];
  const pay = t != null && tm ? payrollOf(save, t) : null;
  const r = t != null ? save.rec[t] : undefined;
  return (
    <Sheet open={!!tm} onClose={onClose} title={tm?.n ?? ""} team={tm}>
      {tm && m && pay && t != null && (
        <>
          <StatRow cells={[{ label: "Record", v: save.phase === "winter" ? `${tm.w}-${tm.l}` : `${r?.w}-${r?.l}` }, { label: "Payroll", v: fmtMoney(pay.total) }, { label: MODE_LABEL[m.mode], v: <span className="text-[1rem]">{LG[tm.lg]} {DIV_NAME[tm.div]}</span> }]} />
          <p className="mt-2 text-sm">{m.why} Managed by {save.coaches[t]?.n}.</p>
          {t !== save.team && <Ghost className="mt-3 w-full" onClick={() => goTrade(`${t}|||0`)}>Talk trade</Ghost>}
          <Section title="Best players"><div className="mb-list">{best.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} right={<Plate v={p.ovr} />} />)}</div></Section>
          <Section title="Top of the farm"><div className="mb-list">{farm.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} right={<Plate v={p.ovr} size="sm" />} />)}</div></Section>
        </>
      )}
    </Sheet>
  );
}
