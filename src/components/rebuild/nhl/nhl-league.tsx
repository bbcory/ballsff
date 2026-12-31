/** Rebuild NHL — League: standings, leaders, scores, news, awards and the rafters. */
import { useMemo, useState } from "react";
import { AWARDS, book, CAREER_RECORDS, careerOf, race, SEASON_RECORDS, statText, type AwardKey } from "@/lib/rebuild/nhl/awards";
import { capSheet } from "@/lib/rebuild/nhl/office";
import { strengthRanks } from "@/lib/rebuild/nhl/owner";
import { compareRows, dayText, leagueOrder, playerOf, playoffField, standings, type HSave, type Row } from "@/lib/rebuild/nhl/season";
import { shortDay } from "@/lib/rebuild/nhl/store";
import { MODE_TEXT, teamMode } from "@/lib/rebuild/nhl/trade";
import { gaa, money, pts, seasonLabel, svPct, type HPlayer, type HStat } from "@/lib/rebuild/nhl/types";
import { dealText, FINISH, lastGames, ordinal, otText, resultFor, seasonText, sv, teamGames } from "@/lib/rebuild/nhl/view";
import { Bracket } from "./nhl-home";
import { writeDeal } from "./nhl-office";
import { SYSTEMS } from "@/lib/rebuild/nhl/coaches";
import { POS_SHORT } from "@/lib/rebuild/nhl/types";
import { PlayerSearch } from "../player-search";
import { Face, Chips, Cta, Empty, Flag, Ghost, Mark, Plate, PlayerRow, Rule, Section, Sheet, StatRow, Tabs } from "./nhl-ui";

export const LEAGUE_VIEWS = ["standings", "leaders", "schedule", "news", "awards", "rafters"] as const;
export type LeagueView = (typeof LEAGUE_VIEWS)[number];
interface P { save: HSave; openPlayer: (id: string) => void; openGame: (id: string) => void; openTeam: (t: number) => void }

export function LeagueTab({ view, setView, ...p }: P & { view: LeagueView; setView: (v: LeagueView) => void }) {
  const list = () =>
    p.save.players
      .filter((x) => x.st !== "dp" && x.st !== "ret")
      .map((x) => {
        const t = p.save.teams[x.t];
        return { id: x.id, n: x.n, pos: POS_SHORT[x.p], ovr: x.ovr, team: t?.ab ?? "Free agent", also: t ? `${t.n} ${t.city} ${t.nick} ${t.ab}` : "free agent" };
      });
  return (
    <>
      <PlayerSearch list={list} face={(id) => {
        const x = p.save.players.find((y) => y.id === id);
        return x ? <Face p={x} team={p.save.teams[x.t]} size={34} /> : null;
      }} stamp={p.save} openPlayer={p.openPlayer}>
      <Tabs value={view} onChange={setView} options={[{ v: "standings", label: "Standings" }, { v: "leaders", label: "Leaders" }, { v: "schedule", label: "Scores" }, { v: "news", label: "News" }, { v: "awards", label: "Awards" }, { v: "rafters", label: "Rafters" }]} />
      {view === "standings" && <Standings {...p} />}
      {view === "leaders" && <Leaders {...p} />}
      {view === "schedule" && <Schedule {...p} />}
      {view === "news" && <News {...p} />}
      {view === "awards" && <Awards {...p} />}
      {view === "rafters" && <Rafters {...p} />}
      </PlayerSearch>
    </>
  );
}

