/**
 * Rebuild — Home: the team's headquarters. One screen that answers, for the time of year it is:
 * where the team stands (header), what's next and the one thing to do about it (game desk, or the
 * offseason step), what needs a decision (alerts), and what's happening around the league.
 *
 * Dec 2026 redesign (Cory: "should feel like the team's headquarters… change based on the time of
 * year"). Every feature of the old Hub is still here; the order and the look changed. Facts come
 * from lib/rebuild/hq.ts (tested for every phase), the year and phase from lib/rebuild/phase.ts.
 */
import { newsWords } from "@/lib/rebuild/news-words";
import { Activity, Briefcase, CalendarClock, ChevronRight, FileSignature, ListOrdered, Trophy, UserPlus, Users, Wallet, type LucideIcon } from "lucide-react";
import { fmtMoney } from "@/lib/rebuild/contracts";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { attention, finishLine, headlines, hqView, ordinal, playoffRace, record, roadAhead, type Attention, playedThisWeek, goalAtEnd } from "@/lib/rebuild/hq";
import { capSheetNow, rosterMax } from "@/lib/rebuild/office";
import { goalMet, GOAL_LABEL } from "@/lib/rebuild/owner";
import { divisionTables, gamesInWeek, isPlayed, leaders, nextGame, standings, weekLabel, WILD_CARD, type RebuildSave } from "@/lib/rebuild/season";
import { AssistantCard } from "./assistant-card";
import { HqHeader } from "./hq-header";
import { JobOffers, JumpInCard, OwnerCard, PeopleCard } from "./hub-extra";
import { GameDesk } from "./hub-game";
import { Face, TeamMark, lastName } from "./kit";
import { OffseasonHub, StartOffseason } from "./offseason";
import { AlertRow, Plate, SecLink, Section, StatStrip, teamVars } from "./ui";

type GoTab = (tab: "team" | "office" | "league" | "draft", view?: string) => void;

export function Hub({
  save,
  update,
  work,
  busy,
  openGame,
  openPlayer,
  goTab,
  openCall,
  openJump,
  goTrade,
}: {
  save: RebuildSave;
  update: (fn: (s: RebuildSave) => void) => void;
  work: (label: string, fn: (s: RebuildSave) => void) => void;
  busy: string | null;
  openGame: (id: string) => void;
  openPlayer: (id: string) => void;
  goTab: GoTab;
  openCall: (mode: "moments" | "full" | "jump") => void;
  openJump: () => void;
  goTrade: (deal: string) => void;
}) {
  const { phase: ph } = hqView(save);
  const playing = ph.kind === "preseason" || ph.kind === "season" || ph.kind === "playoffs";
  const closing = ph.kind === "wrapup" && !save.off;

  return (
    <div>
      <HqHeader save={save} />
      <JobOffers save={save} update={update} />

      {/* The one thing to do, for the time of year. */}
      {playing && <GameDesk save={save} work={work} busy={busy} openGame={openGame} openPlayer={openPlayer} openCall={openCall} goTab={goTab} />}
      {closing && <SeasonClose save={save} work={work} busy={busy} />}
      {save.off && (
        <div className="rb-sec">
          <OffseasonHub save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} goTab={goTab} />
        </div>
      )}

      <NeedsYou save={save} goTab={goTab} openPlayer={openPlayer} />
      <PeopleCard save={save} update={update} openPlayer={openPlayer} goTrade={goTrade} />
      <FrontOffice save={save} goTab={goTab} />

      {ph.kind === "season" && <Road save={save} goTab={goTab} />}
      <AssistantCard save={save} update={update} work={work} busy={busy} />

      {playing && <Race save={save} goTab={goTab} />}
      {(ph.kind === "playoffs" || closing) && <PlayoffResults save={save} openGame={openGame} />}
      <AroundTheLeague save={save} goTab={goTab} openPlayer={openPlayer} />
      <OwnerCard save={save} update={update} />
      <JumpInCard onOpen={openJump} />
    </div>
  );
}

