/**
 * Rebuild — Game plan: how your team plays every game, sims included.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Star } from "lucide-react";
import { DEFAULT_PLAN, featureChoices, planOf, setPlan, targetShares, toggleFeature } from "@/lib/rebuild/gameplan";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { PlanCtx } from "@/lib/rebuild/sim";
import { Face, Panel, Toggle } from "./kit";

type Update = (fn: (s: RebuildSave) => void) => void;

export function GamePlanView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const plan = planOf(save);
  const set = (patch: Partial<PlanCtx>) => update((s) => setPlan(s, patch));
  const shares = new Map(targetShares(save).map((x) => [x.p.id, x]));
  const team = save.teams[save.team];
  return (
    <div className="space-y-3">
      <p className="ps-note px-1 text-xs text-muted-foreground">Your coordinators follow this every game, including games you sim. Change it any time.</p>
      <Panel title="Feature players">
        <div className="ps-paper ps-pad">
          <p className="mb-2 text-xs text-muted-foreground">Up to three. The first is the focus: he becomes the first read on most throws (or gets the ball on most runs). Lean on one player too hard and good defensive coordinators start doubling him.</p>
          <div className="space-y-1.5">
            {featureChoices(save).map((p) => {
              const i = plan.feature.indexOf(p.id);
              const sh = shares.get(p.id);
              return (
                <div key={p.id} className={`ps-man flex items-center gap-2 px-2 py-1.5 ${i >= 0 ? "bg-primary/10" : "bg-surface-2"}`}>
                  <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <Face p={p} team={team} size={34} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{p.n}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.p} · {p.ovr}
                        {sh ? ` · ${Math.round(sh.share * 100)}% of targets (${sh.tg})` : ""}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => update((s) => toggleFeature(s, p.id))} aria-pressed={i >= 0}
                    className={`ps-small ps-in flex h-9 items-center gap-1 px-2.5 text-xs font-semibold ${i >= 0 ? "bg-foreground text-background" : "border border-border"}`}
                  >
                    <Star className="h-3.5 w-3.5" />
                    {i === 0 ? "Focus" : i > 0 ? `#${i + 1}` : "Feature"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </Panel>

      <Panel title="Offense">
        <div className="ps-paper ps-pad">
          <Row label="Run or pass" value={plan.balance} options={[[-1, "Run-heavy"], [0, "Balanced"], [1, "Pass-heavy"]]} onChange={(v) => set({ balance: v })} />
          <Row label="Deep shots" value={plan.deep} options={[[-1, "Fewer"], [0, "Normal"], [1, "More"]]} onChange={(v) => set({ deep: v })} />
          <Row label="Running back split" value={plan.rb1} options={[[0.5, "50/50"], [0.64, "65/35"], [0.75, "75/25"], [0.88, "Bell cow"]]} onChange={(v) => set({ rb1: v })} />
          <Row label="Designed QB runs" value={plan.qbRun} options={[[-1, "Fewer"], [0, "Normal"], [1, "More"]]} onChange={(v) => set({ qbRun: v })} />
          <Row label="Tempo" value={plan.tempo} options={[[-1, "Slow"], [0, "Normal"], [1, "Hurry-up"]]} onChange={(v) => set({ tempo: v })} />
          <Row label="4th downs" value={plan.fourth ?? 9} options={[[9, "Coach decides"], [-1, "Cautious"], [0, "Normal"], [1, "Aggressive"]]} onChange={(v) => set({ fourth: v === 9 ? null : v })} />
          <Row label="Red zone" value={plan.rz} options={[["auto", "Coordinator"], ["feature", "Feed the focus"], ["run", "Pound it"]]} onChange={(v) => set({ rz: v })} />
          <p className="mt-2 text-xs text-muted-foreground">Hurry-up means more plays (and a tired defense on both sides). Pass-heavy and more deep shots mean bigger plays and more turnovers.</p>
        </div>
      </Panel>

      <Panel title="Defense">
        <div className="ps-paper ps-pad">
          <Toggle on={plan.shadow} onChange={(v) => set({ shadow: v })} label="Shadow their best receiver" note={arcadeOn() ? "In man your top corner has him anyway. With this he stays with him in zone too, and leaves his own spot there open." : "Your top corner follows him wherever he lines up."} />
          <div className="mt-2" />
          <Row label="Blitzing" value={plan.blitz} options={[[-1, "Less"], [0, "Normal"], [1, "More"]]} onChange={(v) => set({ blitz: v })} />
          <Row label="Spy the quarterback" value={plan.spy} options={[[-1, "Never"], [0, "When he can run"], [1, "Always"]]} onChange={(v) => set({ spy: v })} />
        </div>
      </Panel>

      <button type="button" onClick={() => update((s) => setPlan(s, { ...DEFAULT_PLAN }))} className="ps-small h-10 w-full border border-border text-sm font-semibold">
        Reset to the coordinators' defaults
      </button>
    </div>
  );
}

function Row<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="py-1.5">
      <div className="mb-1 text-xs font-semibold">{label}</div>
      <div className="ps-row flex gap-1 bg-surface-2 p-1">
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`h-8 flex-1 px-1 text-xs font-semibold ${value === v ? "bg-foreground text-background" : "text-muted-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