function Standings({ save, openTeam, openGame }: P) {
  const [by, setBy] = useState<"wild" | "div" | "all">("wild");
  const [conf, setConf] = useState<"East" | "West">(save.teams[save.team]?.conf ?? "East");
  const rows = standings(save);
  const cell = "w-8 text-right tabular-nums";
  const head = <div className="flex items-center pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" />{["GP", "W", "L", "OT"].map((h) => <span key={h} className={cell}>{h}</span>)}<span className="w-10 text-right">Pts</span><span className="hidden w-14 text-right min-[400px]:block">L10</span></div>;
  const row = (r: Row, i: number, inn?: boolean) => (
    <button key={r.t} type="button" onClick={() => openTeam(r.t)} className={`flex w-full items-center py-1.5 text-left text-sm ${r.t === save.team ? "bg-surface font-bold" : ""}`}>
      <span className="nh-num w-6 shrink-0 text-sm text-muted-foreground">{i + 1}</span><Mark team={save.teams[r.t]} size={20} />
      <span className="min-w-0 flex-1 truncate pl-2">{save.teams[r.t]?.nick}{inn === false ? "" : ""}</span>
      {[r.gp, r.w, r.l, r.otl].map((v, j) => <span key={j} className={cell}>{v}</span>)}<span className="nh-num w-10 text-right text-lg">{r.pts}</span><span className="hidden w-14 text-right text-xs font-normal text-muted-foreground min-[400px]:block">{r.l10}</span>
    </button>
  );
  const f = playoffField(save, conf, rows);
  const names = Object.keys(f.divs);
  const wc = rows.filter((r) => save.teams[r.t]?.conf === conf && !names.some((d) => (f.divs[d] ?? []).slice(0, 3).includes(r.t))).sort(compareRows);
  return (
    <>
      {save.po && save.phase !== "season" && <Bracket save={save} openGame={openGame} />}
      <div className="mt-2"><Chips value={by} onChange={setBy} options={[{ v: "wild", label: "Playoff spots" }, { v: "div", label: "Divisions" }, { v: "all", label: "League" }]} /></div>
      {by !== "all" && <Chips value={conf} onChange={setConf} options={[{ v: "East", label: "East" }, { v: "West", label: "West" }]} />}
      {by === "wild" && <>{names.map((d) => <Section key={d} title={d}>{head}<div className="nh-list">{(f.divs[d] ?? []).slice(0, 3).map((t, i) => row(rows[t]!, i))}</div></Section>)}<Section title="Wild card">{head}<div className="nh-list">{wc.map((r, i) => <div key={r.t} className={i === 2 ? "!border-t-2 !border-t-destructive" : ""}>{row(r, i)}</div>)}</div><Rule>The top three in each division are in, plus the next two in the conference. The red line is the cut.</Rule></Section></>}
      {by === "div" && names.map((d) => <Section key={d} title={d}>{head}<div className="nh-list">{(f.divs[d] ?? []).map((t, i) => row(rows[t]!, i))}</div></Section>)}
      {by === "all" && <Section title="League">{head}<div className="nh-list">{leagueOrder(rows).map((r, i) => row(r, i))}</div><p className="mt-2 text-xs text-muted-foreground">Ordered by points per game.</p></Section>}
    </>
  );
}