// ---------------------------------------------------------------- what needs you

const KIND_ICON: Record<Attention["kind"], LucideIcon> = {
  cap: Wallet,
  roster: Users,
  injury: Activity,
  depth: ListOrdered,
  deadline: CalendarClock,
  waivers: UserPlus,
  contracts: FileSignature,
  owner: Briefcase,
  scout: ListOrdered,
  staff: Users,
};

function NeedsYou({ save, goTab, openPlayer }: { save: RebuildSave; goTab: GoTab; openPlayer: (id: string) => void }) {
  const items = attention(save);
  if (!items.length) return null;
  const urgent = items.filter((a) => a.tone === "bad").length;
  return (
    <Section title="Needs you" action={<span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{urgent ? `${urgent} urgent · ${items.length} total` : `${items.length}`}</span>}>
      <div className="space-y-1.5">
        {items.map((a) => (
          <AlertRow key={a.key} tone={a.tone} icon={KIND_ICON[a.kind]} title={a.title} detail={a.detail} onClick={() => ("player" in a.go ? openPlayer(a.go.player) : goTab(a.go.tab, a.go.view))} />
        ))}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- front office

function FrontOffice({ save, goTab }: { save: RebuildSave; goTab: GoTab }) {
  const { phase: ph, trade } = hqView(save);
  const sheet = capSheetNow(save, save.team);
  const left = save.deadline - save.week + 1;
  const tradeSub = trade.open ? (ph.kind === "offseason" ? "All offseason" : left <= 3 ? `${left} ${left === 1 ? "week" : "weeks"} left` : `Through ${weekLabel(save.deadline)}`) : trade.chip === "Closed" ? `Reopens for ${ph.played + 1}` : trade.chip;
  return (
    <Section title="Front office" action={<SecLink onClick={() => goTab("office", "cap")}>Office</SecLink>}>
      <StatStrip
        cells={[
          { label: `${sheet.year} cap space`, value: fmtMoney(sheet.space), tone: sheet.space < 0 ? "bad" : undefined, sub: sheet.projected ? "Projected" : `Of ${fmtMoney(sheet.cap + sheet.carry)}`, onClick: () => goTab("office", "cap") },
          { label: "Roster", value: `${sheet.active}/${rosterMax(save)}`, tone: sheet.active > rosterMax(save) ? "bad" : undefined, sub: `${sheet.ps} practice · ${sheet.ir} IR`, onClick: () => goTab("team", "roster") },
          { label: "Trades", value: trade.open ? "Open" : "Closed", sub: tradeSub, onClick: () => goTab("office", "trade") },
        ]}
      />
    </Section>
  );
}

// ---------------------------------------------------------------- the road ahead

function Road({ save, goTab }: { save: RebuildSave; goTab: GoTab }) {
  // On a bye the matchup board already shows the next game: the road starts after it.
  const stops = roadAhead(save, 4, playedThisWeek(save) ? save.week : (nextGame(save)?.week ?? save.week));
  if (!stops.length) return null;
  const games = stops.filter((s) => s.opp != null);
  const avg = games.length ? games.reduce((s, x) => s + x.rank, 0) / games.length : 0;
  const read = !games.length ? "" : avg <= 11 ? "A hard stretch" : avg >= 22 ? "A soft stretch" : "A mixed stretch";
  return (
    <Section title="After that" action={<SecLink onClick={() => goTab("league", "schedule")}>Schedule</SecLink>}>
      <div className="ps-paper ps-strip grid divide-x divide-border/70" style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}>
        {stops.map((s) => {
          const t = s.opp != null ? save.teams[s.opp] : undefined;
          return (
            <div key={s.week} className="min-w-0 px-2 first:pl-0">
              <div className="text-[11px] font-semibold text-muted-foreground">Wk {s.week}</div>
              {t ? (
                <>
                  <div className="mt-1 flex items-center gap-1.5">
                    <TeamMark team={t} size={22} />
                    <span className="rb-num truncate text-xl">
                      {s.home ? "" : "@"}
                      {t.ab}
                    </span>
                  </div>
                  <div className={`mt-0.5 text-[11px] font-semibold ${s.rank <= 8 ? "text-destructive" : s.rank > 24 ? "text-success" : "text-muted-foreground"}`}>{ordinal(s.rank)} roster</div>
                </>
              ) : (
                <div className="rb-num mt-1 text-xl text-muted-foreground">Bye</div>
              )}
            </div>
          );
        })}
      </div>
      {read && (
        <p className="mt-2 text-xs text-muted-foreground">
          {read}: the next {games.length} {games.length === 1 ? "opponent ranks" : "opponents average"} {ordinal(Math.round(avg))} of {save.teams.length} by roster.
        </p>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- the race

function Race({ save, goTab }: { save: RebuildSave; goTab: GoTab }) {
  const me = save.team;
  const team = save.teams[me];
  const div = divisionTables(save).find((d) => d.conf === team?.conf && d.div === team?.div);
  const final = save.week >= WILD_CARD;
  const showField = save.week >= 10 || final;
  if (!div || !team) return null;
  const lead = div.teams[0];
  return (
    <Section title={`${div.conf} ${div.div}`} action={<SecLink onClick={() => goTab("league", "standings")}>Standings</SecLink>}>
      <div className="rb-list">
        <div className="flex items-center gap-2 pb-1 text-[10px] font-semibold text-muted-foreground">
          <span className="flex-1">Team</span>
          <span className="w-10 text-right">W-L</span>
          <span className="w-8 text-right">Div</span>
          <span className="w-9 text-right">Diff</span>
          <span className="w-8 text-right">GB</span>
        </div>
        {div.teams.map((r, i) => {
          const t = save.teams[r.t];
          const gb = lead ? (lead.w - r.w + (r.l - lead.l)) / 2 : 0;
          const diff = r.pf - r.pa;
          return (
            <div key={r.t} className={`flex items-center gap-2 py-1.5 text-sm ${r.t === me ? "rb-edge -ml-3 pl-3 font-semibold" : ""}`}>
              <span className="w-3 shrink-0 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              <TeamMark team={t} size={22} />
              <span className="min-w-0 flex-1 truncate">{t?.nick}</span>
              <span className="w-10 text-right tabular-nums">{record(r)}</span>
              <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">
                {r.divW}-{r.divL}
              </span>
              <span className={`w-9 text-right text-xs tabular-nums ${diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground"}`}>{diff > 0 ? `+${diff}` : diff}</span>
              <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{gb === 0 ? "—" : gb}</span>
            </div>
          );
        })}
      </div>

      {showField && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="font-display text-base leading-none">{final ? `${team.conf} playoff field` : `${team.conf} if it ended today`}</span>
            <span className="text-[11px] text-muted-foreground">7 get in</span>
          </div>
          <Field save={save} conf={team.conf} final={final} />
        </div>
      )}
    </Section>
  );
}

/** Seeds 1–7 as a strip, then the teams chasing with games back. The cut is a visible line. */
function Field({ save, conf, final }: { save: RebuildSave; conf: "AFC" | "NFC"; final: boolean }) {
  const race = playoffRace(save, conf, final ? 0 : 3);
  const rows = standings(save);
  const inField = race.filter((r) => r.spot <= 7);
  const chasing = race.filter((r) => r.spot > 7);
  return (
    <>
      <div className="grid grid-cols-7 gap-1">
        {inField.map((r) => {
          const mine = r.t === save.team;
          return (
            <div key={r.t} className={`flex flex-col items-center gap-0.5 py-1.5 ${mine ? "bg-surface" : ""}`} style={mine ? { boxShadow: "inset 0 -3px 0 var(--tm-ink)" } : undefined}>
              <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">{r.spot}</span>
              <TeamMark team={save.teams[r.t]} size={24} />
              <span className={`text-[10px] tabular-nums ${mine ? "font-bold" : "text-muted-foreground"}`}>{record(rows[r.t])}</span>
            </div>
          );
        })}
      </div>
      {chasing.length > 0 && (
        <div className="mt-1.5 flex items-center gap-3 border-t border-dashed border-destructive/50 pt-1.5 text-[11px]">
          <span className="shrink-0 font-semibold text-muted-foreground">Chasing</span>
          {chasing.map((r) => (
            <span key={r.t} className={`flex min-w-0 items-center gap-1 ${r.t === save.team ? "font-bold" : "text-muted-foreground"}`}>
              <TeamMark team={save.teams[r.t]} size={16} />
              <span className="truncate">{save.teams[r.t]?.ab}</span>
              <span className="tabular-nums">{r.back === 0 ? "tied" : `${r.back} back`}</span>
            </span>
          ))}
        </div>
      )}
    </>
  );
}

const ROUND_SHORT: Record<number, string> = { 1: "Wild Card", 2: "Divisional", 3: "Conf. title", 4: "Super Bowl" };

function PlayoffResults({ save, openGame }: { save: RebuildSave; openGame: (id: string) => void }) {
  const games = [WILD_CARD, WILD_CARD + 1, WILD_CARD + 2, WILD_CARD + 3].flatMap((w) => gamesInWeek(save, w).filter(isPlayed));
  if (!games.length) return null;
  return (
    <Section title="Playoff results">
      <div className="rb-list">
        {[...games].reverse().map((g) => {
          const aw = (g.as ?? 0) > (g.hs ?? 0);
          const mine = g.h === save.team || g.a === save.team;
          return (
            <button key={g.id} type="button" onClick={() => openGame(g.id)} className={`flex w-full items-center gap-2 py-1.5 text-left text-sm active:bg-surface-2/60 ${mine ? "rb-edge -ml-3 pl-3" : ""}`}>
              <span className="w-[4.6rem] shrink-0 truncate text-[11px] text-muted-foreground">{ROUND_SHORT[g.po ?? 1]}</span>
              <TeamMark team={save.teams[g.a]} size={18} />
              <span className={`tabular-nums ${aw ? "font-bold" : "text-muted-foreground"}`}>
                {save.teams[g.a]?.ab} {g.as}
              </span>
              <span className="text-xs text-muted-foreground">at</span>
              <TeamMark team={save.teams[g.h]} size={18} />
              <span className={`tabular-nums ${aw ? "text-muted-foreground" : "font-bold"}`}>
                {save.teams[g.h]?.ab} {g.hs}
              </span>
              {g.ot && <span className="text-[11px] text-muted-foreground">OT</span>}
              <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          );
        })}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- around the league

const LEADER_CATS = [
  { k: "py" as const, label: "Passing yards" },
  { k: "ry" as const, label: "Rushing yards" },
  { k: "wy" as const, label: "Receiving yards" },
  { k: "sks" as const, label: "Sacks" },
];

function AroundTheLeague({ save, goTab, openPlayer }: { save: RebuildSave; goTab: GoTab; openPlayer: (id: string) => void }) {
  const news = headlines(save, 4);
  const tops = LEADER_CATS.map((c) => ({ ...c, top: leaders(save, c.k, 1)[0] })).filter((c) => c.top);
  if (!news.length && !tops.length) return null;
  return (
    <Section title="Around the league" action={<SecLink onClick={() => goTab("league", "news")}>All news</SecLink>}>
      {news.length > 0 && (
        <div className="rb-list">
          {news.map((n, i) => {
            const t = n.t?.[0];
            return (
              <button key={`${n.s}-${n.w}-${i}`} type="button" onClick={() => goTab("league", "news")} className="flex w-full items-start gap-2.5 py-2 text-left active:bg-surface-2/60">
                {t != null ? <TeamMark team={save.teams[t]} size={22} className="mt-0.5" /> : <span className="mt-0.5 h-[22px] w-[22px] shrink-0" />}
                <span className={`min-w-0 flex-1 text-sm leading-snug ${n.big ? "font-semibold" : ""}`}>{arcadeOn() ? newsWords(n.txt) : n.txt}</span>
              </button>
            );
          })}
        </div>
      )}
      {tops.length > 0 && (
        <>
          <div className="mb-1 mt-4 flex items-baseline justify-between">
            <span className="font-display text-base leading-none">League leaders</span>
            <SecLink onClick={() => goTab("league", "leaders")}>More</SecLink>
          </div>
          <div className="grid grid-cols-2 gap-x-4">
            {tops.map((c) => {
              const top = c.top;
              if (!top) return null;
              return (
                <button key={c.k} type="button" onClick={() => openPlayer(top.p.id)} className="flex min-w-0 items-center gap-2 border-t border-border/70 py-2 text-left active:opacity-70">
                  <Face p={top.p} team={save.teams[top.p.t]} size={34} className="!rounded-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] text-muted-foreground">{c.label}</span>
                    <span className={`block truncate text-sm font-semibold ${top.p.t === save.team ? "text-primary" : ""}`}>
                      {lastName(top.p.n)} <span className="text-[11px] font-normal text-muted-foreground">{save.teams[top.p.t]?.ab}</span>
                    </span>
                  </span>
                  <span className="rb-num shrink-0 text-xl">{c.k === "sks" ? top.v : top.v.toLocaleString()}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- the season is over, the offseason isn't open

function SeasonClose({ save, work, busy }: { save: RebuildSave; work: (label: string, fn: (s: RebuildSave) => void) => void; busy: string | null }) {
  const { phase: ph, stand, ranks } = hqView(save);
  const champ = save.champion != null ? save.teams[save.champion] : undefined;
  const won = save.champion === save.team;
  const row = stand.row;
  const job = save.job;
  const met = job && !job.fired ? (arcadeOn() ? goalAtEnd(save, job.goal) : goalMet(save, job.goal)) : null;
  const pf = row ? [...standings(save)].filter((r) => r.pf > row.pf).length + 1 : 0;
  const pa = row ? [...standings(save)].filter((r) => r.pa < row.pa).length + 1 : 0;
  return (
    <>
      <section className="rb-sec">
        <div className="rb-board rb-board-cut relative overflow-hidden" style={teamVars(champ)}>
          <i className="absolute inset-y-0 left-0 w-2" style={{ background: "var(--tm)" }} aria-hidden />
          <i className="absolute inset-y-0 left-2 w-1" style={{ background: "var(--tm2)" }} aria-hidden />
          <div className="flex items-center gap-3 py-3 pl-6 pr-3">
            <TeamMark team={champ} size={46} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                <Trophy className="h-3.5 w-3.5" aria-hidden /> {ph.played} champions
              </div>
              <div className="font-display text-2xl leading-tight">{won ? "You won the Super Bowl" : (champ?.n ?? "Champion to be decided")}</div>
            </div>
          </div>
        </div>
      </section>

      <Section title={`Your ${ph.played} season`}>
        <div className="font-display text-2xl leading-tight">{finishLine(save) ?? stand.race}</div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {stand.place}
          {stand.seed ? ` · ${stand.seed} seed` : ""}
        </p>
        <StatStrip
          className="mt-3"
          cells={[
            { label: "Record", value: record(row) },
            { label: "Points scored", value: row?.pf ?? 0, sub: pf ? `${ordinal(pf)} of ${save.teams.length}` : undefined },
            { label: "Points allowed", value: row?.pa ?? 0, sub: pa ? `${ordinal(pa)} fewest` : undefined },
          ]}
        />
        {job && !job.fired && met != null && (
          <div className="rb-alert mt-3" data-tone={met ? "good" : "warn"}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                Owner's goal: {GOAL_LABEL[job.goal].toLowerCase()} · {met ? "met" : "missed"}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">Job security is reviewed when the offseason opens. Roster finished {ordinal(ranks.ovrRank)} overall.</span>
            </span>
            <Plate v={job.sec} />
          </div>
        )}
      </Section>

      <div className="rb-sec">
        <StartOffseason save={save} work={work} busy={busy} />
      </div>
    </>
  );
}
