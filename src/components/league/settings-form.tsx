import {
  SLOT_LABELS,
  SLOT_ORDER,
  presetScoring,
  rosterSize,
  starterCount,
  type LeagueSettings,
  type ScoringRules,
} from "@/lib/league-settings";
import { Input } from "@/components/ui/input";
import {
  FORMAT_LABELS,
  ORDER_RULE_LABELS,
  type DynastyRules,
  type LeagueFormat,
  type RookieOrderRule,
} from "@/lib/dynasty";
import { FANTASY_SPORTS, type FantasySport, type ScoringFormat } from "@/lib/fantasy-sports";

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
    <label className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm text-foreground">{label}</span>
      <span className="shrink-0">{children}</span>
    </label>
  );
}

const selectClass =
  "h-9 rounded-md border border-border bg-surface-2 px-2 text-sm text-foreground";
const numClass = "h-9 w-20 bg-surface-2 text-right text-sm";
/** Reception values leagues can pick from. */
const REC_OPTIONS = [0, 0.5, 1, 1.25, 1.5, 2];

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
    set({ slots: next });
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
  ];

  const setDynasty = (patch: Partial<DynastyRules>) => set({ dynasty: { ...value.dynasty, ...patch } });
  const keeps = value.format !== "redraft";
  const basketball = sport === "nba";
  const slotOrder = basketball ? Object.keys(FANTASY_SPORTS.nba.slotEligibility) : SLOT_ORDER;

  return (
    <fieldset disabled={disabled} className="space-y-4">
      <Section title="League format" hint="Dynasty keeps your whole roster and adds a yearly rookie draft.">
        <Row label="Format">
          <select
            className={selectClass}
            value={value.format}
            onChange={(e) => set({ format: e.target.value as LeagueFormat })}
          >
            {(Object.keys(FORMAT_LABELS) as LeagueFormat[]).map((f) => (
              <option key={f} value={f}>{FORMAT_LABELS[f]}</option>
            ))}
          </select>
        </Row>

        {value.format === "keeper" && (
          <Row label="Players kept each year">
            <Input
              type="number"
              className={numClass}
              value={value.dynasty.keeperCount}
              onChange={(e) => setDynasty({ keeperCount: num(e.target.value) })}
            />
          </Row>
        )}

        {keeps && (
          <>
            <Row label="Rookie draft rounds">
              <Input
                type="number"
                className={numClass}
                value={value.dynasty.rookieRounds}
                onChange={(e) => setDynasty({ rookieRounds: num(e.target.value) })}
              />
            </Row>
            <Row label="Rookie pick clock (hours)">
              <Input
                type="number"
                className={numClass}
                value={Math.round(value.dynasty.rookieSecondsPerPick / 3600)}
                onChange={(e) => setDynasty({ rookieSecondsPerPick: Math.max(1, num(e.target.value)) * 3600 })}
              />
            </Row>
            <Row label="Draft order">
              <select
                className={selectClass}
                value={value.dynasty.orderRule}
                onChange={(e) => setDynasty({ orderRule: e.target.value as RookieOrderRule })}
              >
                {(Object.keys(ORDER_RULE_LABELS) as RookieOrderRule[]).map((r) => (
                  <option key={r} value={r}>{ORDER_RULE_LABELS[r]}</option>
                ))}
              </select>
            </Row>
            {value.dynasty.orderRule === "lottery" && (
              <Row label="Worst team's lottery edge">
                <Input
                  type="number"
                  className={numClass}
                  value={value.dynasty.lotteryWeight}
                  onChange={(e) => setDynasty({ lotteryWeight: num(e.target.value) })}
                />
              </Row>
            )}
            <Row label="Future pick years tradeable">
              <Input
                type="number"
                className={numClass}
                value={value.dynasty.pickYears}
                onChange={(e) => setDynasty({ pickYears: num(e.target.value) })}
              />
            </Row>
            <Row label="Taxi squad">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[hsl(var(--primary))]"
                checked={value.dynasty.taxiEnabled}
                onChange={(e) => setDynasty({ taxiEnabled: e.target.checked })}
              />
            </Row>
            {value.dynasty.taxiEnabled && (
              <>
                <Row label="Taxi spots per team">
                  <Input
                    type="number"
                    className={numClass}
                    value={value.dynasty.taxiSize}
                    onChange={(e) => setDynasty({ taxiSize: num(e.target.value) })}
                  />
                </Row>
                <Row label="Max NFL seasons to qualify">
                  <Input
                    type="number"
                    className={numClass}
                    value={value.dynasty.taxiMaxYears}
                    onChange={(e) => setDynasty({ taxiMaxYears: num(e.target.value) })}
                  />
                </Row>
              </>
            )}
            <Row label="Salary contracts">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[hsl(var(--primary))]"
                checked={value.dynasty.contractsEnabled}
                onChange={(e) => setDynasty({ contractsEnabled: e.target.checked })}
              />
            </Row>
            {value.dynasty.contractsEnabled && (
              <>
                <Row label="Salary cap">
                  <Input
                    type="number"
                    className={numClass}
                    value={value.dynasty.capTotal}
                    onChange={(e) => setDynasty({ capTotal: num(e.target.value) })}
                  />
                </Row>
                <Row label="Longest contract (years)">
                  <Input
                    type="number"
                    className={numClass}
                    value={value.dynasty.maxContractYears}
                    onChange={(e) => setDynasty({ maxContractYears: num(e.target.value) })}
                  />
                </Row>
                <Row label="Dead money on a cut (%)">
                  <Input
                    type="number"
                    className={numClass}
                    value={value.dynasty.deadCapPct}
                    onChange={(e) => setDynasty({ deadCapPct: num(e.target.value) })}
                  />
                </Row>
              </>
            )}
          </>
        )}
      </Section>

      <Section title="Basics">
        <Row label="Teams">
          <select
            className={selectClass}
            value={value.teamCount}
            onChange={(e) => set({ teamCount: num(e.target.value) })}
          >
            {[4, 6, 8, 10, 12, 14, 16].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </Row>
        <Row label="Regular season weeks">
          <Input
            type="number"
            className={numClass}
            value={value.schedule.regular_season_weeks}
            onChange={(e) => set({ schedule: { ...value.schedule, regular_season_weeks: num(e.target.value) } })}
          />
        </Row>
        <Row label="Playoff teams">
          <Input
            type="number"
            className={numClass}
            value={value.schedule.playoff_teams}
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
      </Section>

      <Section
        title="Roster"
        hint={`${starterCount(value.slots)} starters · ${rosterSize(value.slots)} total spots`}
      >
        {slotOrder.map((slot) => (
          <Row key={slot} label={basketball ? (slot === "BN" ? "Bench" : slot === "IR" ? "Injured reserve" : slot) : (SLOT_LABELS[slot] ?? slot)}>
            <Input
              type="number"
              min={0}
              className={numClass}
              value={slotCount(slot)}
              onChange={(e) => setSlot(slot, Math.max(0, num(e.target.value)))}
            />
          </Row>
        ))}
      </Section>

      {basketball ? (
        <Section title={scoringFormat === "categories" ? "Categories" : "Scoring"} hint={scoringFormat === "categories" ? "Choose the categories counted in each weekly matchup." : "Set the points awarded for each basketball stat."}>
          {scoringFormat === "categories" ? (
            <div className="grid grid-cols-3 gap-2">
              {FANTASY_SPORTS.nba.categories.map((category) => {
                const on = value.categories.includes(category.key);
                return (
                  <button key={category.key} type="button" onClick={() => set({ categories: on ? value.categories.filter((key) => key !== category.key) : [...value.categories, category.key] })} className={`h-9 rounded-md border text-xs font-semibold ${on ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}>
                    {category.label}
                  </button>
                );
              })}
            </div>
          ) : (
            Object.entries(FANTASY_SPORTS.nba.statLabels).filter(([key]) => key !== "min").map(([key, label]) => (
              <Row key={key} label={label}>
                <Input type="number" step="0.1" className={numClass} value={Number((value.scoring as unknown as Record<string, number>)[key] ?? 0)} onChange={(e) => setScoring({ [key]: num(e.target.value) } as Partial<ScoringRules>)} />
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
            <Input
              type="number"
              step={f.step ?? 1}
              className={numClass}
              value={value.scoring[f.key] as number}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>

      <Section title="Kicking">
        {kickerFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <Input
              type="number"
              className={numClass}
              value={value.scoring[f.key] as number}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>

      <Section title="Defense / special teams">
        {defFields.map((f) => (
          <Row key={f.key} label={f.label}>
            <Input
              type="number"
              className={numClass}
              value={value.scoring[f.key] as number}
              onChange={(e) => setScoring({ [f.key]: num(e.target.value) } as Partial<ScoringRules>)}
            />
          </Row>
        ))}
      </Section>
      </>}

      <Section title="Draft">
        <Row label="Type">
          <select
            className={selectClass}
            value={value.draft.type}
            onChange={(e) => set({ draft: { ...value.draft, type: e.target.value as never } })}
          >
            <option value="snake">Snake</option>
            <option value="linear">Linear</option>
          </select>
        </Row>
        <Row label="Rounds">
          <Input
            type="number"
            className={numClass}
            value={value.draft.rounds}
            onChange={(e) => set({ draft: { ...value.draft, rounds: num(e.target.value) } })}
          />
        </Row>
        <Row label="Seconds per pick">
          <Input
            type="number"
            className={numClass}
            value={value.draft.seconds_per_pick}
            onChange={(e) => set({ draft: { ...value.draft, seconds_per_pick: num(e.target.value) } })}
          />
        </Row>
        <Row label="Draft order">
          <select
            className={selectClass}
            value={value.draft.order}
            onChange={(e) => set({ draft: { ...value.draft, order: e.target.value as never } })}
          >
            <option value="random">Randomize</option>
            <option value="manual">Commissioner sets it</option>
          </select>
        </Row>
      </Section>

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
            <Input
              type="number"
              className={numClass}
              value={value.waivers.faab_budget}
              onChange={(e) => set({ waivers: { ...value.waivers, faab_budget: num(e.target.value) } })}
            />
          </Row>
        )}
        <Row label="Waiver clears">
          <select
            className={selectClass}
            value={value.waivers.lock_weekday}
            onChange={(e) => set({ waivers: { ...value.waivers, lock_weekday: e.target.value } })}
          >
            {["tue", "wed", "thu"].map((d) => (
              <option key={d} value={d}>
                {d === "tue" ? "Tuesday" : d === "wed" ? "Wednesday" : "Thursday"}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Clear time (UTC)">
          <Input type="time" className={numClass} value={value.waivers.lock_time} onChange={(e) => set({ waivers: { ...value.waivers, lock_time: e.target.value } })} />
        </Row>
        <Row label="Weekly adds">
          <Input type="number" min="0" className={numClass} value={value.waivers.max_acquisitions_per_week ?? 0} onChange={(e) => set({ waivers: { ...value.waivers, max_acquisitions_per_week: num(e.target.value) || null } })} />
        </Row>
        <Row label="Lineups lock">
          <select
            className={selectClass}
            value={value.lockLineupsAt}
            onChange={(e) => set({ lockLineupsAt: e.target.value as never })}
          >
            <option value="nfl_game_start">{basketball ? "Per player tip-off" : "Per player kickoff"}</option>
            <option value="first_kickoff">{basketball ? "First game of the day" : "First game of the week"}</option>
            <option value="weekly_time">Set weekly time</option>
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
            <Input
              type="number"
              className={numClass}
              value={value.trades.review_hours}
              onChange={(e) => set({ trades: { ...value.trades, review_hours: num(e.target.value) } })}
            />
          </Row>
        )}
        {value.trades.review === "league_vote" && (
          <Row label="Votes to veto">
            <Input
              type="number"
              className={numClass}
              value={value.trades.votes_to_veto}
              onChange={(e) => set({ trades: { ...value.trades, votes_to_veto: num(e.target.value) } })}
            />
          </Row>
        )}
        <Row label="Trade deadline (week)">
          <Input
            type="number"
            className={numClass}
            value={value.trades.deadline_week}
            onChange={(e) => set({ trades: { ...value.trades, deadline_week: num(e.target.value) } })}
          />
        </Row>
      </Section>
    </fieldset>
  );
}
