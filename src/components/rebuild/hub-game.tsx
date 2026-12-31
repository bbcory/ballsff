/**
 * Rebuild — Home's game desk: the next game as a matchup board (both teams, unit against unit,
 * what the numbers say, their best player), then the ways to play it and the sim buttons.
 * The controls are the same ones as before the Dec 2026 redesign; only the layout changed.
 * Matchup facts come from lib/rebuild/hq.ts matchup().
 */
import { FastForward, Play, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { SidesPicker, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { finishLine, lastResult, matchup, ordinal, playedThisWeek, record, type Matchup } from "@/lib/rebuild/hq";
import { userGameNow } from "@/lib/rebuild/live";
import { phaseOf } from "@/lib/rebuild/phase";
import { portionsOf, type Portions } from "@/lib/rebuild/portions";
import { isPlayed, nextGame, SEASON_OVER, standings, weekLabel, weekSteps, WILD_CARD, type RebuildSave } from "@/lib/rebuild/season";
import type { Team } from "@/lib/rebuild/types";
import { TeamMark } from "./kit";
import { Cta, Form, Ghost, Plate, PlayerRow, SecLink, Section, Versus } from "./ui";

type Work = (label: string, fn: (s: RebuildSave) => void, portions?: (s: RebuildSave) => Portions) => void;

export function GameDesk({
  save,
  work,
  busy,
  openGame,
  openPlayer,
  openCall,
  goTab,
}: {
  save: RebuildSave;
  work: Work;
  busy: string | null;
  openGame: (id: string) => void;
  openPlayer: (id: string) => void;
  openCall: (mode: "moments" | "full" | "jump") => void;
  goTab: (tab: "team" | "office" | "league" | "draft", view?: string) => void;
}) {
  const ph = phaseOf(save);
  const next = nextGame(save);
  const now = userGameNow(save);
  const inPlayoffs = save.week >= WILD_CARD;
  const done = playedThisWeek(save);
  const eliminated = inPlayoffs && !next && !done;
  const last = lastResult(save);
  const [prefs, setPrefs] = useJumpPrefs();

  // In arcade a sim goes in portions with the screen alive between them; otherwise all in one go. Same steps either way.
  const sim = (label: string, run: (s: RebuildSave) => Generator<void, unknown>, part: (s: RebuildSave) => () => number) =>
    work(
      label,
      (s) => {
        const all = run(s);
        while (!all.next().done);
      },
      (s) => portionsOf(run(s), part(s)),
    );
  const simTo = (stopAt: number, label: string) =>
    sim(
      label,
      function* (s) {
        let guard = 0;
        while (s.week < stopAt && s.week < SEASON_OVER && guard++ < 40) yield* weekSteps(s);
      },
      (s) => {
        const from = s.week;
        return () => (s.week - from) / Math.max(1, Math.min(stopAt, SEASON_OVER) - from);
      },
    );
  const simThis = () =>
    sim(
      "week",
      function* (s) {
        // Your game this week, so its result can be shown once the week is simmed.
        const mineNow = s.schedule.find((x) => x.week === s.week && (x.h === s.team || x.a === s.team) && !isPlayed(x));
        yield* weekSteps(s);
        const done = mineNow ? s.schedule.find((x) => x.id === mineNow.id) : undefined;
        if (done && isPlayed(done)) {
          const r = lastResult(s);
          if (r) setTimeout(() => (r.won ? toast.success : toast.message)(r.text, { action: { label: "Box score", onClick: () => openGame(done.id) } }), 0);
        }
      },
      (s) => {
        // (A week has no count of its own: the games it has left.)
        const games = s.schedule.filter((x) => x.week === s.week && !isPlayed(x));
        return () => games.filter(isPlayed).length / Math.max(1, games.length);
      },
    );

  // With this week's game final, the next one waits until the week is over.
  const m = next && !done ? matchup(save, next) : null;
  const bye = !!next && !now && !done && !inPlayoffs;
  const title = done ? `${weekLabel(save.week)} · final` : eliminated ? "Your season is over" : bye || !m ? `${weekLabel(save.week)} · bye week` : m.when;
  const simLabel = busy === "week" ? "Simming…" : done ? (inPlayoffs ? "Finish the round" : "Finish the week") : inPlayoffs ? "Sim this round" : "Sim this week";

  return (
    <Section title={title} action={<SecLink onClick={() => goTab("league", "schedule")}>Schedule</SecLink>}>
      {bye && m && (
        <p className="mb-2.5 text-sm text-muted-foreground">
          No game for you this week. The rest of the league plays, and your injured players get a week closer. Next up: {m.when}.
        </p>
      )}
      {m && <MatchupBoard save={save} m={m} openPlayer={openPlayer} />}

      {eliminated && (
        <p className="text-sm text-muted-foreground">
          {finishLine(save) ?? "Out of the playoffs"}. Sim the rest of the postseason to see who wins it all, then the {ph.played + 1} offseason opens.
        </p>
      )}
      {done && last && (
        <button type="button" onClick={() => openGame(done.id)} className="flex min-h-11 w-full items-center gap-3 text-left active:opacity-70">
          <i className={`h-10 w-1.5 shrink-0 ${last.won ? "bg-success" : last.tied ? "bg-muted-foreground" : "bg-destructive"}`} style={{ transform: "skewX(-18deg)" }} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="rb-num block text-2xl">{last.text}</span>
            <span className="block text-xs text-muted-foreground">The rest of the league still has to play.</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-primary">Box score</span>
        </button>
      )}
      {!m && !eliminated && !done && <p className="text-sm text-muted-foreground">No game for you this week. The rest of the league plays.</p>}

      {now ? (
        <div className="mt-3.5">
          <SidesPicker value={prefs.sides} onChange={(v) => setPrefs({ sides: v })} />
          <Cta className="mt-2.5" icon={Play} disabled={!!busy} onClick={() => openCall("jump")} sub={prefs.sides === "offense" ? "Play your offense" : prefs.sides === "defense" ? "Play your defense" : "Play your offense and the key defensive downs"}>
            Play it yourself
          </Cta>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Choice label="Key moments" note="Call 12–18 big snaps" disabled={!!busy} onClick={() => openCall("moments")} />
            <Choice label="Full game" note="Call every snap" disabled={!!busy} onClick={() => openCall("full")} />
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
            <span>Or sim it</span>
            <i className="h-px flex-1 bg-border" aria-hidden />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Ghost icon={Play} disabled={!!busy} onClick={simThis} className="!px-1 !text-[13px]">
              {busy === "week" ? "Simming…" : inPlayoffs ? "This round" : "This week"}
            </Ghost>
            {save.week < 18 && (
              <Ghost icon={SkipForward} disabled={!!busy} onClick={() => simTo(18, "deadline")} className="!px-1 !text-[13px]">
                {busy === "deadline" ? "Simming…" : "To Week 18"}
              </Ghost>
            )}
            {/* From week 18 on, "this week" already is one step: a second button would only repeat it. */}
            <Ghost icon={FastForward} disabled={!!busy} onClick={() => simTo(SEASON_OVER, "season")} className={`!px-1 !text-[13px] ${save.week < 18 ? "" : "col-span-2"}`}>
              {busy === "season" ? "Simming…" : "To Super Bowl"}
            </Ghost>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <Cta icon={Play} disabled={!!busy} onClick={simThis}>
            {simLabel}
          </Cta>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {save.week < 18 && (
              <Ghost icon={SkipForward} disabled={!!busy} onClick={() => simTo(18, "deadline")}>
                {busy === "deadline" ? "Simming…" : "Sim to Week 18"}
              </Ghost>
            )}
            <Ghost icon={FastForward} disabled={!!busy} onClick={() => simTo(SEASON_OVER, "season")} className={save.week < 18 ? "" : "col-span-2"}>
              {busy === "season" ? "Simming…" : "Sim to Super Bowl"}
            </Ghost>
          </div>
        </div>
      )}

      {last && !done && (
        <button type="button" onClick={() => openGame(last.g.id)} className="mt-3 flex min-h-11 w-full items-center gap-2 border-t border-border/70 pt-2 text-left text-sm active:opacity-70">
          <i className={`h-4 w-1 shrink-0 ${last.won ? "bg-success" : last.tied ? "bg-muted-foreground" : "bg-destructive"}`} style={{ transform: "skewX(-18deg)" }} aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <span className="text-muted-foreground">Last game · </span>
            <span className="font-semibold">{last.text}</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-primary">Box score</span>
        </button>
      )}
    </Section>
  );
}

function Choice({ label, note, onClick, disabled }: { label: string; note: string; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="rb-ghost !h-auto flex-col !gap-0 py-2 disabled:opacity-50">
      <span className="font-display text-lg leading-none tracking-wide">{label}</span>
      <span className="mt-1 text-[11px] font-normal text-muted-foreground">{note}</span>
    </button>
  );
}

/** Both teams, unit against unit, what the numbers say and the player to plan for. */
function MatchupBoard({ save, m, openPlayer }: { save: RebuildSave; m: Matchup; openPlayer: (id: string) => void }) {
  const me = save.teams[save.team];
  const opp = save.teams[m.opp];
  const mine = record(standings(save)[save.team]);
  return (
    <div className="rb-board rb-board-cut overflow-hidden">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 pb-2 pt-3">
        <Side team={me} rec={mine} sub="You" form={formOf(save, save.team)} />
        <div className="text-center">
          <div className="rb-num text-2xl text-muted-foreground">{m.where}</div>
          <div className="mt-0.5 text-[10px] font-semibold text-muted-foreground">{m.g.po === 4 ? "Neutral field" : m.home ? "Your stadium" : "On the road"}</div>
        </div>
        <Side team={opp} rec={record(m.oppStand.row)} sub={m.oppStand.placeShort} form={m.oppStand.form} right />
      </div>
      <div className="border-t border-border/70 px-3 py-2">
        <Versus label={<Two a="Your offense" b="their defense" />} a={m.mine.off} b={m.theirs.def} />
        <Versus label={<Two a="Your defense" b="their offense" />} a={m.mine.def} b={m.theirs.off} />
        <Versus label="Overall" a={m.mine.ovr} b={m.theirs.ovr} />
      </div>
      <div className="space-y-1 border-t border-border/70 px-3 py-2.5 text-sm leading-snug">
        {m.read.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {m.threat && (
        <div className="border-t border-border/70 px-3 pb-1.5 pt-2">
          <div className="text-[11px] font-semibold text-muted-foreground">Their best player</div>
          <PlayerRow p={m.threat.p} team={opp} sub={m.threat.blurb ?? `${ordinal(m.theirs.ovrRank)}-ranked roster's top player`} right={<Plate v={m.threat.p.ovr} />} onClick={() => openPlayer(m.threat?.p.id ?? "")} />
        </div>
      )}
    </div>
  );
}

function Two({ a, b }: { a: string; b: string }) {
  return (
    <>
      <span className="block text-foreground/80">{a}</span>
      <span className="block font-normal">{b}</span>
    </>
  );
}

function Side({ team, rec, sub, form, right }: { team: Team | undefined; rec: string; sub: string; form: ("W" | "L" | "T")[]; right?: boolean }) {
  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${right ? "flex-row-reverse text-right" : ""}`}>
      <TeamMark team={team} size={42} />
      <div className="min-w-0">
        <div className="rb-num text-[1.9rem]">{team?.ab}</div>
        <div className="mt-0.5 truncate text-xs font-semibold tabular-nums">{rec}</div>
        <div className="truncate text-[10px] text-muted-foreground">{sub}</div>
        {form.length > 0 && <Form results={form} className="mt-1" />}
      </div>
    </div>
  );
}

const formOf = (save: RebuildSave, t: number) => (standings(save)[t]?.form ?? []).slice(-5) as ("W" | "L" | "T")[];