function Leaders({ save, openPlayer }: P) {
  const [who, setWho] = useState<"nhl" | "mine">("nhl");
  const [when, setWhen] = useState<"reg" | "po">(save.phase === "playoffs" ? "po" : "reg");
  const src = when === "po" ? save.post : save.stats;
  const all = useMemo(() => Object.entries(src).map(([id, s]) => ({ p: playerOf(save, id), s })).filter((x): x is { p: HPlayer; s: HStat } => !!x.p && !!x.s.gp), [src, save, save.day]);
  const pool = all.filter((x) => who === "nhl" || x.p.t === save.team);
  const most = Math.max(1, ...all.map((x) => x.s.gp ?? 0));
  const top = (t: string, f: (s: HStat, p: HPlayer) => number, show: (s: HStat) => string, keep: (x: { p: HPlayer; s: HStat }) => boolean = (x) => x.p.p !== "G", low = false) => {
    const list = pool.filter(keep).sort((a, b) => (low ? f(a.s, a.p) - f(b.s, b.p) : f(b.s, b.p) - f(a.s, a.p))).slice(0, 5);
    return <Section key={t} title={t}><div className="nh-list">{list.map((x, i) => <button key={x.p.id} type="button" onClick={() => openPlayer(x.p.id)} className="flex w-full items-center gap-2.5 py-1.5 text-left"><span className="nh-num w-4 text-muted-foreground">{i + 1}</span><Mark team={save.teams[x.p.t]} size={20} /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{x.p.n}</span><span className="nh-num text-lg">{show(x.s)}</span></button>)}</div>{!list.length && <p className="text-sm text-muted-foreground">Nobody yet.</p>}</Section>;
  };
  const g = (x: { p: HPlayer; s: HStat }) => x.p.p === "G" && (x.s.gp ?? 0) >= most * 0.3;
  return (
    <>
      <div className="flex flex-wrap gap-2"><Chips value={who} onChange={setWho} options={[{ v: "nhl", label: "League" }, { v: "mine", label: "Your team" }]} />{Object.keys(save.post).length > 0 && <Chips value={when} onChange={setWhen} options={[{ v: "reg", label: "Season" }, { v: "po", label: "Playoffs" }]} />}</div>
      {top("Points", (s) => pts(s) + (s.g ?? 0) / 100, (s) => String(pts(s)))}
      {top("Goals", (s) => s.g ?? 0, (s) => String(s.g ?? 0))}
      {top("Assists", (s) => s.a ?? 0, (s) => String(s.a ?? 0))}
      {top("Points by a defenseman", (s) => pts(s), (s) => String(pts(s)), (x) => x.p.p === "D")}
      {top("Save percentage", (s) => svPct(s), (s) => sv(s), g)}
      {top("Goals against average", (s) => gaa(s), (s) => gaa(s).toFixed(2), g, true)}
      {top("Wins", (s) => s.w ?? 0, (s) => String(s.w ?? 0), (x) => x.p.p === "G")}
      {top("Power-play points", (s) => s.ppp ?? 0, (s) => String(s.ppp ?? 0))}
      {top("Hits", (s) => s.hit ?? 0, (s) => String(s.hit ?? 0))}
      {top("Blocked shots", (s) => s.blk ?? 0, (s) => String(s.blk ?? 0))}
    </>
  );
}

function Schedule({ save, openGame, openTeam }: P) {
  const [who, setWho] = useState<"mine" | "day">("mine");
  const po = save.po?.games ?? [];
  const lastDay = Math.max(0, ...[...save.schedule, ...po].filter((g) => g.hs != null).map((g) => g.d));
  const [day, setDay] = useState(lastDay);
  const mine = teamGames(save, save.team);
  const next = mine.findIndex((g) => g.hs == null);
  const from = next < 0 ? Math.max(0, mine.length - 20) : Math.max(0, next - 6);
  const [a, setA] = useState(from);
  const games = [...save.schedule, ...po].filter((g) => g.d === day);
  return (
    <>
      <Chips value={who} onChange={setWho} options={[{ v: "mine", label: "Your games" }, { v: "day", label: "By day" }]} />
      {who === "mine" ? (
        <>
          {a > 0 && <Ghost className="mb-1 mt-2 w-full" onClick={() => setA(Math.max(0, a - 20))}>Earlier games</Ghost>}
          <div className="nh-list">
            {mine.slice(a, from + 26).map((g) => {
              const home = g.h === save.team;
              const o = home ? g.a : g.h;
              const r = g.hs != null ? resultFor(g, save.team) : null;
              return <button key={g.id} type="button" onClick={() => (r ? openGame(g.id) : openTeam(o))} className="flex min-h-11 w-full items-center gap-2.5 text-left text-sm"><span className="w-[4.6rem] shrink-0 text-xs text-muted-foreground">{dayText(save, g.d)}</span><Mark team={save.teams[o]} size={22} /><span className="min-w-0 flex-1 truncate">{home ? "vs" : "at"} {save.teams[o]?.nick}{g.po ? <span className="text-xs text-muted-foreground"> · game {g.gn}</span> : ""}</span>{r ? <span className={`nh-num text-lg ${r === "W" ? "text-success" : r === "L" ? "text-destructive" : "text-warning"}`}>{r === "O" ? "OTL" : r} {home ? `${g.hs}-${g.as}` : `${g.as}-${g.hs}`}</span> : null}</button>;
            })}
          </div>
        </>
      ) : (
        <>
          <div className="mt-2 flex items-center gap-2"><Ghost onClick={() => setDay(Math.max(0, day - 1))}>Back</Ghost><span className="flex-1 text-center font-display text-lg">{dayText(save, day)}</span><Ghost onClick={() => setDay(day + 1)}>Next</Ghost></div>
          <div className="nh-list mt-2">{games.map((g) => <button key={g.id} type="button" disabled={g.hs == null} onClick={() => openGame(g.id)} className="flex min-h-12 w-full items-center gap-2 text-left text-sm"><Mark team={save.teams[g.a]} size={22} /><span className="nh-num w-6 text-center text-xl">{g.as ?? ""}</span><span className="flex-1 text-center text-xs text-muted-foreground">{g.hs == null ? "at" : `Final${otText(g)}`}</span><span className="nh-num w-6 text-center text-xl">{g.hs ?? ""}</span><Mark team={save.teams[g.h]} size={22} /></button>)}</div>
          {!games.length && <Empty title="No games this day" />}
        </>
      )}
    </>
  );
}

