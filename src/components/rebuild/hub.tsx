/**
 * Rebuild — Hub: where the season stands, what needs you, and the sim buttons.
 */
import { AlertTriangle, ChevronRight, FastForward, Play, SkipForward, Trophy } from "lucide-react";
import { lineupWarnings } from "@/lib/rebuild/depth";
import { POS_LABEL } from "@/lib/rebuild/positions";
import {
  depthOf,
  divisionTables,
  gamesInWeek,
  isPlayed,
  leaders,
  nextGame,
  playoffSeeds,
  rosterOf,
  ROUND_NAME,
  SEASON_OVER,
  simWeek,
  standings,
  teamOverall,
  WILD_CARD,
  weekLabel,
  type RebuildSave,
} from "@/lib/rebuild/season";
import type { ScheduledGame } from "@/lib/rebuild/types";
import { toast } from "sonner";
import { Face, Ovr, Panel, TeamMark, readableOn, recordText, lastName } from "./kit";
import { fmtMoney } from "@/lib/rebuild/contracts";
import { capSheet, injuryLabel } from "@/lib/rebuild/office";
import { tradeWindowOpen } from "@/lib/rebuild/trade";
import { OffseasonHub, StartOffseason } from "./offseason";
import { JobOffers, JumpInCard, OwnerCard, PeopleCard, PlayChoices, Ticker } from "./hub-extra";
import { AssistantCard } from "./assistant-card";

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
  goTab: (tab: "team" | "office" | "league" | "draft", view?: string) => void;
  openCall: (mode: "moments" | "full" | "jump") => void;
  openJump: () => void;
  goTrade: (deal: string) => void;
}) {
  const me = save.team;
  const team = save.teams[me];
  const rows = standings(save);
  const mine = rows[me];
  const o = teamOverall(save, me);
  const next = nextGame(save);
  const myDiv = divisionTables(save).find((d) => d.conf === team?.conf && d.div === team?.div);
  const place = (myDiv?.teams.findIndex((r) => r.t === me) ?? 0) + 1;
  const last = [...save.schedule].filter((g) => (g.h === me || g.a === me) && isPlayed(g)).sort((a, b) => b.week - a.week)[0];
  const warnings = lineupWarnings(depthOf(save, me), rosterOf(save, me));
  const over = save.week >= SEASON_OVER;
  const inPlayoffs = save.week >= WILD_CARD;
  const eliminated = inPlayoffs && !over && !next;

  const simTo = (stopAt: number, label: string) =>
    work(label, (s) => {
      let guard = 0;
      while (s.week < stopAt && s.week < SEASON_OVER && guard++ < 40) simWeek(s);
    });

  return (
    <div className="space-y-3">
      {/* Team header */}
      <section className="overflow-hidden rounded-2xl border border-border" style={{ background: `linear-gradient(135deg, ${team?.c ?? "#222222"} 0%, ${team?.c ?? "#222222"} 60%, ${team?.c2 ?? "#111111"} 100%)` }}>
        <div className="flex items-center gap-3 p-4">
          <TeamMark team={team} size={52} />
          <div className="min-w-0 flex-1" style={{ color: readableOn(team?.c ?? "#222222") }}>
            <div className="truncate font-display text-2xl leading-tight drop-shadow">{team?.n}</div>
            <div className="text-sm opacity-90 drop-shadow">
              {mine ? recordText(mine.w, mine.l, mine.ties) : "0-0"} · {ordinal(place)} in {team?.conf} {team?.div}
            </div>
            {mine && mine.form.length > 0 && (
              <div className="mt-1">
                <Form form={mine.form} />
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-1">
            <Ovr v={o.ovr} size="lg" />
            <span className="text-[11px] font-semibold drop-shadow" style={{ color: readableOn(team?.c ?? "#222222") }}>
              Off {o.off} · Def {o.def}
            </span>
          </div>
        </div>
      </section>

      <JobOffers save={save} update={update} />
      <Ticker save={save} more={() => goTab("league", "news")} />

      {/* Offseason */}
      {save.off && <OffseasonHub save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} goTab={goTab} />}
      {(save.off || save.week >= SEASON_OVER) && <AssistantCard save={save} update={update} work={work} busy={busy} />}
      {save.off && <OwnerCard save={save} update={update} />}

      {/* Season over */}
      <JumpInCard onOpen={openJump} />
      {over && !save.off && <ChampionCard save={save} />}
      {over && !save.off && <StartOffseason save={save} work={work} busy={busy} />}

      {!save.off && (
        <>
      {/* Next game + sim controls */}
      {!over && (
        <Panel title={eliminated ? "Your season is over" : next ? `${weekLabel(next.week)}${next.po ? ` · ${ROUND_NAME[next.po]}` : ""}` : weekLabel(save.week)}>
          {next && <NextGame save={save} g={next} />}
          {eliminated && <p className="text-sm text-muted-foreground">Out of the playoffs. Sim the rest of the postseason to see who wins it all.</p>}
          {!next && !eliminated && <p className="text-sm text-muted-foreground">Bye week. The rest of the league plays.</p>}
          <PlayChoices save={save} busy={!!busy} onCall={openCall} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <SimButton icon={Play} label={busy === "week" ? "Simming…" : "Sim this week"} primary disabled={!!busy} onClick={() =>
                work("week", (s) => {
                  // Your game this week, so its result can be shown once the week is simmed.
                  const mineNow = s.schedule.find((x) => x.week === s.week && (x.h === s.team || x.a === s.team) && !isPlayed(x));
                  simWeek(s);
                  const done = mineNow ? s.schedule.find((x) => x.id === mineNow.id) : undefined;
                  if (done && isPlayed(done)) {
                    const line = resultLine(s, done);
                    const won = line.startsWith("W");
                    setTimeout(() => (won ? toast.success : toast.message)(line, { action: { label: "Box score", onClick: () => openGame(done.id) } }), 0);
                  }
                })
              } />
            {save.week < 18 ? (
              <SimButton icon={SkipForward} label={busy === "deadline" ? "Simming…" : "Sim to Week 18"} disabled={!!busy} onClick={() => simTo(18, "deadline")} />
            ) : (
              <SimButton icon={SkipForward} label={busy === "playoffs" ? "Simming…" : "Sim a round"} disabled={!!busy} onClick={() => work("playoffs", (s) => void simWeek(s))} />
            )}
            <SimButton icon={FastForward} label={busy === "season" ? "Simming…" : "Sim to the Super Bowl"} disabled={!!busy} onClick={() => simTo(SEASON_OVER, "season")} className="col-span-2" />
          </div>
          {last && (
            <button type="button" onClick={() => openGame(last.id)} className="mt-3 flex w-full items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm active:opacity-80">
              <span className="text-muted-foreground">Last game</span>
              <span className="flex-1 truncate font-semibold">{resultLine(save, last)}</span>
              <span className="text-xs text-primary">Box score</span>
              <ChevronRight className="h-4 w-4 text-primary" />
            </button>
          )}
        </Panel>
      )}

      <PeopleCard save={save} update={update} openPlayer={openPlayer} goTrade={goTrade} />
      {!over && <AssistantCard save={save} update={update} work={work} busy={busy} />}

      {/* Needs attention */}
      {warnings.length > 0 && (
        <Panel title="Needs your attention">
          <div className="space-y-1.5">
            {warnings.slice(0, 4).map((w) => (
              <button key={`${w.pos}-${w.starter.id}`} type="button" onClick={() => goTab("team", "depth")} className="flex w-full items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm">
                <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
                <span className="flex-1">
                  {w.better.n} ({w.better.ovr}) is behind {w.starter.n} ({w.starter.ovr}) at {POS_LABEL[w.pos].toLowerCase()}
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        </Panel>
      )}

      {/* Front office */}
      <FrontOfficeCard save={save} openPlayer={openPlayer} goTab={goTab} />
      <OwnerCard save={save} update={update} />

      {/* Playoff picture */}
      {(save.week >= 13 || inPlayoffs) && <PlayoffPicture save={save} />}

      {/* Division */}
      {myDiv && (
        <Panel title={`${myDiv.conf} ${myDiv.div}`} action={<button type="button" onClick={() => goTab("league", "standings")} className="text-xs font-semibold text-primary">All standings</button>}>
          <div className="space-y-1">
            {myDiv.teams.map((r) => {
              const t = save.teams[r.t];
              return (
                <div key={r.t} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${r.t === me ? "bg-surface-2 font-semibold" : ""}`}>
                  <TeamMark team={t} size={24} />
                  <span className="flex-1 truncate">{t?.n}</span>
                  <span className="tabular-nums">{recordText(r.w, r.l, r.ties)}</span>
                  <span className="w-14 text-right text-xs tabular-nums text-muted-foreground">
                    {r.pf}-{r.pa}
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      <LeadersMini save={save} openPlayer={openPlayer} more={() => goTab("league", "leaders")} />
        </>
      )}
    </div>
  );
}

function SimButton({ icon: Icon, label, onClick, disabled, primary, className = "" }: { icon: typeof Play; label: string; onClick: () => void; disabled?: boolean; primary?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60 ${primary ? "bg-primary text-primary-foreground" : "border border-border bg-surface-2"} ${className}`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

/** The matchup: both teams side by side, their records, ratings and how each has played lately. */
function NextGame({ save, g }: { save: RebuildSave; g: ScheduledGame }) {
  const home = g.h === save.team;
  const rows = standings(save);
  const side = (t: number, tag: string) => {
    const team = save.teams[t];
    const r = rows[t];
    const o = teamOverall(save, t);
    return (
      <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
        <TeamMark team={team} size={50} />
        <div className="w-full truncate font-display text-lg leading-none">{team?.nick ?? team?.n}</div>
        <div className="text-[11px] tabular-nums text-muted-foreground">
          {r ? recordText(r.w, r.l, r.ties) : "0-0"} · {o.ovr} ovr
        </div>
        <Form form={r?.form ?? []} />
        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{tag}</div>
      </div>
    );
  };
  const away = side(g.a, g.a === save.team ? "You · away" : "Away");
  const host = side(g.h, g.h === save.team ? (g.po === 4 ? "You" : "You · home") : g.po === 4 ? "Neutral" : "Home");
  const mine = teamOverall(save, save.team).ovr;
  const theirs = teamOverall(save, home ? g.a : g.h).ovr;
  const edge = mine - theirs;
  return (
    <div>
      <div className="flex items-start gap-2">
        {away}
        <div className="pt-3 font-display text-2xl leading-none text-muted-foreground">{g.po === 4 ? "vs" : "at"}</div>
        {host}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {Math.abs(edge) <= 1 ? "Even on paper." : edge > 0 ? `You're the better roster by ${edge}.` : `They're the better roster by ${-edge}.`}
      </p>
    </div>
  );
}

/** The last five results, oldest first. */
function Form({ form }: { form: string[] }) {
  const last = form.slice(-5);
  if (!last.length) return null;
  return (
    <div className="flex gap-0.5" aria-label={`Last ${last.length}: ${last.join(" ")}`}>
      {last.map((x, i) => (
        <span key={i} className={`flex h-4 w-4 items-center justify-center rounded-[4px] text-[9px] font-bold ${x === "W" ? "bg-success text-success-foreground" : x === "L" ? "bg-destructive/80 text-destructive-foreground" : "bg-muted text-muted-foreground"}`}>
          {x}
        </span>
      ))}
    </div>
  );
}

function resultLine(save: RebuildSave, g: ScheduledGame): string {
  const home = g.h === save.team;
  const us = home ? (g.hs ?? 0) : (g.as ?? 0);
  const them = home ? (g.as ?? 0) : (g.hs ?? 0);
  const opp = save.teams[home ? g.a : g.h];
  const res = us > them ? "W" : us < them ? "L" : "T";
  return `${res} ${us}-${them} ${home ? "vs" : "at"} ${opp?.ab ?? ""}${g.ot ? " (OT)" : ""}`;
}

function ordinal(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

function PlayoffPicture({ save }: { save: RebuildSave }) {
  const seeds = playoffSeeds(save);
  const rows = standings(save);
  const final = save.week >= WILD_CARD;
  return (
    <Panel title={final ? "Playoff field" : "If the season ended today"}>
      <div className="grid grid-cols-2 gap-3">
        {(["AFC", "NFC"] as const).map((conf) => (
          <div key={conf}>
            <div className="mb-1 text-xs font-semibold text-muted-foreground">{conf}</div>
            <div className="space-y-1">
              {seeds[conf].map((t, i) => {
                const r = rows[t];
                return (
                  <div key={t} className={`flex items-center gap-1.5 text-xs ${t === save.team ? "font-bold text-primary" : ""}`}>
                    <span className="w-3 tabular-nums text-muted-foreground">{i + 1}</span>
                    <TeamMark team={save.teams[t]} size={20} />
                    <span className="flex-1 truncate">{save.teams[t]?.ab}</span>
                    <span className="tabular-nums">{r ? recordText(r.w, r.l, r.ties) : ""}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {final && <PlayoffResults save={save} />}
    </Panel>
  );
}

function PlayoffResults({ save }: { save: RebuildSave }) {
  const games = [WILD_CARD, WILD_CARD + 1, WILD_CARD + 2, WILD_CARD + 3].flatMap((w) => gamesInWeek(save, w).filter(isPlayed));
  if (!games.length) return null;
  return (
    <div className="mt-3 space-y-1 border-t border-border pt-2">
      {games.map((g) => (
        <div key={g.id} className="flex items-center gap-2 text-xs">
          <span className="w-24 shrink-0 text-muted-foreground">{ROUND_NAME[g.po ?? 1]}</span>
          <span className={(g.as ?? 0) > (g.hs ?? 0) ? "font-bold" : ""}>{save.teams[g.a]?.ab} {g.as}</span>
          <span className="text-muted-foreground">at</span>
          <span className={(g.hs ?? 0) > (g.as ?? 0) ? "font-bold" : ""}>{save.teams[g.h]?.ab} {g.hs}</span>
          {g.ot && <span className="text-muted-foreground">OT</span>}
        </div>
      ))}
    </div>
  );
}

function ChampionCard({ save }: { save: RebuildSave }) {
  const champ = save.champion != null ? save.teams[save.champion] : undefined;
  const won = save.champion === save.team;
  return (
    <section className="rounded-2xl border border-primary/50 bg-surface p-4 text-center">
      <Trophy className="mx-auto h-8 w-8 text-primary" />
      <div className="mt-2 font-display text-2xl">{won ? "You won the Super Bowl" : `${champ?.n ?? "—"} won the Super Bowl`}</div>

    </section>
  );
}

function LeadersMini({ save, openPlayer, more }: { save: RebuildSave; openPlayer: (id: string) => void; more: () => void }) {
  const cats = [
    { k: "py" as const, label: "Passing yards" },
    { k: "ry" as const, label: "Rushing yards" },
    { k: "wy" as const, label: "Receiving yards" },
    { k: "sks" as const, label: "Sacks" },
  ];
  return (
    <Panel title="League leaders" action={<button type="button" onClick={more} className="text-xs font-semibold text-primary">More</button>}>
      <div className="grid grid-cols-2 gap-2">
        {cats.map((c) => {
          const top = leaders(save, c.k, 1)[0];
          if (!top) return null;
          return (
            <button key={c.k} type="button" onClick={() => openPlayer(top.p.id)} className="flex items-center gap-2 rounded-xl bg-surface-2 p-2 text-left">
              <Face p={top.p} team={save.teams[top.p.t]} size={34} />
              <div className="min-w-0">
                <div className="truncate text-xs text-muted-foreground">{c.label}</div>
                <div className="truncate text-sm font-semibold">{lastName(top.p.n)}</div>
                <div className="font-display text-base leading-none tabular-nums">{c.k === "sks" ? top.v : top.v.toLocaleString()}</div>
              </div>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

function FrontOfficeCard({ save, openPlayer, goTab }: { save: RebuildSave; openPlayer: (id: string) => void; goTab: (tab: "team" | "office" | "league" | "draft", view?: string) => void }) {
  const me = save.team;
  const sheet = capSheet(save, me);
  const hurt = rosterOf(save, me)
    .filter((p) => p.st === "act" && p.inj && p.inj.w > 0)
    .sort((a, b) => b.ovr - a.ovr);
  const open = tradeWindowOpen(save);
  const weeksLeft = save.deadline - save.week + 1;
  return (
    <Panel title="Front office" action={<button type="button" onClick={() => goTab("office", "cap")} className="text-xs font-semibold text-primary">Open</button>}>
      <div className="grid grid-cols-3 gap-2 text-center">
        <button type="button" onClick={() => goTab("office", "cap")} className="rounded-xl bg-surface-2 p-2">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">Cap space</div>
          <div className={`font-display text-lg tabular-nums ${sheet.space < 0 ? "text-destructive" : ""}`}>{fmtMoney(sheet.space)}</div>
        </button>
        <button type="button" onClick={() => goTab("team", "roster")} className="rounded-xl bg-surface-2 p-2">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">Roster</div>
          <div className="font-display text-lg tabular-nums">{sheet.active}/53</div>
        </button>
        <button type="button" onClick={() => goTab("office", "trade")} className="rounded-xl bg-surface-2 p-2">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">Trades</div>
          <div className="font-display text-lg">{open ? (weeksLeft <= 1 ? "Last week" : `${weeksLeft} wks`) : "Closed"}</div>
        </button>
      </div>
      {hurt.length > 0 && (
        <div className="mt-2 space-y-1">
          {hurt.slice(0, 3).map((p) => (
            <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{p.n}</span> · {injuryLabel(p)}
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          ))}
          {hurt.length > 3 && <div className="px-1 text-xs text-muted-foreground">+{hurt.length - 3} more injured on the 53</div>}
        </div>
      )}
      {save.waivers.length > 0 && (
        <button type="button" onClick={() => goTab("office", "agents")} className="mt-2 w-full rounded-xl bg-surface-2 px-3 py-2 text-left text-sm">
          {save.waivers.length} {save.waivers.length === 1 ? "player is" : "players are"} on waivers this week
        </button>
      )}
    </Panel>
  );
}
