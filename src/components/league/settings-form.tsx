import {
  SLOT_LABELS,
  SLOT_ORDER,
  presetScoring,
  minDraftRounds,
  rosterSize,
  starterCount,
  type LeagueSettings,
  type ScoringRules,
  EXTRA_SCORING_FIELDS,
} from "@/lib/league-settings";
import { isDynastyFormat } from "@/lib/dynasty";
import { ROOKIE_ORDER_OPTIONS } from "@/lib/rookie-order";
import { taxiSeasonMode, withTaxiSeasonMode } from "@/lib/taxi-moves";
import { IR_RULE_OPTIONS, normalizeIrRule } from "@/lib/ir-rules";
import { ClockPicker, RoundsStepper } from "@/components/league/clock-picker";
import { fromLocalInput, toLocalInput } from "@/lib/draft-schedule";
import { clockPlanLabel, lateClockOf } from "@/lib/draft-rules";
import { chopPlan, type KnockoutRules } from "@/lib/knockout";

function knockoutPlanLine(teams: number, r: KnockoutRules) {
  const plan = [...chopPlan(teams, r)].filter(([, n]) => n > 0);
  if (!plan.length) return "Not enough weeks for cuts with these settings.";
  const doubles = plan.filter(([, n]) => n > 1).length;
  return `Cuts run Week ${plan[0]![0]}–${plan[plan.length - 1]![0]}${doubles ? ` (${doubles} double-cut week${doubles === 1 ? "" : "s"})` : ""}; the final ${r.finalists} play Week ${r.finalWeek}.`;
}
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { FANTASY_SPORTS, isDailySport, sportNoun, startWord, type FantasySport, type ScoringFormat } from "@/lib/fantasy-sports";
import { Switch } from "@/components/ui/switch";
import { OFFER_HOURS } from "@/lib/trade-deadline";
import { collegeSlots, COLLEGE_SLOTS, COLLEGE_TEAM_POINTS, normalizeCollegeRules } from "@/lib/college-fantasy";

/** A settings group: gold icon chip, title, one-line explainer. `id` is the jump-bar target. */
function Section({ title, hint, children, id, icon }: { title: string; hint?: string; children: React.ReactNode; id?: string; icon?: string }) {
  return (
    <section id={id ? `settings-${id}` : undefined} className="min-w-0 scroll-mt-4 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-start gap-3 border-b border-border bg-gradient-to-r from-dynasty/10 to-transparent px-4 py-3">
        {icon && <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-dynasty/40 bg-dynasty/10 text-base">{icon}</span>}
        <div className="min-w-0">
          <h2 className="font-display text-base font-black uppercase tracking-wide">{title}</h2>
          {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
        </div>
      </div>
      <div className="space-y-2 px-4 py-3">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-1.5">
      <span className="min-w-0 flex-1 basis-40">
        <span className="block text-sm text-foreground">{label}</span>
        {hint && <span className="block text-[11px] leading-snug text-muted-foreground">{hint}</span>}
      </span>
      <span className="max-w-full shrink-0">{children}</span>
    </div>
  );
}

/** Two-to-four way toggle that's easy to hit on a phone. */
function Segmented<T extends string>({ value, options, onChange, disabled }: { value: T; options: [T, string][]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <span className="flex max-w-full overflow-hidden rounded-xl border border-border">
      {options.map(([v, label]) => (
        <button key={v} type="button" disabled={disabled} onClick={() => onChange(v)} className={`h-9 min-w-9 px-2.5 text-xs font-bold uppercase tracking-wide ${value === v ? "bg-dynasty/15 text-dynasty" : "bg-surface-2 text-muted-foreground"} disabled:opacity-50`}>
          {label}
        </button>
      ))}
    </span>
  );
}

/** Sticky chips that jump to each group. */
function JumpBar({ items }: { items: [string, string][] }) {
  return (
    <nav aria-label="Settings sections" className="flex flex-wrap gap-1.5 py-1">
      {items.map(([id, label]) => (
        <button key={id} type="button" onClick={() => document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })} className="h-8 rounded-full border border-dynasty/40 bg-surface-2 px-3 text-xs font-semibold text-foreground active:bg-dynasty/15">
          {label}
        </button>
      ))}
    </nav>
  );
}

const selectClass =
  "h-9 rounded-md border border-border bg-surface-2 px-2 text-sm text-foreground";
const numClass = "h-9 w-20 bg-surface-2 text-right text-sm";
/** Reception values leagues can pick from. */
const REC_OPTIONS = [0, 0.5, 1, 1.25, 1.5, 2];

/**
 * Phone-friendly number control: typing is free-form (clearing the box no
 * longer snaps to 0), the value commits when valid, and −/+ buttons step it.
 */
function NumberField({
  value,
  onChange,
  min,
  max,
  step,
}: {
  value: number;
  onChange: (e: { target: { value: string } }) => void;
  min?: number | string;
  max?: number | string;
  step?: number | string;
}) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);
  const lo = min === undefined ? -Infinity : Number(min);
  const hi = max === undefined ? Infinity : Number(max);
  const inc = Number(step ?? 1) || 1;
  const decimals = (String(inc).split(".")[1] ?? "").length;
  const clamp = (n: number) => Math.min(hi, Math.max(lo, Number(n.toFixed(decimals))));
  const commit = (n: number) => onChange({ target: { value: String(clamp(n)) } });
  return (
    <span className="flex items-center overflow-hidden rounded-md border border-border bg-surface-2">
      <button type="button" aria-label="Decrease" className="h-9 w-8 text-base font-bold text-muted-foreground active:bg-muted disabled:opacity-40" disabled={value <= lo} onClick={() => commit(value - inc)}>−</button>
      <input
        inputMode={decimals ? "decimal" : "numeric"}
        className="num h-9 w-14 bg-transparent text-center text-sm text-foreground outline-none"
        value={text}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isFinite(n) && n >= lo && n <= hi) onChange({ target: { value: String(n) } });
        }}
        onBlur={() => {
          setFocused(false);
          const n = Number(text);
          if (text.trim() !== "" && Number.isFinite(n)) commit(n);
          else setText(String(value));
        }}
      />
      <button type="button" aria-label="Increase" className="h-9 w-8 text-base font-bold text-muted-foreground active:bg-muted disabled:opacity-40" disabled={value >= hi} onClick={() => commit(value + inc)}>+</button>
    </span>
  );
}

