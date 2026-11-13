import {
  SLOT_LABELS,
  SLOT_ORDER,
  presetScoring,
  rosterSize,
  starterCount,
  type LeagueSettings,
  type ScoringRules,
  EXTRA_SCORING_FIELDS,
} from "@/lib/league-settings";
import { isDynastyFormat } from "@/lib/dynasty";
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
import { collegeSlots, COLLEGE_SLOTS, COLLEGE_TEAM_POINTS, normalizeCollegeRules } from "@/lib/college-fantasy";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="panel space-y-3 p-4">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide">{title}</h2>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm text-foreground">{label}</span>
      <span className="shrink-0">{children}</span>
    </div>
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
  const setSlot = (slot: string, count: number) => {
    const rest = value.slots.filter((s) => s.slot !== slot);
    const next = count > 0 ? [...rest, { slot, count }] : rest;
    next.sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    if (sport === "ncaaf") {
      try { set({ slots: collegeSlots(next), college: { ...normalizeCollegeRules(value.college), draftConfirmed: false } }); } catch { return; }
    } else set({ slots: next });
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
    <fieldset disabled={disabled} className="space-y-4">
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
      <Section title="League & draft" hint="League size adds or removes open teams. Claimed teams are never removed.">
        <Row label="Teams">
          <span className="flex items-center gap-1">
            {(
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
            )}
          </span>
        </Row>
        <Row label="Draft type">
          <select className={selectClass} value={value.draft.type} disabled={college} onChange={(e) => set({ draft: { ...value.draft, type: e.target.value === "linear" ? "linear" : "snake" } })}>
            <option value="snake">Snake</option>
            <option value="linear">Linear</option>
          </select>
        </Row>
        {!college && <Row label="Draft rounds">
          <NumberField min={1} max={30} value={value.draft.rounds} onChange={(e) => set({ draft: { ...value.draft, rounds: Math.max(1, num(e.target.value)) } })} />
        </Row>}
        <Row label="Seconds per pick">
          <select className={selectClass} value={value.draft.seconds_per_pick} onChange={(e) => set({ draft: { ...value.draft, seconds_per_pick: Number(e.target.value) } })}>
            {[30, 45, 60, 90, 120, 180, 300].map((n) => <option key={n} value={n}>{n < 120 ? `${n}s` : `${n / 60} min`}</option>)}
          </select>
        </Row>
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
        <Section title="👑 Dynasty" hint="Rookie drafts, tradable future picks and the taxi squad. Rookie drafts start after your startup draft is done.">
          <Row label="Rookie draft rounds">
            <select className={selectClass} value={value.dynasty.rookieRounds} onChange={(e) => set({ dynasty: { ...value.dynasty, rookieRounds: Number(e.target.value) } })}>
              {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} rounds</option>)}
            </select>
          </Row>
          <Row label="Rookie pick clock">
            <select className={selectClass} value={value.dynasty.rookieSecondsPerPick} onChange={(e) => set({ dynasty: { ...value.dynasty, rookieSecondsPerPick: Number(e.target.value) } })}>
              {[[60, "1 min"], [90, "90s"], [120, "2 min"], [3600, "1 hour"], [14400, "4 hours"], [28800, "8 hours"], [86400, "24 hours"]].map(([s, l]) => <option key={s} value={s}>{l}</option>)}
            </select>
          </Row>
          {value.dynasty.rookieSecondsPerPick >= 3600 && (
            <p className="text-[11px] text-muted-foreground">Clocks of an hour or more only run 8 AM – 11 PM Eastern, so nobody is auto-picked overnight.</p>
          )}
          <Row label="Rookie draft order">
            <select className={selectClass} value={value.dynasty.orderRule} onChange={(e) => set({ dynasty: { ...value.dynasty, orderRule: e.target.value as never } })}>
              <option value="reverse">Reverse standings</option>
              <option value="lottery">Lottery (non-playoff)</option>
              <option value="toilet_bowl">Consolation (most playoff-week points)</option>
              <option value="manual">Commissioner sets</option>
            </select>
          </Row>
          {value.dynasty.orderRule === "lottery" && (
            <Row label="Lottery odds for worst team">
              <NumberField min={1} max={10} value={value.dynasty.lotteryWeight} onChange={(e) => set({ dynasty: { ...value.dynasty, lotteryWeight: num(e.target.value) || 1 } })} />
            </Row>
          )}
          <Row label="Tradable future seasons">
            <select className={selectClass} value={value.dynasty.pickYears} onChange={(e) => set({ dynasty: { ...value.dynasty, pickYears: Number(e.target.value) } })}>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} {n === 1 ? "year" : "years"}</option>)}
            </select>
          </Row>
          <Row label="Taxi squad">
            <Switch checked={value.dynasty.taxiEnabled} onCheckedChange={(on) => set({ dynasty: { ...value.dynasty, taxiEnabled: on } })} />
          </Row>
          {value.dynasty.taxiEnabled && (
            <>
              <Row label="Taxi spots">
                <NumberField min={1} max={10} value={value.dynasty.taxiSize} onChange={(e) => set({ dynasty: { ...value.dynasty, taxiSize: num(e.target.value) || 1 } })} />
              </Row>
              <Row label="Taxi eligibility">
                <select className={selectClass} value={value.dynasty.taxiMaxYears} onChange={(e) => set({ dynasty: { ...value.dynasty, taxiMaxYears: Number(e.target.value) } })}>
                  <option value={1}>Rookies only</option>
                  <option value={2}>First 2 seasons</option>
                  <option value={3}>First 3 seasons</option>
                </select>
              </Row>
              <Row label="Taxi stash deadline">
                <select className={selectClass} value={value.dynasty.taxiDeadlineWeek ?? 0} onChange={(e) => set({ dynasty: { ...value.dynasty, taxiDeadlineWeek: Number(e.target.value) } })}>
                  <option value={0}>None</option>
                  {Array.from({ length: 17 }, (_, i) => i + 1).map((w) => <option key={w} value={w}>After Week {w}</option>)}
                </select>
              </Row>
              <Row label="Lock taxi during season">
                <Switch checked={value.dynasty.taxiLocksInSeason} onCheckedChange={(on) => set({ dynasty: { ...value.dynasty, taxiLocksInSeason: on } })} />
              </Row>
            </>
          )}
        </Section>
      )}

      <Section title="Season">
        <Row label={basketball ? "Best ball (best scorers start each day)" : "Best ball (lineups set automatically)"}>
          <Switch aria-label="Best ball" checked={Boolean(value.schedule.best_ball)} onCheckedChange={(on) => set({ schedule: { ...value.schedule, best_ball: on } })} />
        </Row>
        <Row label="Regular season weeks">
          <NumberField min={4} value={value.schedule.regular_season_weeks}
            onChange={(e) => set({ schedule: { ...value.schedule, regular_season_weeks: num(e.target.value) } })}
          />
        </Row>
        <Row label="Playoff teams">
          <NumberField min={2} max={value.teamCount} value={value.schedule.playoff_teams}
            onChange={(e) => set({ schedule: { ...value.schedule, playoff_teams: num(e.target.value) } })}
          />
        </Row>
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

      <Section
        title="Roster"
        hint={`${starterCount(value.slots)} starters · ${rosterSize(value.slots)} total spots`}
      >
        {slotOrder.map((slot) => (
          <Row key={slot} label={basketball ? (slot === "BN" ? "Bench" : slot === "IR" ? "Injured reserve" : slot) : (SLOT_LABELS[slot] ?? slot)}>
            <NumberField
              min={0} value={slotCount(slot)}
              onChange={(e) => setSlot(slot, Math.max(0, num(e.target.value)))}
            />
          </Row>
        ))}
      </Section>

      {college ? <Section title="College scoring">
        {Object.keys(def.defaultPoints).map((key) => <Row key={key} label={def.statLabels[key] ?? key}>
          <NumberField step="0.01" value={Number((value.scoring as unknown as Record<string, number>)[key] ?? def.defaultPoints[key])} onChange={(e) => set({ scoring: { ...value.scoring, [key]: num(e.target.value), preset: "custom" }, college: { ...normalizeCollegeRules(value.college), draftConfirmed: false } })} />
        </Row>)}
        {slotCount("TEAM_OFFENSE") > 0 && <div className="space-y-2 border-t border-border pt-3"><h3 className="text-sm font-semibold">Team Offense</h3>{Object.keys(COLLEGE_TEAM_POINTS).map((key) => <Row key={key} label={({ team_rush_yd: "Team rush yards", team_rec_yd: "Team receiving yards", team_pass_yd: "Team passing yards", offensive_td: "Offensive touchdowns", field_goal: "Field goals", win: "Win", turnover: "Turnovers" } as Record<string, string>)[key] ?? key}><NumberField step="0.01" value={normalizeCollegeRules(value.college).teamScoring?.[key] ?? COLLEGE_TEAM_POINTS[key] ?? 0} onChange={(e) => set({ college: { ...normalizeCollegeRules(value.college), draftConfirmed: false, teamScoring: { ...normalizeCollegeRules(value.college).teamScoring, [key]: num(e.target.value) } } })} /></Row>)}</div>}
      </Section> : basketball ? (
        <Section title={scoringFormat === "categories" || scoringFormat === "roto" ? "Categories" : "Scoring"} hint={scoringFormat === "roto" ? "Choose the categories teams are ranked in all season (roto)." : scoringFormat === "categories" ? "Choose the categories counted in each weekly matchup." : `Set the points awarded for each ${sportNoun(sport)} stat.`}>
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
      <Section title="Scoring" hint="Pick a preset, or change any value to make it custom.">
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

      <Section title="Kicking">
        {kickerFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <NumberField value={value.scoring[f.key] as number}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>

      <Section title="Defense / special teams">
        {defFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <NumberField value={Number(value.scoring[f.key] ?? 0)}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>

      <Section title="Bonuses & extras" hint="Optional. Leave at 0 to skip. Yardage bonuses are paid once per game when a player reaches the mark.">
        {EXTRA_SCORING_FIELDS.map((f) => (
          <Row key={f.key} label={`${f.label} (${f.hint})`}>
            <NumberField value={Number(value.scoring[f.key] ?? 0)} {...(f.hint === "per yard" ? { step: 0.01 } : {})}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>
      </>}

      <Section title="Waivers & free agents">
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
        {!college && <Row label="Game-day lock"><span className="text-xs text-muted-foreground">Players go on waivers at kickoff until Tue 6:00 AM ET</span></Row>}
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

      <Section title="Trades">
        <Row label="Review">
          <select
            className={selectClass}
            value={value.trades.review}
            onChange={(e) => set({ trades: { ...value.trades, review: e.target.value as never } })}
          >
            <option value="none">Process instantly</option>
            <option value="commissioner">Commissioner approves</option>
            <option value="league_vote">League vote</option>
          </select>
        </Row>
        {value.trades.review !== "none" && (
          <Row label="Review hours">
            <NumberField value={value.trades.review_hours}
              onChange={(e) => set({ trades: { ...value.trades, review_hours: num(e.target.value) } })}
            />
          </Row>
        )}
        {value.trades.review === "league_vote" && (
          <Row label="Votes to veto">
            <NumberField value={value.trades.votes_to_veto}
              onChange={(e) => set({ trades: { ...value.trades, votes_to_veto: num(e.target.value) } })}
            />
          </Row>
        )}
        <Row label="Trade deadline (week)">
          <NumberField value={value.trades.deadline_week}
            onChange={(e) => set({ trades: { ...value.trades, deadline_week: num(e.target.value) } })}
          />
        </Row>
      </Section>
    </fieldset>
  );
}
