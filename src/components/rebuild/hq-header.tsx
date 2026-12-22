/**
 * Rebuild — the headquarters header on Home: the team's stripe, the record at scoreboard size,
 * where the team stands, and where each unit ranks among the 32. In the offseason the record
 * is last season's (with how it ended) and a nine-step track shows where the offseason is.
 * All numbers come from lib/rebuild/hq.ts.
 */
import { finishLine, hqView, priorSeason, record } from "@/lib/rebuild/hq";
import { STAGE_LABEL, STAGES, type RebuildSave } from "@/lib/rebuild/season";
import { Form, RankScale } from "./ui";

export function HqHeader({ save }: { save: RebuildSave }) {
  const { phase: ph, stand, ranks } = hqView(save);
  const team = save.teams[save.team];
  const prior = priorSeason(save);

  // The big number and the two lines under it.
  let big = record(stand.row);
  let line1 = stand.place;
  let line2 = stand.race;
  let showForm = true;
  if (ph.kind === "preseason") {
    line1 = `${ph.played} season · ${stand.division}`;
    line2 = prior ? `${prior.season}: ${prior.record}, ${lower(prior.text)}` : "";
    showForm = false;
  } else if (ph.kind === "wrapup") {
    line1 = `${ph.played} season`;
    line2 = finishLine(save) ?? stand.race;
  } else if (ph.kind === "offseason") {
    big = prior?.record ?? "0-0";
    line1 = prior ? `${prior.season} season` : `${ph.leagueYear} offseason`;
    line2 = prior?.text ?? "";
    showForm = false;
  } else if (ph.kind === "playoffs" && !ph.alive) {
    line2 = finishLine(save) ?? stand.race;
  }

  return (
    <header className="rb-hq">
      <div className="relative isolate overflow-hidden">
        <i className="rb-hq-lines" aria-hidden />
        <i className="rb-hq-pin" aria-hidden />
        <i className="rb-hq-band" aria-hidden />
        <div className="flex items-stretch gap-2 px-3 pb-3 pt-3">
          <div className="flex w-[40%] shrink-0 flex-col justify-end">
            <div className="rb-hq-word text-[4.4rem]">{team?.ab}</div>
            <div className="mt-1.5 max-w-[80%] truncate text-xs font-semibold" style={{ color: "var(--tm-on)", opacity: 0.9 }}>
              {team?.n.replace(` ${team.nick}`, "")}
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-end text-right">
            <div className="rb-num text-[4.1rem]">{big}</div>
            <div className="mt-1 text-sm font-semibold leading-snug">{line1}</div>
            {line2 && <div className="text-xs leading-snug text-muted-foreground">{line2}</div>}
            {showForm && stand.form.length > 0 && (
              <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span>{stand.streak >= 2 ? `Won ${stand.streak} straight` : stand.streak <= -2 ? `Lost ${-stand.streak} straight` : `Last ${stand.form.length}`}</span>
                <Form results={stand.form} />
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 border-t border-border/70 bg-background px-3 py-2.5">
        <RankScale label="Offense" value={ranks.off} rank={ranks.offRank} of={save.teams.length} />
        <RankScale label="Defense" value={ranks.def} rank={ranks.defRank} of={save.teams.length} />
        <RankScale label="Overall" value={ranks.ovr} rank={ranks.ovrRank} of={save.teams.length} />
      </div>
      {ph.stage && <StepTrack save={save} />}
    </header>
  );
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** The nine offseason steps as one track: done, now, to come. */
function StepTrack({ save }: { save: RebuildSave }) {
  const stage = save.off?.stage;
  if (!stage) return null;
  const i = STAGES.indexOf(stage);
  const next = STAGES[i + 1];
  return (
    <div className="border-t border-border/70 bg-background px-3 pb-2.5 pt-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display text-lg leading-none">{STAGE_LABEL[stage]}</span>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          Step {i + 1} of {STAGES.length}
          {next ? ` · next: ${STAGE_LABEL[next].toLowerCase()}` : " · then Week 1"}
        </span>
      </div>
      <div className="mt-1.5 flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={STAGES.length} aria-valuenow={i + 1} aria-label={`Offseason step ${i + 1} of ${STAGES.length}`}>
        {STAGES.map((s, k) => (
          <i key={s} className="h-1.5 flex-1" style={{ transform: "skewX(-18deg)", background: k < i ? "var(--tm-ink)" : k === i ? "var(--primary)" : "var(--surface-2)", opacity: k < i ? 0.55 : 1 }} />
        ))}
      </div>
    </div>
  );
}