export function LeagueSettingsForm({
  value,
  onChange,
  disabled,
  sport = "nfl",
  scoringFormat = "points",
}: {
  value: LeagueSettings;
  onChange: (next: LeagueSettings) => void;
  disabled?: boolean;
  sport?: FantasySport;
  scoringFormat?: ScoringFormat;
}) {
  const set = (patch: Partial<LeagueSettings>) => onChange({ ...value, ...patch });
  const setScoring = (patch: Partial<ScoringRules>) =>
    set({ scoring: { ...value.scoring, preset: "custom", ...patch } });
  const num = (n: string) => Number(n) || 0;

  const slotCount = (slot: string) => value.slots.find((s) => s.slot === slot)?.count ?? 0;
  const minRounds = minDraftRounds(value.slots);
  const setSlot = (slot: string, count: number) => {
    const rest = value.slots.filter((s) => s.slot !== slot);
    const next = count > 0 ? [...rest, { slot, count }] : rest;
    next.sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    if (sport === "ncaaf") {
      try { set({ slots: collegeSlots(next), college: { ...normalizeCollegeRules(value.college), draftConfirmed: false } }); } catch { return; }
    } else {
      // The startup draft has to fill the roster: raise the rounds with it.
      const need = minDraftRounds(next);
      set({ slots: next, draft: { ...value.draft, rounds: Math.max(need, value.draft.rounds) } });
    }
  };

  const scoringFields: { key: keyof ScoringRules; label: string; step?: number }[] = [
    { key: "pass_yd", label: "Passing yards (per yard)", step: 0.01 },
    { key: "pass_td", label: "Passing TD" },
    { key: "pass_int", label: "Interception thrown" },
    { key: "rush_yd", label: "Rushing yards (per yard)", step: 0.01 },
    { key: "rush_td", label: "Rushing TD" },
    { key: "rec_yd", label: "Receiving yards (per yard)", step: 0.01 },
    { key: "rec_td", label: "Receiving TD" },
    { key: "fum_lost", label: "Fumble lost" },
    { key: "rush_rec_2pt", label: "2-point conversion" },
  ];

  const kickerFields: { key: keyof ScoringRules; label: string }[] = [
    { key: "fg_0_39", label: "FG 0–39" },
    { key: "fg_40_49", label: "FG 40–49" },
    { key: "fg_50_plus", label: "FG 50+" },
    { key: "fg_miss", label: "Missed FG" },
    { key: "xp", label: "Extra point" },
  ];

  const defFields: { key: keyof ScoringRules; label: string }[] = [
    { key: "def_sack", label: "Sack" },
    { key: "def_int", label: "Interception" },
    { key: "def_fum_rec", label: "Fumble recovery" },
    { key: "def_td", label: "Defensive TD" },
    { key: "def_safety", label: "Safety" },
    { key: "def_block_kick", label: "Blocked kick" },
    { key: "def_pa_0", label: "Shutout" },
    { key: "def_pa_1_6", label: "1–6 allowed" },
    { key: "def_pa_7_13", label: "7–13 allowed" },
    { key: "def_pa_14_17", label: "14–17 allowed" },
    { key: "def_pa_18_27", label: "18–27 allowed" },
    { key: "def_pa_28_34", label: "28–34 allowed" },
    { key: "def_pa_35_45", label: "35–45 allowed" },
    { key: "def_pa_46_plus", label: "46+ allowed" },
    { key: "def_ya_0_99", label: "0–99 yards allowed" },
    { key: "def_ya_100_199", label: "100–199 yards allowed" },
    { key: "def_ya_200_299", label: "200–299 yards allowed" },
    { key: "def_ya_300_349", label: "300–349 yards allowed" },
    { key: "def_ya_350_399", label: "350–399 yards allowed" },
    { key: "def_ya_400_449", label: "400–449 yards allowed" },
    { key: "def_ya_450_499", label: "450–499 yards allowed" },
    { key: "def_ya_500_549", label: "500–549 yards allowed" },
    { key: "def_ya_550_plus", label: "550+ yards allowed" },
  ];

  const basketball = isDailySport(sport);
  const college = sport === "ncaaf";
  const def = FANTASY_SPORTS[basketball || college ? sport : "nba"];
  const slotOrder = college ? COLLEGE_SLOTS : basketball ? Object.keys(def.slotEligibility) : SLOT_ORDER;
  const PITCH = ["ip", "pk", "w", "l", "sv", "hld", "er", "ha", "pbb"];
  const GOALIE = ["w", "ga", "sv", "so"];
  const pointLabel = (key: string) => {
    const label = def.statLabels[key] ?? key.toUpperCase();
    if (sport === "mlb" && PITCH.includes(key)) return `Pitching ${label}`;
    if (sport === "mlb") return `Batting ${label}`;
    if (sport === "nhl" && GOALIE.includes(key)) return `Goalie ${label}`;
    return label;
  };

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <JumpBar items={[
        ["league", "League"],
        ["roster", "Roster"],
        ["scoring", "Scoring"],
        ["draft", "Draft"],
        ...(isDynastyFormat(value.format) ? [["dynasty", "Dynasty & taxi"] as [string, string]] : []),
        ["season", "Season & playoffs"],
        ["waivers", "Waivers"],
        ["trades", "Trades"],
      ]} />

      {college && <Section title="College rules">
        <Row label="Eligible schools">
          <select className={selectClass} value={normalizeCollegeRules(value.college).pool} onChange={(e) => set({ college: { ...normalizeCollegeRules(value.college), pool: e.target.value === "power_four" ? "power_four" : "fbs", draftConfirmed: false } })}>
            <option value="fbs">All FBS</option><option value="power_four">Power Four + Notre Dame</option>
          </select>
        </Row>
        <Row label="Conference championships"><Switch aria-label="Include conference championships" checked={normalizeCollegeRules(value.college).championshipWeek} onCheckedChange={(championshipWeek) => set({ college: { ...normalizeCollegeRules(value.college), championshipWeek, draftConfirmed: false } })} /></Row>
        <Row label="Bowl period"><Switch aria-label="Include bowl period" checked={normalizeCollegeRules(value.college).bowlWeek} onCheckedChange={(bowlWeek) => set({ college: { ...normalizeCollegeRules(value.college), bowlWeek, draftConfirmed: false } })} /></Row>
        <Row label="Pool, roster and scoring confirmed"><Switch aria-label="Confirm college pool, roster and scoring" checked={normalizeCollegeRules(value.college).draftConfirmed} onCheckedChange={(draftConfirmed) => set({ college: { ...normalizeCollegeRules(value.college), draftConfirmed } })} /></Row>
        <p className="text-xs text-muted-foreground">Required before the draft can start. Changing any college rule clears it.</p>
      </Section>}

      <Section id="league" icon="🏟️" title="League" hint="League size adds or removes open teams. Claimed teams are never removed.">
        <Row label="League type" hint={value.format === "dynasty" ? "Rosters carry over every season, with rookie drafts and a taxi squad." : value.format === "keeper" ? "Each team keeps a few players into next season." : value.format === "knockout" ? "The lowest score each week is knocked out." : "Fresh draft every season."}>
          <span className="rounded-full border border-dynasty/50 bg-dynasty/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-dynasty">{value.format === "dynasty" ? "Dynasty" : value.format === "keeper" ? "Keeper" : value.format === "knockout" ? "Knockout" : "Redraft"}</span>
        </Row>
        <Row label="Teams">
          <select
            className={selectClass}
            value={value.teamCount}
            onChange={(e) => {
              const teamCount = Number(e.target.value);
              set({ teamCount, schedule: { ...value.schedule, playoff_teams: Math.min(value.schedule.playoff_teams, teamCount) } });
            }}
          >
            {(value.format === "knockout" ? [8, 10, 12, 13, 14, 15, 16, 17, 18] : [4, 6, 8, 10, 12, 14, 16]).map((n) => <option key={n} value={n}>{n} teams</option>)}
          </select>
        </Row>
      </Section>

      <Section
        id="roster"
        icon="👥"
        title="Roster"
        hint="Starting lineup, bench and IR. Every team's draft fills the starters and bench."
      >
        <div className="flex flex-wrap gap-1.5 pb-1">
          {[
            [`${starterCount(value.slots)}`, "starters"],
            [`${slotCount("BN")}`, "bench"],
            [`${slotCount("IR")}`, "IR"],
            ...(isDynastyFormat(value.format) && value.dynasty.taxiEnabled ? [[`${value.dynasty.taxiSize}`, "taxi"]] : []),
          ].map(([n, label]) => (
            <span key={label} className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-muted-foreground"><b className="num text-foreground">{n}</b> {label}</span>
          ))}
          <span className="rounded-full border border-dynasty/40 bg-dynasty/10 px-2.5 py-1 text-[11px] text-dynasty"><b className="num">{rosterSize(value.slots)}</b> roster spots</span>
        </div>
        {slotOrder.map((slot) => (
          <Row key={slot} label={basketball ? (slot === "BN" ? "Bench" : slot === "IR" ? "Injured reserve" : slot) : (SLOT_LABELS[slot] ?? slot)}>
            <NumberField
              min={0} value={slotCount(slot)}
              onChange={(e) => setSlot(slot, Math.max(0, num(e.target.value)))}
            />
          </Row>
        ))}
        {slotCount("IR") > 0 && (
          <div className="mt-2 space-y-2 border-t border-border pt-3">
            <div>
              <p className="text-sm text-foreground">Who can go on IR</p>
              <p className="text-[11px] text-muted-foreground">Players on IR don't use a bench spot. A player already on IR can stay there if his tag gets better.</p>
            </div>
            <div className="space-y-1.5">
              {IR_RULE_OPTIONS.filter((o) => !basketball || o.value !== "ir_only").map((o) => {
                const on = normalizeIrRule(value.waivers.ir_rule) === o.value || (basketball && o.value === "out" && value.waivers.ir_rule === "ir_only");
                return (
                  <button key={o.value} type="button" disabled={disabled} aria-pressed={on} onClick={() => set({ waivers: { ...value.waivers, ir_rule: o.value } })} className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${on ? "border-primary bg-primary/10" : "border-border bg-surface-2/60"}`}>
                    <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? "border-primary" : "border-border"}`}>{on && <span className="h-2 w-2 rounded-full bg-primary" />}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{o.label}</span>
                      <span className="block text-[11px] leading-snug text-muted-foreground">{basketball && o.value === "out" ? "Players listed Out." : o.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {!basketball && (
              <Row label="Healthy players must leave IR" hint="When a player on IR no longer qualifies, his team can't add players or place claims until he's moved off IR or dropped. Trades and lineup moves still work.">
                <Switch aria-label="Healthy players must leave IR" checked={Boolean(value.waivers.ir_healthy_lock)} onCheckedChange={(on) => set({ waivers: { ...value.waivers, ir_healthy_lock: on } })} />
              </Row>
            )}
          </div>
        )}
      </Section>

      {college ? <Section id="scoring" icon="🎯" title="College scoring">
        {Object.keys(def.defaultPoints).map((key) => <Row key={key} label={def.statLabels[key] ?? key}>
          <NumberField step="0.01" value={Number((value.scoring as unknown as Record<string, number>)[key] ?? def.defaultPoints[key])} onChange={(e) => set({ scoring: { ...value.scoring, [key]: num(e.target.value), preset: "custom" }, college: { ...normalizeCollegeRules(value.college), draftConfirmed: false } })} />
        </Row>)}
        {slotCount("TEAM_OFFENSE") > 0 && <div className="space-y-2 border-t border-border pt-3"><h3 className="text-sm font-semibold">Team Offense</h3>{Object.keys(COLLEGE_TEAM_POINTS).map((key) => <Row key={key} label={({ team_rush_yd: "Team rush yards", team_rec_yd: "Team receiving yards", team_pass_yd: "Team passing yards", offensive_td: "Offensive touchdowns", field_goal: "Field goals", win: "Win", turnover: "Turnovers" } as Record<string, string>)[key] ?? key}><NumberField step="0.01" value={normalizeCollegeRules(value.college).teamScoring?.[key] ?? COLLEGE_TEAM_POINTS[key] ?? 0} onChange={(e) => set({ college: { ...normalizeCollegeRules(value.college), draftConfirmed: false, teamScoring: { ...normalizeCollegeRules(value.college).teamScoring, [key]: num(e.target.value) } } })} /></Row>)}</div>}
      </Section> : basketball ? (
        <Section id="scoring" icon="🎯" title={scoringFormat === "categories" || scoringFormat === "roto" ? "Categories" : "Scoring"} hint={scoringFormat === "roto" ? "Choose the categories teams are ranked in all season (roto)." : scoringFormat === "categories" ? "Choose the categories counted in each weekly matchup." : `Set the points awarded for each ${sportNoun(sport)} stat.`}>
          {scoringFormat === "categories" || scoringFormat === "roto" ? (
            <div className="grid grid-cols-3 gap-2">
              {def.categories.map((category) => {
                const on = value.categories.includes(category.key);
                return (
                  <button key={category.key} type="button" onClick={() => set({ categories: on ? value.categories.filter((key) => key !== category.key) : [...value.categories, category.key] })} className={`h-9 rounded-md border text-xs font-semibold ${on ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}>
                    {category.label}
                  </button>
                );
              })}
            </div>
          ) : (
            Object.keys(def.defaultPoints).map((key) => (
              <Row key={key} label={pointLabel(key)}>
                <NumberField step="0.1" value={Number((value.scoring as unknown as Record<string, number>)[key] ?? 0)} onChange={(e) => setScoring({ [key]: num(e.target.value) } as Partial<ScoringRules>)} />
              </Row>
            ))
          )}
        </Section>
      ) : <>
      <Section id="scoring" icon="🎯" title="Scoring" hint="Pick a preset, or change any value to make it custom.">
        <div className="flex gap-2">
          {(["standard", "half_ppr", "ppr"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => set({ scoring: presetScoring(p) })}
              className={`h-9 flex-1 rounded-md border text-xs font-semibold uppercase ${
                value.scoring.preset === p
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {p === "half_ppr" ? "Half PPR" : p === "ppr" ? "Full PPR" : "Standard"}
            </button>
          ))}
        </div>
        <Row label="Points per reception">
          <select
            className={selectClass}
            value={value.scoring.rec}
            onChange={(e) => setScoring({ rec: num(e.target.value) })}
          >
            {REC_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </Row>
        <Row label="TE points per reception">
          <select
            className={selectClass}
            value={value.scoring.rec + value.scoring.rec_te_bonus}
            onChange={(e) => setScoring({ rec_te_bonus: num(e.target.value) - value.scoring.rec })}
          >
            {REC_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </Row>
        {scoringFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <NumberField
              step={f.step ?? 1}
              value={value.scoring[f.key] as number}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>

      {slotCount("K") > 0 && <Section title="Scoring · Kicking">
        {kickerFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <NumberField value={value.scoring[f.key] as number}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>}

      {slotCount("DEF") > 0 && <Section title="Scoring · Defense / special teams">
        {defFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <NumberField value={Number(value.scoring[f.key] ?? 0)}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>}

      <Section title="Scoring · Bonuses & extras" hint="Optional. Leave at 0 to skip. Yardage bonuses are paid once per game when a player reaches the mark.">
        {EXTRA_SCORING_FIELDS.map((f) => (
          <Row key={f.key} label={`${f.label} (${f.hint})`}>
            <NumberField value={Number(value.scoring[f.key] ?? 0)} {...(f.hint === "per yard" ? { step: 0.01 } : {})}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>
      </>}

      <Section id="draft" icon="📋" title="Draft" hint={isDynastyFormat(value.format) ? "Your startup draft. Rookie drafts are set under Dynasty & taxi." : "How your league drafts."}>
        <Row label="Draft type" hint={value.draft.type === "linear" ? "Same order every round." : "Order flips each round, so the last pick in round 1 picks first in round 2."}>
          <Segmented value={value.draft.type} disabled={college} options={[["snake", "Snake"], ["linear", "Linear"]]} onChange={(v) => set({ draft: { ...value.draft, type: v === "linear" ? "linear" : "snake" } })} />
        </Row>
        {!college && <>
          <Row label="Rounds" hint={`At least ${minRounds}: one for every starter and bench spot. IR and taxi spots don't count.`}>
            <RoundsStepper min={minRounds} value={Math.max(minRounds, value.draft.rounds)} onChange={(rounds) => set({ draft: { ...value.draft, rounds } })} />
          </Row>
          {value.draft.rounds < minRounds && <p className="rounded-lg border border-warning/50 bg-warning/10 px-3 py-2 text-[11px] text-warning">{value.draft.rounds} rounds can't fill a {minRounds}-spot roster. Saving sets it to {minRounds}.</p>}
        </>}
        <div className="space-y-2 pt-1">
          <div>
            <p className="text-sm text-foreground">Pick clock</p>
            <p className="text-[11px] text-muted-foreground">Time each team gets to make a pick before autopick takes over.</p>
          </div>
          <ClockPicker value={value.draft.seconds_per_pick} onChange={(seconds_per_pick) => set({ draft: { ...value.draft, seconds_per_pick } })} disabled={disabled} />
        </div>
        {!college && (() => {
          const rounds = Math.max(minRounds, value.draft.rounds);
          const late = lateClockOf(value.draft.late_clock);
          const base = value.draft.seconds_per_pick;
          return (
            <div className="space-y-2 pt-1">
              <Row label="Different clock for later rounds" hint="Give the early rounds more time and speed up the rest, e.g. 45 seconds for rounds 1–10, then 30 seconds.">
                <Switch
                  aria-label="Different clock for later rounds"
                  disabled={disabled}
                  checked={Boolean(late)}
                  onCheckedChange={(on) => set({ draft: { ...value.draft, late_clock: on ? { from_round: Math.min(rounds, Math.max(2, Math.round(rounds * 0.6) + 1)), seconds: Math.max(10, Math.min(base, Math.round((base * 2) / 3))) } : null } })}
                />
              </Row>
              {late && (
                <>
                  <Row label="Switches at round" hint={`Rounds 1–${late.from_round - 1} use the clock above. Round ${late.from_round} on uses this one.`}>
                    <RoundsStepper min={2} max={Math.max(2, rounds)} value={Math.min(late.from_round, Math.max(2, rounds))} onChange={(from_round) => set({ draft: { ...value.draft, late_clock: { ...late, from_round } } })} disabled={disabled} />
                  </Row>
                  <div className="space-y-2">
                    <p className="text-sm text-foreground">Later-rounds clock</p>
                    <ClockPicker value={late.seconds} onChange={(seconds) => set({ draft: { ...value.draft, late_clock: { ...late, seconds } } })} disabled={disabled} />
                  </div>
                  <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] font-semibold text-foreground">{clockPlanLabel(base, rounds, late)}</p>
                  {late.from_round > rounds && <p className="text-[11px] text-warning">Your draft only has {rounds} rounds, so the later clock never kicks in.</p>}
                  {isDynastyFormat(value.format) && <p className="text-[11px] text-muted-foreground">For the startup draft. Rookie drafts keep their own clock.</p>}
                </>
              )}
            </div>
          );
        })()}
        <div className="space-y-2 py-1">
          <div>
            <p className="text-sm text-foreground">Draft date & time</p>
            <p className="text-[11px] text-muted-foreground">Saving a new time notifies everyone right away, with reminders 24 hours, 1 hour and 10 minutes before. Your time zone.</p>
          </div>
          <div className="flex gap-2">
            <input
              type="datetime-local"
              aria-label="Draft date and time"
              value={toLocalInput(value.draft.scheduled_at ?? null)}
              onChange={(e) => set({ draft: { ...value.draft, scheduled_at: fromLocalInput(e.target.value), auto_start: e.target.value ? value.draft.auto_start : false } })}
              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-3 text-sm"
            />
            {value.draft.scheduled_at && (
              <button type="button" onClick={() => set({ draft: { ...value.draft, scheduled_at: null, auto_start: false } })} className="h-11 rounded-xl border border-border bg-surface-2 px-3 text-xs font-semibold text-muted-foreground">Clear</button>
            )}
          </div>
          {sport === "nfl" && value.draft.scheduled_at && (
            <Row label="Start automatically" hint="At that time, with these draft settings. Empty teams autopick; if it can't start you get a notification.">
              <Switch aria-label="Start the draft automatically" checked={Boolean(value.draft.auto_start)} onCheckedChange={(on) => set({ draft: { ...value.draft, auto_start: on } })} />
            </Row>
          )}
        </div>
      </Section>

      {value.format === "knockout" && (
        <Section title="🪓 Knockout" hint="No head-to-head. The lowest score each week is knocked out and its roster goes to waivers.">
          <Row label="No-cut weeks at the start">
            <select className={selectClass} value={value.knockout.graceWeeks} onChange={(e) => set({ knockout: { ...value.knockout, graceWeeks: Number(e.target.value) } })}>
              {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 0 ? "None" : `${n} week${n === 1 ? "" : "s"}`}</option>)}
            </select>
          </Row>
          <Row label="Championship week">
            <select className={selectClass} value={value.knockout.finalWeek} onChange={(e) => set({ knockout: { ...value.knockout, finalWeek: Number(e.target.value) } })}>
              {[14, 15, 16, 17, 18].map((n) => <option key={n} value={n}>Week {n}</option>)}
            </select>
          </Row>
          <Row label="Teams in the final">
            <select className={selectClass} value={value.knockout.finalists} onChange={(e) => set({ knockout: { ...value.knockout, finalists: Number(e.target.value) } })}>
              {[2, 3, 4].map((n) => <option key={n} value={n}>{n} teams</option>)}
            </select>
          </Row>
          <Row label="Allow $0 bids"><Switch aria-label="Allow zero dollar bids" checked={value.knockout.zeroBids} onCheckedChange={(zeroBids) => set({ knockout: { ...value.knockout, zeroBids } })} /></Row>
          <Row label="Allow trades"><Switch aria-label="Allow trades" checked={value.knockout.tradesAllowed} onCheckedChange={(tradesAllowed) => set({ knockout: { ...value.knockout, tradesAllowed }, trades: { ...value.trades, deadline_week: tradesAllowed ? Math.max(value.trades.deadline_week, 11) : 0 } })} /></Row>
          <p className="text-[11px] text-muted-foreground">{knockoutPlanLine(value.teamCount, value.knockout)}</p>
        </Section>
      )}

      {isDynastyFormat(value.format) && (
        <Section id="dynasty" icon="👑" title="Dynasty & taxi" hint="Rookie drafts, tradable future picks and the taxi squad. Rookie drafts start after your startup draft is done.">
          <p className="pt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-dynasty">Rookie draft</p>
          <Row label="Rounds per year" hint="Every team gets one pick per round, and those picks can be traded.">
            <Segmented value={String(value.dynasty.rookieRounds)} options={[["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, rookieRounds: Number(v) } })} />
          </Row>
          <div className="space-y-2 py-1">
            <div>
              <p className="text-sm text-foreground">Rookie pick clock</p>
              <p className="text-[11px] text-muted-foreground">Time each team gets per rookie pick.</p>
            </div>
            <ClockPicker value={value.dynasty.rookieSecondsPerPick} presets={[60, 120, 300, 3600, 14400, 28800, 86400]} onChange={(rookieSecondsPerPick) => set({ dynasty: { ...value.dynasty, rookieSecondsPerPick } })} disabled={disabled} />
          </div>
          <div className="space-y-2 py-1">
            <div>
              <p className="text-sm text-foreground">Rookie draft order</p>
              <p className="text-[11px] text-muted-foreground">How teams that miss the playoffs are ordered. Playoff teams always pick after them by playoff finish, and the champion picks last. If your startup draft was mid-season, only points after it count.</p>
            </div>
            <div className="space-y-1.5">
              {ROOKIE_ORDER_OPTIONS.map((o) => {
                const on = (value.dynasty.orderRule as string) === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => set({ dynasty: { ...value.dynasty, orderRule: o.value } })}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${on ? "border-dynasty bg-dynasty/10" : "border-border bg-surface-2/60"}`}
                  >
                    <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? "border-dynasty" : "border-border"}`}>{on && <span className="h-2 w-2 rounded-full bg-dynasty" />}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{o.label}</span>
                      <span className="block text-[11px] leading-snug text-muted-foreground">{o.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {value.dynasty.orderRule === "lottery" && (
            <Row label="Lottery odds for worst team" hint="1 = everyone has the same odds.">
              <NumberField min={1} max={10} value={value.dynasty.lotteryWeight} onChange={(e) => set({ dynasty: { ...value.dynasty, lotteryWeight: num(e.target.value) || 1 } })} />
            </Row>
          )}
          <Row label="Tradable future seasons" hint="How many years of rookie picks exist to trade.">
            <Segmented value={String(value.dynasty.pickYears)} options={[["1", "1 yr"], ["2", "2 yrs"], ["3", "3 yrs"], ["4", "4 yrs"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, pickYears: Number(v) } })} />
          </Row>

          <div className="mt-2 border-t border-border pt-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-dynasty">Taxi squad</p>
          </div>
          <Row label="Taxi squad" hint="Stash young players without using a roster spot.">
            <Switch aria-label="Taxi squad" checked={value.dynasty.taxiEnabled} onCheckedChange={(on) => set({ dynasty: { ...value.dynasty, taxiEnabled: on } })} />
          </Row>
          {value.dynasty.taxiEnabled && (
            <>
              <Row label="Taxi spots" hint="On top of your roster: they don't count as starters, bench or IR.">
                <NumberField min={1} max={10} value={value.dynasty.taxiSize} onChange={(e) => set({ dynasty: { ...value.dynasty, taxiSize: num(e.target.value) || 1 } })} />
              </Row>
              <Row label="Who can go on taxi" hint="How long a player can be stashed before he has to come up or be dropped.">
                <Segmented value={String(Math.min(3, value.dynasty.taxiMaxYears))} options={[["1", "Rookies"], ["2", "1st & 2nd yr"], ["3", "First 3 yrs"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, taxiMaxYears: Number(v) } })} />
              </Row>
              <div className="space-y-2 py-1">
                <div>
                  <p className="text-sm text-foreground">Taxi moves during the season</p>
                  <p className="text-[11px] text-muted-foreground">The offseason is always open. This is what teams can do once games start.</p>
                </div>
                <div className="space-y-1.5">
                  {([
                    ["open", "Open", "Stash and promote as often as you want."],
                    ["limited", "Limited", "Each team gets a set number of taxi moves for the season. One player going on or coming off is a move; a swap is one move."],
                    ["locked", "Locked", "No moves on or off taxi until the season ends. Set your squad before Week 1."],
                  ] as const).map(([mode, label, hint]) => {
                    const on = taxiSeasonMode(value.dynasty) === mode;
                    return (
                      <button key={mode} type="button" disabled={disabled} aria-pressed={on} onClick={() => set({ dynasty: withTaxiSeasonMode(value.dynasty, mode) })} className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${on ? "border-dynasty bg-dynasty/10" : "border-border bg-surface-2/60"}`}>
                        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? "border-dynasty" : "border-border"}`}>{on && <span className="h-2 w-2 rounded-full bg-dynasty" />}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{label}</span>
                          <span className="block text-[11px] leading-snug text-muted-foreground">{hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {taxiSeasonMode(value.dynasty) === "limited" && (
                <Row label="Moves per team, per season" hint="Counting starts when you save this, so moves already made this season are not charged.">
                  <NumberField min={1} max={20} value={value.dynasty.taxiMovesPerSeason} onChange={(e) => set({ dynasty: { ...value.dynasty, taxiMovesPerSeason: Math.min(20, Math.max(1, num(e.target.value) || 1)) } })} />
                </Row>
              )}
              {taxiSeasonMode(value.dynasty) !== "locked" && (
                <Row label="Stash deadline" hint="Last week a player can be moved onto taxi. Moving him up is still allowed after it.">
                  <select className={selectClass} value={value.dynasty.taxiDeadlineWeek ?? 0} onChange={(e) => set({ dynasty: { ...value.dynasty, taxiDeadlineWeek: Number(e.target.value) } })}>
                    <option value={0}>None</option>
                    {Array.from({ length: 17 }, (_, i) => i + 1).map((w) => <option key={w} value={w}>After Week {w}</option>)}
                  </select>
                </Row>
              )}
              <Row label="No going back to taxi" hint="Once a team moves a player up from taxi, he can't go back on that team's taxi squad. Applies to players moved up after you turn this on.">
                <Switch aria-label="No going back to taxi" checked={Boolean(value.dynasty.taxiNoReturn)} onCheckedChange={(on) => set({ dynasty: { ...value.dynasty, taxiNoReturn: on } })} />
              </Row>
              <p className="rounded-lg bg-surface-2/70 px-3 py-2 text-[11px] text-muted-foreground">Taxi players can't be started. Move one up to your active roster first.</p>
            </>
          )}

          {!basketball && (
            <>
              <div className="mt-2 border-t border-border pt-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-dynasty">Contracts & salary cap</p>
              </div>
              <Row label="Contracts" hint="Every player has a salary and a number of seasons, under a hard cap. Off by default.">
                <Switch aria-label="Contracts" checked={value.dynasty.contractsEnabled} onCheckedChange={(on) => set({ dynasty: { ...value.dynasty, contractsEnabled: on } })} />
              </Row>
              {value.dynasty.contractsEnabled && (
                <>
                  <p className="rounded-lg border border-dynasty/40 bg-dynasty/10 px-3 py-2 text-[11px] leading-snug text-foreground">
                    When contracts first turn on, every rostered player gets a contract priced from his dynasty value (younger players get longer deals). After that, rookies get a rookie deal by draft slot, a waiver pickup costs his winning bid for 1 season and a free agent costs the minimum. Teams that start over the cap can't add anyone until they're under.
                  </p>
                  <Row label="Salary cap" hint="Hard cap: adds, claims, trades, re-signs and tags that would put a team over are refused.">
                    <NumberField min={50} max={10000} value={value.dynasty.capTotal} onChange={(e) => set({ dynasty: { ...value.dynasty, capTotal: Math.max(50, num(e.target.value) || 200) } })} />
                  </Row>
                  <Row label="Minimum salary" hint="The cheapest contract, and what a free agent costs.">
                    <NumberField min={0} max={Math.round(value.dynasty.capTotal / 20)} value={value.dynasty.minSalary ?? 1} onChange={(e) => set({ dynasty: { ...value.dynasty, minSalary: Math.max(0, num(e.target.value)) } })} />
                  </Row>
                  <Row label="Longest contract" hint="The most seasons a deal or re-sign can run.">
                    <Segmented value={String(Math.min(5, value.dynasty.maxContractYears))} options={[["2", "2 yrs"], ["3", "3 yrs"], ["4", "4 yrs"], ["5", "5 yrs"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, maxContractYears: Number(v) } })} />
                  </Row>
                  <Row label="Rookie deals" hint="Seasons on a rookie contract. Priced by draft slot: the 1.01 costs 5% of the cap, sliding to the minimum after round 2.">
                    <Segmented value={String(value.dynasty.rookieContractYears ?? 3)} options={[["2", "2 yrs"], ["3", "3 yrs"], ["4", "4 yrs"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, rookieContractYears: Number(v) } })} />
                  </Row>
                  <Row label="Dead money when you cut" hint="Share of what's left on a deal that stays on your cap this season when you cut him.">
                    <Segmented value={String(value.dynasty.deadCapPct)} options={[["0", "0%"], ["25", "25%"], ["50", "50%"], ["100", "100%"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, deadCapPct: Number(v) } })} />
                  </Row>
                  <Row label="Re-sign premium" hint="Re-signing costs what he's worth now plus this. A player who slipped or got older re-signs for less.">
                    <Segmented value={String(value.dynasty.resignPremiumPct ?? 10)} options={[["0", "0%"], ["10", "10%"], ["20", "20%"], ["30", "30%"]]} onChange={(v) => set({ dynasty: { ...value.dynasty, resignPremiumPct: Number(v) } })} />
                  </Row>
                  <Row label="Franchise tag" hint="One a year: keep an expiring player for 1 season at the average of the top 5 prices at his position.">
                    <Switch aria-label="Franchise tag" checked={value.dynasty.franchiseTag !== false} onCheckedChange={(on) => set({ dynasty: { ...value.dynasty, franchiseTag: on } })} />
                  </Row>
                </>
              )}
            </>
          )}
        </Section>
      )}

      <Section id="season" icon="🏆" title="Season & playoffs" hint="Regular season length, playoff field and tiebreakers.">
        <Row label={basketball ? "Best ball (best scorers start each day)" : "Best ball (lineups set automatically)"}>
          <Switch aria-label="Best ball" checked={Boolean(value.schedule.best_ball)} onCheckedChange={(on) => set({ schedule: { ...value.schedule, best_ball: on } })} />
        </Row>
        {sport === "nfl" && !value.schedule.best_ball && (
          <Row label="Allow auto-sub" hint="Each manager can turn it on for his own team: when a starter is ruled out before his game, his best healthy bench player who fits takes the spot. Questionable and doubtful players are never moved.">
            <Switch aria-label="Allow auto-sub" checked={Boolean(value.schedule.auto_sub)} onCheckedChange={(on) => set({ schedule: { ...value.schedule, auto_sub: on } })} />
          </Row>
        )}
        <Row label="Regular season weeks">
          <NumberField min={4} value={value.schedule.regular_season_weeks}
            onChange={(e) => set({ schedule: { ...value.schedule, regular_season_weeks: num(e.target.value) } })}
          />
        </Row>
        {sport === "nfl" && (
          <Row label="First week" hint="Week 1 for a normal season. A league that drafts mid-season starts the week its startup draft finishes; earlier weeks never count.">
            <select className={selectClass} value={value.schedule.first_week ?? 1} onChange={(e) => set({ schedule: { ...value.schedule, first_week: Number(e.target.value) } })}>
              {Array.from({ length: value.schedule.regular_season_weeks }, (_, i) => i + 1).map((w) => <option key={w} value={w}>Week {w}</option>)}
            </select>
          </Row>
        )}
        <Row label="Playoff teams" hint="Everyone else plays for draft position.">
          <NumberField min={2} max={value.teamCount} value={value.schedule.playoff_teams}
            onChange={(e) => set({ schedule: { ...value.schedule, playoff_teams: num(e.target.value) } })}
          />
        </Row>
        {scoringFormat !== "categories" && scoringFormat !== "roto" && value.format !== "knockout" && (
          <>
            <Row label="Points wildcard" hint={(value.schedule.points_wildcards ?? 0) > 0 ? `The top ${Math.max(1, value.schedule.playoff_teams - (value.schedule.points_wildcards ?? 0))} on record make it, then the last ${(value.schedule.points_wildcards ?? 0) === 1 ? "spot goes" : `${value.schedule.points_wildcards} spots go`} to the most points among everyone else. Wildcards take the lowest seeds.` : "Every playoff spot is earned on record."}>
              <select className={selectClass} aria-label="Points wildcard" value={Math.min(value.schedule.points_wildcards ?? 0, Math.max(0, value.schedule.playoff_teams - 1))} onChange={(e) => set({ schedule: { ...value.schedule, points_wildcards: Number(e.target.value) } })}>
                <option value={0}>Off</option>
                {[1, 2].filter((n) => n < value.schedule.playoff_teams).map((n) => <option key={n} value={n}>Last {n === 1 ? "spot" : `${n} spots`} by points</option>)}
              </select>
            </Row>
            <Row label="League median game" hint="Every week each team also plays the league median: score in the top half for an extra win, bottom half for an extra loss. Rewards scoring, not just your matchup.">
              <Switch aria-label="League median game" checked={Boolean(value.schedule.median_game)} onCheckedChange={(on) => set({ schedule: { ...value.schedule, median_game: on } })} />
            </Row>
          </>
        )}
        <Row label="Standings tiebreaker">
          <select
            className={selectClass}
            value={value.schedule.tiebreaker}
            onChange={(e) => set({ schedule: { ...value.schedule, tiebreaker: e.target.value as never } })}
          >
            <option value="points_for">Points for</option>
            <option value="head_to_head">Head to head</option>
            <option value="points_against">Points against</option>
          </select>
        </Row>
        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
          <div>
            <p className="text-sm font-medium">Weekly matchups</p>
            <p className="text-[11px] text-muted-foreground">Change who plays whom for this week or any future week.</p>
          </div>
          <Link to="/schedule" search={{ rivalry: undefined }} className="shrink-0 rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-primary">
            Edit matchups
          </Link>
        </div>
        <div className="border-t border-border pt-3">
          <Row label="Rivalry Week">
            <Switch
              checked={value.schedule.rivalry.enabled}
              onCheckedChange={(enabled) => set({ schedule: { ...value.schedule, rivalry: { ...value.schedule.rivalry, enabled } } })}
              aria-label="Enable Rivalry Week"
            />
          </Row>
          {value.schedule.rivalry.enabled && (
            <div className="mt-2 space-y-2 rounded-lg border border-warning/35 bg-warning/10 p-3">
              <Row label="Scoring period">
                <NumberField
                  min={1}
                  max={value.schedule.regular_season_weeks} value={value.schedule.rivalry.week}
                  onChange={(e) => set({ schedule: { ...value.schedule, rivalry: { ...value.schedule.rivalry, week: Math.max(1, num(e.target.value)) } } })}
                />
              </Row>
              <Row label="Event name">
                <Input
                  maxLength={32}
                  className="h-9 w-40 bg-surface-2 text-right text-sm"
                  value={value.schedule.rivalry.name}
                  onChange={(e) => set({ schedule: { ...value.schedule, rivalry: { ...value.schedule.rivalry, name: e.target.value } } })}
                />
              </Row>
            </div>
          )}
        </div>
      </Section>

      <Section id="waivers" icon="🔁" title="Waivers & free agents" hint="How dropped and unowned players are claimed.">
        <Row label="Waiver type">
          <select
            className={selectClass}
            value={value.waivers.type}
            onChange={(e) => set({ waivers: { ...value.waivers, type: e.target.value as never } })}
          >
            <option value="rolling">Rolling priority</option>
            <option value="faab">FAAB bidding</option>
            <option value="none">None (first come)</option>
          </select>
        </Row>
        {value.waivers.type === "faab" && (
          <Row label="FAAB budget">
            <NumberField value={value.waivers.faab_budget}
              onChange={(e) => set({ waivers: { ...value.waivers, faab_budget: num(e.target.value) } })}
            />
          </Row>
        )}
        {value.waivers.type === "faab" && isDynastyFormat(value.format) && (
          <>
            <Row label="Consolation champion bonus" hint="Extra FAAB next season for the team that wins the consolation ladder (the teams that missed the playoffs). 0 = none.">
              <NumberField value={value.waivers.consolation_faab?.winner ?? 0}
                onChange={(e) => set({ waivers: { ...value.waivers, consolation_faab: { winner: num(e.target.value), runner_up: value.waivers.consolation_faab?.runner_up ?? 0 } } })}
              />
            </Row>
            <Row label="Consolation runner-up bonus" hint="Extra FAAB next season for the team that loses the consolation final. 0 = none.">
              <NumberField value={value.waivers.consolation_faab?.runner_up ?? 0}
                onChange={(e) => set({ waivers: { ...value.waivers, consolation_faab: { winner: value.waivers.consolation_faab?.winner ?? 0, runner_up: num(e.target.value) } } })}
              />
            </Row>
          </>
        )}
        {value.waivers.type !== "none" && <Row label="Dropped players wait">
          <select
            className={selectClass}
            value={String(value.waivers.waiver_days ?? 1)}
            onChange={(e) => set({ waivers: { ...value.waivers, waiver_days: Number(e.target.value) } })}
          >
            {[0, 1, 2, 3].map((d) => (
              <option key={d} value={d}>{d === 0 ? "No wait" : `${d} day${d === 1 ? "" : "s"}`}</option>
            ))}
          </select>
        </Row>}
        {!college && value.waivers.type !== "none" && <Row label="Claims process daily (ET)">
          <Input type="time" className={numClass} value={value.waivers.process_time ?? "06:00"} onChange={(e) => set({ waivers: { ...value.waivers, process_time: e.target.value } })} />
        </Row>}
        {!college && value.waivers.type !== "none" && <Row label="Played players clear">
          <select
            className={selectClass}
            value={value.waivers.clear_day ?? "wed"}
            onChange={(e) => set({ waivers: { ...value.waivers, clear_day: e.target.value === "tue" ? "tue" : "wed" } })}
          >
            <option value="wed">Wednesday 6:00 AM ET</option>
            <option value="tue">Tuesday 6:00 AM ET</option>
          </select>
        </Row>}
        {!college && value.waivers.type !== "none" && <p className="-mt-1 px-1 text-[11px] text-muted-foreground">Once a player's game kicks off he can only be claimed until then. Wednesday gives everyone a full day after Monday night to put in claims.</p>}
        {college && <Row label="Waiver clears"><span className="text-xs text-muted-foreground">After the final slate game</span></Row>}
        <Row label="Weekly adds">
          <NumberField min="0" value={value.waivers.max_acquisitions_per_week ?? 0} onChange={(e) => set({ waivers: { ...value.waivers, max_acquisitions_per_week: num(e.target.value) || null } })} />
        </Row>
        <Row label="Lineups lock">
          <select
            className={selectClass}
            value={value.lockLineupsAt}
            onChange={(e) => set({ lockLineupsAt: e.target.value as never })}
          >
            <option value="nfl_game_start">{`Per player ${startWord(sport)}`}</option>
            {!college && <><option value="first_kickoff">{basketball ? "First game of the day" : "First game of the week"}</option>
            {basketball ? <option value="weekly">Weekly — set once, locks at the week's first game</option> : <option value="weekly_time">Set weekly time</option>}</>}
          </select>
        </Row>
      </Section>

      <Section id="trades" icon="🤝" title="Trades" hint="Review, vetoes and the deadline.">
        <Row label="Review">
          <select
            className={selectClass}
            value={value.trades.review}
            onChange={(e) => set({ trades: { ...value.trades, review: e.target.value as never } })}
          >
            <option value="none">Process instantly</option>
            <option value="commissioner">Approved by default (commissioner can veto)</option>
            <option value="league_vote">League vote</option>
          </select>
        </Row>
        {value.trades.review !== "none" && (
          <Row label="Hours before it goes through">
            <NumberField value={value.trades.review_hours}
              onChange={(e) => set({ trades: { ...value.trades, review_hours: num(e.target.value) } })}
            />
          </Row>
        )}
        <p className="-mt-1 px-1 text-[11px] text-muted-foreground">Accepted trades go through on their own after this. The commissioner can push one through sooner or veto it. If a player in it already played that week, it waits until played players clear waivers.</p>
        {value.trades.review === "league_vote" && (
          <Row label="Votes to veto">
            <NumberField value={value.trades.votes_to_veto}
              onChange={(e) => set({ trades: { ...value.trades, votes_to_veto: num(e.target.value) } })}
            />
          </Row>
        )}
        <Row label="Offers expire after" hint="An offer nobody answers closes on its own after this long.">
          <select aria-label="Offers expire after" value={String(value.trades.offer_hours ?? 48)} onChange={(e) => set({ trades: { ...value.trades, offer_hours: Number(e.target.value) } })} className="h-10 rounded-lg border border-border bg-surface px-2 text-sm text-foreground">
            {OFFER_HOURS.map((o) => <option key={o.hours} value={o.hours}>{o.label}</option>)}
            {!OFFER_HOURS.some((o) => o.hours === (value.trades.offer_hours ?? 48)) && <option value={value.trades.offer_hours}>{value.trades.offer_hours} hours</option>}
          </select>
        </Row>
        <Row label="Trade deadline (week)">
          <NumberField value={value.trades.deadline_week}
            onChange={(e) => set({ trades: { ...value.trades, deadline_week: num(e.target.value) } })}
          />
        </Row>
        {isDynastyFormat(value.format) && (
          <Row label="Eliminated teams can trade" hint="After the regular season, teams whose season is over (missed the playoffs, or knocked out) can trade with each other past the deadline. Teams still alive stay locked.">
            <Switch aria-label="Eliminated teams can trade" checked={value.trades.eliminated_trading === true} onCheckedChange={(on) => set({ trades: { ...value.trades, eliminated_trading: on } })} />
          </Row>
        )}
      </Section>

    </fieldset>
  );
}
