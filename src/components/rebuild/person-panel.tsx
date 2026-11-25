/**
 * Rebuild — the person behind the ratings: traits, Trust, promises, scheme
 * fit, awards and career totals (real seasons before the save included).
 */
import { AWARD_LABEL, awardsOf, statLineText } from "@/lib/rebuild/awards";
import { PROMISE_LABEL, TRAIT_LABEL, TRAIT_NOTE, traitsOf, trustLabel, trustOf } from "@/lib/rebuild/people";
import { careerTotals } from "@/lib/rebuild/records";
import { DEF_LABEL, DEFENSE_POS, fitLabel, fitOf, OFF_LABEL, OFFENSE_POS } from "@/lib/rebuild/schemes";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import { Panel } from "./kit";

export function PersonPanel({ save, p }: { save: RebuildSave; p: Player }) {
  const traits = traitsOf(p);
  const mine = p.t === save.team;
  const promises = (save.promises ?? []).filter((x) => x.id === p.id);
  const staff = p.t >= 0 ? save.staff?.[p.t] : undefined;
  const side = OFFENSE_POS.includes(p.p) ? "off" : DEFENSE_POS.includes(p.p) ? "def" : null;
  const scheme = staff && side ? (side === "off" ? staff.off : staff.def) : null;
  const fit = scheme && side ? fitOf(p, scheme, side) : null;
  // Fit in your schemes when he's on another team (for trades and signings).
  const myStaff = save.staff?.[save.team];
  const myScheme = !mine && myStaff && side ? (side === "off" ? myStaff.off : myStaff.def) : null;
  const myFit = myScheme && side ? fitOf(p, myScheme, side) : null;
  const awards = awardsOf(save, p.id).filter((a) => a.k !== "opow" && a.k !== "dpow" && a.k !== "rpow");
  const weekly = awardsOf(save, p.id).filter((a) => a.k === "opow" || a.k === "dpow" || a.k === "rpow").length;
  const career = careerTotals(save, p.id);
  const careerText = statLineText(p, career);
  return (
    <Panel title="The person">
      <div className="flex flex-wrap gap-1.5">
        {traits.map((t) => (
          <span key={t} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold">
            {TRAIT_LABEL[t]}
          </span>
        ))}
      </div>
      <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
        {traits.map((t) => (
          <li key={t}>
            <span className="font-semibold text-foreground">{TRAIT_LABEL[t]}:</span> {TRAIT_NOTE[t]}
          </li>
        ))}
      </ul>
      {mine && (
        <div className="mt-3 rounded-xl bg-surface-2 px-3 py-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">Trust in you</span>
            <span>
              <span className="font-display text-lg tabular-nums">{trustOf(p)}</span> <span className="text-xs text-muted-foreground">{trustLabel(trustOf(p))}</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
            <div className={`h-full rounded-full ${trustOf(p) >= 60 ? "bg-success" : trustOf(p) >= 40 ? "bg-warning" : "bg-destructive"}`} style={{ width: `${trustOf(p)}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Keeping promises, winning and paying him fairly build it. Low Trust makes him harder to re-sign and more likely to hold out or ask for a trade.</p>
          {promises.map((pr) => (
            <div key={pr.kind} className="mt-1 text-xs font-semibold">
              You promised: {PROMISE_LABEL[pr.kind].toLowerCase()}
            </div>
          ))}
        </div>
      )}
      {p.ho && <div className="mt-2 rounded-xl bg-warning/10 px-3 py-2 text-sm font-semibold text-warning">Holding out for a new contract{p.hw ? ` (${p.hw} wk)` : ""}</div>}
      {p.td && <div className="mt-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">Has asked to be traded</div>}
      {(fit != null || myFit != null) && (
        <div className="mt-3 space-y-1 text-sm">
          {fit != null && scheme && side && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Fit in {mine ? "your" : `the ${save.teams[p.t]?.nick}'`} {side === "off" ? OFF_LABEL[scheme as keyof typeof OFF_LABEL] : DEF_LABEL[scheme as keyof typeof DEF_LABEL]}
              </span>
              <FitTag f={fit} />
            </div>
          )}
          {myFit != null && myScheme && side && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Fit in your {side === "off" ? OFF_LABEL[myScheme as keyof typeof OFF_LABEL] : DEF_LABEL[myScheme as keyof typeof DEF_LABEL]}</span>
              <FitTag f={myFit} />
            </div>
          )}
        </div>
      )}
      {(awards.length > 0 || weekly > 0) && (
        <div className="mt-3">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Honors in this league</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {awards.map((a, i) => (
              <span key={i} className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                {a.s} {AWARD_LABEL[a.k]}
              </span>
            ))}
            {weekly > 0 && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold">{weekly}× Player of the Week</span>}
          </div>
        </div>
      )}
      {careerText && (
        <div className="mt-3 text-sm">
          <span className="text-[11px] font-semibold uppercase text-muted-foreground">Career (regular season) </span>
          <div>
            {career.gp ?? 0} games · {careerText}
          </div>
        </div>
      )}
    </Panel>
  );
}

function FitTag({ f }: { f: number }) {
  const tone = f >= 3 ? "bg-primary/20 text-primary" : f >= 1 ? "bg-success/15 text-success" : f <= -2 ? "bg-destructive/15 text-destructive" : "bg-surface-2 text-muted-foreground";
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${tone}`}>
      {fitLabel(f)} {f > 0 ? `+${f}` : f < 0 ? f : ""}
    </span>
  );
}