const KINDS = { all: "Everything", trade: "Trades", sign: "Signings", injury: "Injuries", award: "Honors", mine: "Your team" } as const;
function News({ save, openPlayer }: P) {
  const [k, setK] = useState<keyof typeof KINDS>("all");
  const [n, setN] = useState(40);
  const list = [...save.news].reverse().filter((x) => (k === "all" ? x.k !== "move" : k === "mine" ? x.tm === save.team || x.k === "you" : x.k === k));
  return (
    <>
      <Chips value={k} onChange={(v) => { setK(v); setN(40); }} options={(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((v) => ({ v, label: KINDS[v] }))} />
      <div className="nh-list">{list.slice(0, n).map((x, i) => <button key={i} type="button" disabled={!x.p || !playerOf(save, x.p)} onClick={() => x.p && openPlayer(x.p)} className="flex w-full items-start gap-2.5 py-2.5 text-left text-sm leading-snug">{x.tm != null ? <Mark team={save.teams[x.tm]} size={20} /> : <span className="w-6 shrink-0" />}<span className="min-w-0 flex-1">{x.t}</span><span className="shrink-0 pt-0.5 text-[11px] text-muted-foreground">{x.s === save.season && save.phase !== "offseason" ? shortDay(save, x.d) : seasonLabel(x.s)}</span></button>)}</div>
      {!list.length && <Empty title="Nothing yet" />}
      {list.length > n && <Ghost className="mt-2 w-full" onClick={() => setN(n + 40)}>Show more</Ghost>}
    </>
  );
}

function Awards({ save, openPlayer }: P) {
  const years = Object.keys(save.awards ?? {}).map(Number).sort((a, b) => b - a);
  const live = save.phase !== "offseason";
  const [y, setY] = useState(live ? "now" : String(years[0] ?? "now"));
  const done = save.awards?.[Number(y)];
  return (
    <>
      {years.length > 0 && <Chips value={y} onChange={setY} options={[...(live ? [{ v: "now", label: "The races" }] : []), ...years.map((x) => ({ v: String(x), label: seasonLabel(x) }))]} />}
      {y === "now" ? (
        (["hart", "ross", "rocket", "norris", "vezina", "calder", "selke", ...(save.phase === "playoffs" ? ["smythe"] : [])] as AwardKey[]).map((k) => <Section key={k} title={AWARDS[k].n} action={<span className="text-xs text-muted-foreground">{AWARDS[k].for}</span>}><div className="nh-list">{race(save, k, 3).map((x, i) => <button key={x.p.id} type="button" onClick={() => openPlayer(x.p.id)} className="flex w-full items-center gap-2.5 py-1.5 text-left"><span className="nh-num w-4 text-muted-foreground">{i + 1}</span><Mark team={save.teams[x.p.t]} size={20} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{x.p.n}</span><span className="block text-xs text-muted-foreground">{statText(x.p, x.s)}</span></span></button>)}</div></Section>)
      ) : done ? (
        <>
          <Section title="Trophies"><div className="nh-list">{(Object.keys(AWARDS) as AwardKey[]).filter((k) => done[k]).map((k) => { const w = done[k]!; return <button key={k} type="button" disabled={!w.id || !playerOf(save, w.id)} onClick={() => openPlayer(w.id)} className="flex w-full items-center gap-2.5 py-2 text-left"><Mark team={save.teams[w.t]} size={22} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{w.n}</span><span className="block text-xs text-muted-foreground">{w.l}</span></span><span className="max-w-[40%] shrink-0 text-right text-xs font-semibold leading-tight">{AWARDS[k].n}<span className="block font-normal text-muted-foreground">{AWARDS[k].for}</span></span></button>; })}</div></Section>
          {done.stars && <Section title="First All-Star team"><div className="nh-list">{done.stars.map((w) => <div key={w.id} className="flex items-center gap-2.5 py-1.5"><Mark team={save.teams[w.t]} size={20} /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{w.n}</span><span className="text-xs text-muted-foreground">{w.l}</span></div>)}</div></Section>}
        </>
      ) : <Empty title="No awards yet" hint="They're handed out when the Cup is won." />}
    </>
  );
}

function Rafters({ save }: P) {
  const banners = save.history.flatMap((h) => {
    if (h.team == null) return [];
    const t = h.team;
    const f = h.finish[t] ?? 0;
    const out: { k: string; a: string; y: number; t: number }[] = [];
    if (f === 5) out.push({ k: "cup", a: "Stanley Cup", y: h.season, t });
    else if (f === 4) out.push({ k: "conf", a: `${save.teams[t]?.conf}ern champions`, y: h.season, t });
    const div = save.teams[t]?.div;
    if (h.rows.every((r, x) => x === t || save.teams[x]?.div !== div || r[0] < (h.rows[t]?.[0] ?? 0))) out.push({ k: "div", a: `${div} champions`, y: h.season, t });
    return out;
  });
  const b = book(save);
  const now = (k: string) => {
    let top: { n: string; v: number } | null = null;
    for (const p of save.players) {
      if (p.st === "dp" || p.gpn < 200) continue;
      const c = careerOf(save, p.id);
      const v = k === "p" ? pts(c) : ((c as Record<string, number>)[k] ?? 0);
      if (!top || v > top.v) top = { n: p.n, v };
    }
    return top;
  };
  return (
    <>
      <Section title="Your banners">
        {banners.length ? <div className="flex flex-wrap gap-2.5">{banners.map((x, i) => <div key={i} className="nh-banner" data-k={x.k}><span className="text-[10px] font-bold leading-tight">{x.a}</span><span className="nh-num mt-1.5 text-xl">{seasonLabel(x.y)}</span></div>)}</div> : <Empty title="The rafters are empty" hint="Win your division, your conference or the Cup and a banner goes up." />}
      </Section>
      <Section title="Season by season">
        {save.history.length ? <div className="nh-list">{[...save.history].reverse().map((h) => { const t = h.team ?? save.team; const r = h.rows[t]; return <div key={h.season} className="flex items-center gap-2.5 py-2 text-sm"><span className="w-14 text-xs text-muted-foreground">{seasonLabel(h.season)}</span><Mark team={save.teams[t]} size={20} /><span className="min-w-0 flex-1"><span className="block font-semibold">{r?.[1]}-{r?.[2]}-{r?.[3]}, {r?.[0]} points</span><span className="block text-xs text-muted-foreground">{FINISH[h.finish[t] ?? 0]}. Cup: {save.teams[h.champ]?.nick}</span></span></div>; })}</div> : <p className="text-sm text-muted-foreground">Your first season is still being played.</p>}
      </Section>
      <Section title="Season records"><div className="nh-list">{SEASON_RECORDS.map((r) => { const m = b.sea[r.k]; return <div key={r.k} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{r.label}</span><span className="block text-xs text-muted-foreground">{m ? `${m.n}, ${seasonLabel(m.s)}` : r.who}</span></span>{m && <Flag tone="gold">New</Flag>}<span className="nh-num text-2xl">{m?.v ?? r.v}</span></div>; })}</div></Section>
      <Section title="Career records"><div className="nh-list">{CAREER_RECORDS.map((r) => { const a = now(r.k); const beat = !!a && a.v >= r.v; return <div key={r.k} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{r.label}</span><span className="block text-xs text-muted-foreground">{beat ? a?.n : r.who}{a && !beat ? `. Active best: ${a.n}, ${a.v.toLocaleString("en-US")}` : ""}</span></span><span className="nh-num text-2xl">{(beat ? a!.v : r.v).toLocaleString("en-US")}</span></div>; })}</div></Section>
      {b.hall.length > 0 && <Section title="Hall of Fame"><div className="nh-list">{[...b.hall].reverse().map((h, i) => <div key={i} className="py-2 text-sm"><span className="font-semibold">{h.n}</span><span className="block text-xs text-muted-foreground">{h.l} · {seasonLabel(h.s)}</span></div>)}</div></Section>}
    </>
  );
}

export function TeamSheet({ save, t, onClose, openPlayer, goTrade }: { save: HSave; t: number | undefined; onClose: () => void; openPlayer: (id: string) => void; goTrade: (deal: string) => void }) {
  const team = t === undefined ? undefined : save.teams[t];
  if (t === undefined || !team) return null;
  const r = standings(save)[t]!;
  const c = save.coaches[t];
  const men = save.players.filter((p) => p.t === t && (p.st === "nhl" || p.st === "ir" || p.st === "ltir")).sort((a, b) => b.ovr - a.ovr);
  const kids = save.players.filter((p) => p.t === t && (p.st === "out" || p.st === "ahl") && p.age <= 23).sort((a, b) => b.pot - a.pot).slice(0, 6);
  const s = capSheet(save, t);
  const picks = save.picks.filter((p) => p.t === t && p.r === 1);
  const last = lastGames(save, t, 10);
  const open = t !== save.team && save.phase !== "playoffs" && !(save.phase === "season" && save.day > save.deadline);
  return (
    <Sheet open onClose={onClose} title={team.n} team={team} {...(open ? { footer: <Cta onClick={() => goTrade(writeDeal({ a: save.team, b: t, aGive: [], bGive: [] }))}>Call about a trade</Cta> } : {})}>
      <StatRow cells={[{ label: "Record", v: `${r.w}-${r.l}-${r.otl}`, sub: `${r.pts} points` }, { label: "Lineup", v: ordinal(strengthRanks(save)[t] ?? 1), sub: "in the league" }, { label: "Cap room", v: money(s.inSeason ? Math.max(0, s.canAdd) : s.cap - s.total) }]} />
      {last.length > 0 && <div className="mt-3 flex gap-1">{last.map((g) => { const x = resultFor(g, t); return <span key={g.id} className="nh-res" data-r={x}>{x === "O" ? "OT" : x}</span>; })}</div>}
      {t !== save.team && <p className="mt-3 text-sm">{MODE_TEXT[teamMode(save, t)]}.</p>}
      {c && <p className="mt-1 text-xs text-muted-foreground">Coach {c.n} plays {SYSTEMS[c.sys].label.toLowerCase()}. First-round picks: {picks.length ? picks.map((p) => `${p.y}${p.o !== t ? ` (${save.teams[p.o]?.ab})` : ""}`).join(", ") : "none"}.</p>}
      <Section title="Roster"><div className="nh-list">{men.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age}${seasonText(save, p) ? ` · ${seasonText(save, p)}` : ""}`} note={dealText(save, p)} right={<Plate v={p.ovr} />} />)}</div></Section>
      {kids.length > 0 && <Section title="Coming up"><div className="nh-list">{kids.map((p) => <PlayerRow key={p.id} save={save} p={p} onClick={() => openPlayer(p.id)} sub={`${p.age} · ${p.st === "ahl" ? team.ahl : (p.club ?? "")}`} right={<Plate v={p.ovr} />} />)}</div></Section>}
    </Sheet>
  );
}
