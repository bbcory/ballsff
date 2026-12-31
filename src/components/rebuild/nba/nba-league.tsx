/**
 * Rebuild NBA — the League tab: standings with the cut lines, the schedule, leaders, the
 * bracket, news, award races, the history book and the league office.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { newsWords } from "@/lib/rebuild/news-words";
import { Hard } from "../hard";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PlayerSearch } from "../player-search";
import { Chips, Segmented } from "../kit";
import { Empty, Flag } from "../ui";
import { NbFace, NbBadge, NbLink, NbRow, NbSection, NbTabs, lastName, ps } from "./nba-ui";
import { AllStarView, CupView } from "./nba-events";
import { LeagueOffice } from "./nba-office-league";
import type { NbaUpdate } from "./use-nba-save";
import { dpoyRace, leaders, mipRace, mvpRace, rookieRace, sixthRace } from "@/lib/rebuild/nba/awards";
import { keyNight, ordinal, resultLine, winChance } from "@/lib/rebuild/nba/brief";
import { dateText, seasonText } from "@/lib/rebuild/nba/cba";
import { confOrder, standings } from "@/lib/rebuild/nba/league";
import { byId, pct, per, type NbaSave, type Series } from "@/lib/rebuild/nba/save";
import { ROUND_NAME } from "@/lib/rebuild/nba/season";
import { CONF_NAME, fullName, type NGame, type NPlayer, type NStat } from "@/lib/rebuild/nba/types";
import { narrowTable } from "./narrow-tables";

export type LeagueView = "standings" | "schedule" | "leaders" | "playoffs" | "cup" | "allstar" | "news" | "awards" | "history" | "office";
export const LEAGUE_VIEWS: LeagueView[] = ["standings", "schedule", "leaders", "playoffs", "cup", "allstar", "news", "awards", "history", "office"];

interface Props {
  save: NbaSave;
  view: LeagueView;
  setView: (v: LeagueView) => void;
  update: NbaUpdate;
  openGame: (id: number) => void;
  openPlayer: (id: string) => void;
  openTeam: (t: number) => void;
}

export function LeagueTab(props: Props) {
  const { save, view, setView } = props;
  const list = () =>
    save.players
      .filter((p) => p.t >= -1)
      .map((p) => {
        const t = save.teams[p.t];
        return { id: p.id, n: p.n, pos: p.p, ovr: p.ovr, team: t?.ab ?? "Free agent", also: t ? `${fullName(t)} ${t.ab}` : "free agent" };
      });
  return (
    <div>
      <PlayerSearch list={list} face={(id) => {
        const p = save.players.find((x) => x.id === id);
        return p ? <NbFace p={p} team={save.teams[p.t]} size={34} /> : null;
      }} stamp={save} openPlayer={props.openPlayer}>
      <NbTabs
        className={ps("ps-tabs-wrap")}
        value={view}
        onChange={setView}
        options={[
          { v: "standings", label: "Standings" },
          { v: "schedule", label: "Schedule" },
          { v: "leaders", label: "Leaders" },
          { v: "playoffs", label: "Playoffs" },
          { v: "cup", label: "The Cup" },
          { v: "allstar", label: "All-Star" },
          { v: "news", label: "News" },
          { v: "awards", label: "Awards" },
          { v: "history", label: "History" },
          { v: "office", label: "League office", count: save.lg.pending ? 1 : undefined },
        ]}
      />
      <div className="pt-4">
        {view === "standings" && <Standings {...props} />}
        {view === "schedule" && <Schedule {...props} />}
        {view === "leaders" && <Leaders {...props} />}
        {view === "playoffs" && <Bracket {...props} />}
        {view === "cup" && <CupView save={save} openGame={props.openGame} openPlayer={props.openPlayer} />}
        {view === "allstar" && <AllStarView save={save} openPlayer={props.openPlayer} />}
        {view === "news" && <News {...props} />}
        {view === "awards" && <Awards {...props} />}
        {view === "history" && <History {...props} />}
        {view === "office" && <LeagueOffice save={save} update={props.update} />}
      </div>
      </PlayerSearch>
    </div>
  );
}

function Standings({ save, openTeam }: Props) {
  const [conf, setConf] = useState<number>(save.teams[save.team]!.conf);
  const order = confOrder(save, conf);
  return (
    <div>
      <Segmented
        value={String(conf)}
        onChange={(v) => setConf(Number(v))}
        options={[
          { v: "0", label: "East" },
          { v: "1", label: "West" },
        ]}
      />
      <div className={narrowTable("standings")}>
      <NbSection title={`${CONF_NAME[conf]}ern Conference`}>
        <div className="flex items-center gap-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="w-5" />
          <span className="w-[22px]" />
          <span className="min-w-0 flex-1">Team</span>
          <span className="w-12 text-right">W-L</span>
          <span className="w-8 text-right">GB</span>
          <span className="w-9 text-right">L10</span>
          <span className="w-8 text-right">Strk</span>
        </div>
        <ul>
          {order.map((r) => {
            const t = save.teams[r.t]!;
            const mine = r.t === save.team;
            const cut = r.seed === 6 || (save.lg.playIn && r.seed === 10) || (!save.lg.playIn && r.seed === 8);
            const l10 = r.last.reduce((s, v) => s + v, 0);
            return (
              <li key={r.t} className={cut ? "border-b-2 border-dashed border-[var(--tm-ink)]" : "border-b border-border/60"}>
                <button type="button" onClick={() => openTeam(r.t)} className="flex w-full items-center gap-2 py-2 text-left">
                  <span className="nb-num w-5 text-right text-base text-muted-foreground">{r.seed}</span>
                  <NbBadge team={t} size={22} />
                  <span className={`min-w-0 flex-1 truncate text-sm ${mine ? "font-bold" : "font-medium"}`}>{t.n}</span>
                  <span className="nb-num w-12 text-right text-base">
                    {r.w}-{r.l}
                  </span>
                  <span className="w-8 text-right text-[11px] text-muted-foreground">{r.gb > 0 ? r.gb : "–"}</span>
                  <span className="w-9 text-right text-[11px] text-muted-foreground">
                    {l10}-{r.last.length - l10}
                  </span>
                  <span className={`w-8 text-right text-[11px] font-semibold ${r.strk > 0 ? "text-success" : r.strk < 0 ? "text-destructive" : "text-muted-foreground"}`}>{r.strk > 0 ? `W${r.strk}` : r.strk < 0 ? `L${-r.strk}` : "–"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
          {save.lg.playIn ? "Top six make the playoffs. Seven through ten play in: seven and eight get two chances to win one game, nine and ten must win two." : "Top eight make the playoffs."} Ties go to head-to-head record, then conference record.
        </p>
      </NbSection>
      </div>
    </div>
  );
}

function Schedule({ save, openGame }: Props) {
  const [mode, setMode] = useState<"mine" | "day">("mine");
  const [day, setDay] = useState(save.day);
  const mine = save.games.filter((g) => g.h === save.team || g.a === save.team).sort((a, b) => a.d - b.d);
  const next = mine.findIndex((g) => g.hs === undefined);
  const [showAll, setShowAll] = useState(false);
  const from = showAll ? 0 : Math.max(0, (next < 0 ? mine.length : next) - 5);
  const list = mode === "mine" ? mine.slice(from, showAll ? undefined : from + 20) : save.games.filter((g) => g.d === day);
  const days = [...new Set(save.games.map((g) => g.d))].sort((a, b) => a - b);
  const step = (dir: number) => {
    const i = days.findIndex((d) => d >= day);
    const j = Math.max(0, Math.min(days.length - 1, (i < 0 ? days.length - 1 : days[i] === day ? i : i - (dir > 0 ? 1 : 0)) + dir));
    setDay(days[j] ?? day);
  };
  return (
    <div>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { v: "mine", label: "My games" },
          { v: "day", label: "Around the league" },
        ]}
      />
      {mode === "day" && (
        <div className="mt-3 flex items-center justify-between">
          <button type="button" aria-label="Earlier" className="rb-ghost !min-h-9 !px-2" onClick={() => step(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-sm font-semibold">
            {dateText(save.season, day, true)}
            {day === save.day ? " · today" : ""}
          </div>
          <button type="button" aria-label="Later" className="rb-ghost !min-h-9 !px-2" onClick={() => step(1)}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      <NbSection title={mode === "mine" ? `${seasonText(save.season)} schedule` : "Games"} action={mode === "mine" && !showAll && mine.length > 25 ? <NbLink onClick={() => setShowAll(true)}>Whole season</NbLink> : undefined}>
        {list.length === 0 ? (
          <Empty title="No games this day" />
        ) : (
          <ul className="nb-list">
            {list.map((g) => (mode === "mine" ? <MyGameRow key={g.id} save={save} g={g} openGame={openGame} /> : <DayGameRow key={g.id} save={save} g={g} openGame={openGame} />))}
          </ul>
        )}
      </NbSection>
    </div>
  );
}

function MyGameRow({ save, g, openGame }: { save: NbaSave; g: NGame; openGame: (id: number) => void }) {
  const home = g.h === save.team;
  const opp = save.teams[home ? g.a : g.h]!;
  const done = g.hs !== undefined;
  const line = done ? resultLine(save, g, save.team) : "";
  const c = done ? 0 : home ? winChance(save, g.h, g.a) : 1 - winChance(save, g.h, g.a);
  const key = !done ? keyNight(save, g) : null;
  const kind = g.k === "po" ? (ROUND_NAME[g.rd ?? 1] ?? "") : g.k === "pi" ? "Play-in" : g.k === "cup" || g.k === "cupko" ? "Cup" : g.k === "cupf" ? "Cup final" : "";
  return (
    <li>
      <button type="button" disabled={!done || !save.box[g.id]} onClick={() => openGame(g.id)} className="flex w-full items-center gap-2 py-2 text-left">
        <span className="w-14 shrink-0 text-[11px] text-muted-foreground">{dateText(save.season, g.d)}</span>
        <NbBadge team={opp} size={24} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            <span className="text-muted-foreground">{home ? "vs" : "at"}</span> {opp.n}
          </span>
          {(kind || key) && <span className="block truncate text-[10px] text-[var(--tm-ink)]">{kind || key}</span>}
        </span>
        {done ? (
          <span className={`nb-num text-lg ${line.startsWith("W") ? "text-success" : "text-destructive"}`}>{line.split(" ").slice(0, 2).join(" ")}</span>
        ) : (
          <span className={`text-[11px] font-semibold ${c >= 0.6 ? "text-success" : c <= 0.4 ? "text-destructive" : "text-muted-foreground"}`}>{Math.round(c * 100)}%</span>
        )}
      </button>
    </li>
  );
}

function DayGameRow({ save, g, openGame }: { save: NbaSave; g: NGame; openGame: (id: number) => void }) {
  const h = save.teams[g.h]!;
  const a = save.teams[g.a]!;
  const done = g.hs !== undefined;
  const mine = g.h === save.team || g.a === save.team;
  return (
    <li>
      <button type="button" disabled={!save.box[g.id]} onClick={() => openGame(g.id)} className="flex w-full items-center gap-2 py-2 text-left">
        <NbBadge team={a} size={22} />
        <span className={`min-w-0 flex-1 truncate text-sm ${mine ? "font-bold" : ""}`}>
          {a.ab} <span className="text-muted-foreground">at</span> {h.ab}
        </span>
        <NbBadge team={h} size={22} />
        {done ? (
          <span className="nb-num w-20 text-right text-base">
            {g.as}-{g.hs}
            {g.ot ? " OT" : ""}
          </span>
        ) : (
          <span className="w-20 text-right text-[11px] text-muted-foreground">{Math.round(winChance(save, g.h, g.a) * 100)}% {h.ab}</span>
        )}
      </button>
    </li>
  );
}

const LEAD: { k: string; label: string; f: (s: NStat) => number; fmt?: (v: number) => string }[] = [
  { k: "pts", label: "Points", f: (s) => s.pts / s.gp },
  { k: "reb", label: "Rebounds", f: (s) => (s.orb + s.drb) / s.gp },
  { k: "ast", label: "Assists", f: (s) => s.ast / s.gp },
  { k: "stl", label: "Steals", f: (s) => s.stl / s.gp },
  { k: "blk", label: "Blocks", f: (s) => s.blk / s.gp },
  { k: "tpm", label: "Threes", f: (s) => s.tpm / s.gp },
  { k: "fg", label: "FG%", f: (s) => (s.fga / s.gp >= 8 ? pct(s.fgm, s.fga) * 100 : 0) },
  { k: "tp", label: "3P%", f: (s) => (s.tpa / s.gp >= 4 ? pct(s.tpm, s.tpa) * 100 : 0) },
];

function Leaders({ save, openPlayer }: Props) {
  const [k, setK] = useState("pts");
  const cat = LEAD.find((c) => c.k === k) ?? LEAD[0]!;
  const list = leaders(save, cat.f, 15, false);
  return (
    <div>
      <Chips value={k} onChange={setK} options={LEAD.map((c) => ({ v: c.k, label: c.label }))} />
      <NbSection title={`${cat.label}${k === "fg" || k === "tp" ? "" : " per game"}`}>
        {list.length === 0 || list[0]!.v === 0 ? (
          <Empty title="Not enough games yet" />
        ) : (
          <ol className="nb-list">
            {list.map((r, i) => (
              <li key={r.p.id}>
                <NbRow
                  p={r.p}
                  team={save.teams[r.p.t]}
                  size={32}
                  sub={`${save.teams[r.p.t]?.ab ?? ""} · ${r.p.s.gp} games`}
                  onClick={() => openPlayer(r.p.id)}
                  plate={false}
                  tone={r.p.t === save.team ? "team" : undefined}
                  right={
                    <span className="flex items-baseline gap-2">
                      <span className="nb-num text-2xl">{r.v.toFixed(1)}</span>
                      <span className="w-5 text-right text-[11px] text-muted-foreground">{i + 1}</span>
                    </span>
                  }
                />
              </li>
            ))}
          </ol>
        )}
      </NbSection>
      {save.phase !== "reg" && <p className="mt-2 text-[11px] text-muted-foreground">Regular-season numbers. Playoff numbers are on each player's page.</p>}
    </div>
  );
}

function SeriesCard({ save, s, openTeam }: { save: NbaSave; s: Series; openTeam: (t: number) => void }) {
  const line = (t: number, seed: number, w: number, other: number) => {
    const team = save.teams[t]!;
    const won = w === 4;
    const out = other === 4;
    return (
      <button type="button" onClick={() => openTeam(t)} className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left ${out ? "opacity-50" : ""}`}>
        <span className="w-4 text-[11px] text-muted-foreground">{seed}</span>
        <NbBadge team={team} size={22} />
        <span className={`min-w-0 flex-1 truncate text-sm ${won || t === save.team ? "font-bold" : ""}`}>{team.n}</span>
        <span className={`nb-num text-xl ${won ? "text-[var(--tm-ink)]" : ""}`}>{w}</span>
      </button>
    );
  };
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      {line(s.hi, s.sh, s.w[0], s.w[1])}
      <div className="border-t border-border/60" />
      {line(s.lo, s.sl, s.w[1], s.w[0])}
    </div>
  );
}

function Bracket({ save, openTeam }: Props) {
  const po = save.po;
  if (!po) {
    // Before the playoffs: the bracket if the season ended today.
    return (
      <div>
        <NbSection title="If the season ended today">
          {[0, 1].map((conf) => {
            const o = confOrder(save, conf);
            return (
              <div key={conf} className="mb-4">
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{CONF_NAME[conf]}</div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    [0, 7],
                    [3, 4],
                    [2, 5],
                    [1, 6],
                  ].map(([a, b]) => (
                    <div key={a} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 text-[11px] text-muted-foreground">{a! + 1}</span>
                        <span className={`truncate ${o[a!]!.t === save.team ? "font-bold" : ""}`}>{save.teams[o[a!]!.t]!.ab}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 text-[11px] text-muted-foreground">{b! + 1}</span>
                        <span className={`truncate ${o[b!]!.t === save.team ? "font-bold" : ""}`}>
                          {save.teams[o[b!]!.t]!.ab}
                          {save.lg.playIn && b! >= 6 ? " *" : ""}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {save.lg.playIn && <p className="text-[11px] text-muted-foreground">* Seeds seven and eight are decided in the play-in.</p>}
        </NbSection>
      </div>
    );
  }
  const rounds = [4, 3, 2, 1].filter((rd) => po.series.some((s) => s.rd === rd));
  return (
    <div>
      {po.champ !== undefined && (
        <div className={`mb-4 flex items-center gap-3 rounded-lg border border-[var(--tm-ink)] bg-surface p-3${ps("ps-paper")}`}>
          <NbBadge team={save.teams[po.champ]} size={44} />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{save.season} champions</div>
            <div className="nb-word truncate text-2xl">{fullName(save.teams[po.champ])}</div>
            {po.fmvp && <div className="text-[11px] text-muted-foreground">Finals MVP: {byId(save, po.fmvp)?.n}</div>}
          </div>
        </div>
      )}
      {rounds.length === 0 && (
        <NbSection title="Play-in">
          {po.pi.map((pi, conf) => (
            <div key={conf} className="mb-2 text-sm">
              <span className="font-semibold">{CONF_NAME[conf]}:</span> {pi.teams.map((t, i) => `${i + 7}. ${save.teams[t]!.ab}`).join(" · ")}
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground">Seven plays eight: the winner is the seventh seed. Nine plays ten: the loser is out. Then the two left play for the eighth seed.</p>
        </NbSection>
      )}
      {rounds.map((rd) => (
        <NbSection key={rd} title={ROUND_NAME[rd] ?? ""}>
          {rd === 4 ? (
            po.series.filter((s) => s.rd === 4).map((s) => <SeriesCard key="f" save={save} s={s} openTeam={openTeam} />)
          ) : (
            <div className="grid grid-cols-1 gap-3 desk:grid-cols-2">
              {[0, 1].map((conf) => (
                <div key={conf}>
                  <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{CONF_NAME[conf]}</div>
                  <div className="space-y-2">
                    {po.series
                      .filter((s) => s.rd === rd && s.conf === conf)
                      .sort((a, b) => a.sr - b.sr)
                      .map((s) => (
                        <SeriesCard key={`${rd}-${conf}-${s.sr}`} save={save} s={s} openTeam={openTeam} />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </NbSection>
      ))}
    </div>
  );
}

const NEWS_LABEL: Record<string, string> = { trade: "Trade", sign: "Signing", cut: "Waived", inj: "Injury", game: "Big night", award: "Award", draft: "Draft", dev: "Development", team: "Team", league: "League", coach: "Coaching", owner: "Owner", talk: "Talk" };

function News({ save, openPlayer }: Props) {
  const [k, setK] = useState("all");
  const kinds = ["all", "mine", ...Object.keys(NEWS_LABEL).filter((x) => save.news.some((n) => n.k === x))];
  const list = save.news.filter((n) => (k === "all" ? true : k === "mine" ? n.tm === save.team : n.k === k)).slice(0, 80);
  return (
    <div>
      <Chips value={k} onChange={setK} options={kinds.map((x) => ({ v: x, label: x === "all" ? "All" : x === "mine" ? "My team" : (NEWS_LABEL[x] ?? x) }))} />
      <NbSection title="News">
        {list.length === 0 ? (
          <Empty title="Nothing here yet" />
        ) : (
          <ul className="nb-list">
            {list.map((n, i) => (
              <li key={i} className="py-2.5">
                <button type="button" disabled={!n.p || n.p.includes(":")} onClick={() => n.p && openPlayer(n.p)} className="block w-full text-left">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <span className="text-[var(--tm-ink)]">{NEWS_LABEL[n.k] ?? n.k}</span>
                    <span>
                      {n.s !== save.season ? `${seasonText(n.s)} · ` : ""}
                      {dateText(n.s, n.d)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-sm font-semibold leading-snug">{n.t}</div>
                  {n.x && <div className="text-[12px] leading-snug text-muted-foreground">{arcadeOn() ? newsWords(n.x) : n.x}{/buyout/i.test(`${n.t} ${n.x}`) && <Hard w="nba.buyoutmkt" />}</div>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </NbSection>
    </div>
  );
}

function RaceList({ title, note, list, save, openPlayer, fmt }: { title: string; note?: string; list: { p: NPlayer; v: number }[]; save: NbaSave; openPlayer: (id: string) => void; fmt: (p: NPlayer) => string }) {
  return (
    <NbSection title={title}>
      {note && <p className="mb-1 text-[11px] leading-snug text-muted-foreground">{note}</p>}
      {list.length === 0 ? (
        <Empty title="No one qualifies yet" />
      ) : (
        <ol className="nb-list">
          {list.map((r, i) => (
            <li key={r.p.id}>
              <NbRow p={r.p} team={save.teams[r.p.t]} size={32} sub={`${save.teams[r.p.t]?.ab ?? ""} · ${fmt(r.p)}`} onClick={() => openPlayer(r.p.id)} tone={r.p.t === save.team ? "team" : undefined} tag={i === 0 ? <Flag tone="gold">Leads</Flag> : undefined} />
            </li>
          ))}
        </ol>
      )}
    </NbSection>
  );
}

function Awards({ save, openPlayer }: Props) {
  const line = (p: NPlayer) => `${per(p.s.pts, p.s.gp)} pts, ${per(p.s.orb + p.s.drb, p.s.gp)} reb, ${per(p.s.ast, p.s.gp)} ast`;
  const dline = (p: NPlayer) => `${per(p.s.stl, p.s.gp)} stl, ${per(p.s.blk, p.s.gp)} blk`;
  const aw = save.aw;
  if (aw && save.phase !== "reg") {
    const rows: [string, typeof aw.mvp][] = [
      ["Most Valuable Player", aw.mvp],
      ["Finals MVP", aw.fmvp],
      ["Defensive Player of the Year", aw.dpoy],
      ["Rookie of the Year", aw.roy],
      ["Sixth Man of the Year", aw.six],
      ["Most Improved Player", aw.mip],
      ["Coach of the Year", aw.coy],
      ["Executive of the Year", aw.eoy],
    ];
    const teamNames = ["All-League First Team", "All-League Second Team", "All-League Third Team"];
    return (
      <div>
        <NbSection title={`${seasonText(save.season)} awards`}>
          <ul className="nb-list">
            {rows
              .filter(([, w]) => !!w)
              .map(([label, w]) => (
                <li key={label} className="py-2.5">
                  <button type="button" disabled={w!.id.includes(":")} onClick={() => openPlayer(w!.id)} className="flex w-full items-center gap-2 text-left">
                    <NbBadge team={save.teams[w!.t]} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
                      <span className="block truncate text-sm font-semibold">{w!.n}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{w!.x}</span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </NbSection>
        {aw.all.map((five, i) => (
          <NbSection key={i} title={teamNames[i] ?? ""}>
            <p className="text-sm leading-relaxed">
              {five
                .map((id) => byId(save, id))
                .filter((p): p is NPlayer => !!p)
                .map((p) => `${p.n} (${save.teams[p.t]?.ab ?? "FA"})`)
                .join(", ")}
            </p>
          </NbSection>
        ))}
      </div>
    );
  }
  return (
    <div>
      <RaceList title="MVP race" note="Needs 65 games (scaled to games played so far). Production counts, and so does winning." list={mvpRace(save, 5)} save={save} openPlayer={openPlayer} fmt={line} />
      <RaceList title="Rookie of the Year" list={rookieRace(save, 5)} save={save} openPlayer={openPlayer} fmt={line} />
      <RaceList title="Defensive Player of the Year" list={dpoyRace(save, 5)} save={save} openPlayer={openPlayer} fmt={dline} />
      <RaceList title="Sixth Man" note="Comes off the bench in more than half his games." list={sixthRace(save, 3)} save={save} openPlayer={openPlayer} fmt={line} />
      <RaceList title="Most Improved" list={mipRace(save, 3)} save={save} openPlayer={openPlayer} fmt={line} />
    </div>
  );
}

export const FINISH = ["Missed the playoffs", "Lost in the play-in", "Lost in the first round", "Lost in the second round", "Lost in the conference finals", "Lost in the Finals", "Champions"];

function History({ save }: Props) {
  const recs = Object.entries(save.rec);
  const REC_LABEL: Record<string, string> = { "g:pts": "Points in a game", "g:reb": "Rebounds in a game", "g:ast": "Assists in a game", "g:tpm": "Threes in a game", "g:blk": "Blocks in a game", "g:stl": "Steals in a game" };
  return (
    <div>
      <NbSection title="Seasons">
        {save.hist.length === 0 ? (
          <Empty title="No finished seasons yet" hint="Champions, award winners and your own finishes are kept here." />
        ) : (
          <ul className="nb-list">
            {[...save.hist].reverse().map((h) => {
              const mine = h.rec[h.team];
              return (
                <li key={h.s} className="py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="nb-num w-14 text-lg text-muted-foreground">{seasonText(h.s)}</span>
                    <NbBadge team={save.teams[h.champ]} size={26} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{fullName(save.teams[h.champ])}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        beat {save.teams[h.runner]?.n}
                        {h.aw.mvp ? ` · MVP ${lastName(h.aw.mvp.n)}` : ""}
                      </span>
                    </span>
                  </div>
                  {mine && (
                    <div className="mt-1 pl-16 text-[11px] text-muted-foreground">
                      {save.teams[h.team]?.ab}: {mine[0]}-{mine[1]} · {FINISH[mine[2]] ?? ""}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </NbSection>
      <NbSection title="Records set in this save">
        {recs.length === 0 ? (
          <Empty title="None yet" hint="50-point games, 20-rebound nights and the like land here." />
        ) : (
          <ul className="nb-list">
            {recs.map(([k, r]) => (
              <li key={k} className="flex items-center gap-2 py-2">
                <span className="nb-num w-10 text-2xl">{r[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{REC_LABEL[k] ?? k}</span>
                  <span className="block truncate text-sm font-semibold">
                    {r[1]} · {save.teams[r[2]]?.ab} · {seasonText(r[3])}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </NbSection>
      {save.hof.length > 0 && (
        <NbSection title="Hall of Fame">
          <ul className="nb-list">
            {save.hof.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-semibold">{h.n}</span>
                <span className="text-[11px] text-muted-foreground">
                  Class of {h.s} · {h.pts.toLocaleString()} points
                </span>
              </li>
            ))}
          </ul>
        </NbSection>
      )}
      <p className="mt-3 text-[10px] text-muted-foreground">{ordinal(save.season - save.first + 1)} season of this save.</p>
    </div>
  );
}

