/** Jump In online — the settings of a friendly match, edited by whoever made the room while it waits. */
import { DEFAULT_RULES, rulesLine, type MatchRules } from "@/lib/rebuild/play/match";

function Row<T extends string | number | boolean>({ label, note, value, options, onPick, busy }: { label: string; note?: string | undefined; value: T; options: [T, string][]; onPick: (v: T) => void; busy: boolean }) {
  return (
    <div className="mt-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold">{label}</span>
        {note ? <span className="truncate text-[11px] text-muted-foreground">{note}</span> : null}
      </div>
      <div className="mt-1 grid auto-cols-fr grid-flow-col gap-1">
        {options.map(([v, name]) => (
          <button key={String(v)} type="button" disabled={busy} onClick={() => onPick(v)} className={`h-9 rounded-lg px-1 text-[12px] font-semibold ${value === v ? "bg-primary text-primary-foreground" : "border border-border bg-background"}`}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RulesEditor({ rules, busy, onChange }: { rules: MatchRules; busy: boolean; onChange: (next: MatchRules) => void }) {
  const set = (patch: Partial<MatchRules>) => onChange({ ...rules, ...patch });
  const custom = rulesLine(rules);
  return (
    <div className="text-left">
      <div className="flex items-baseline justify-between">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Game settings</div>
        {custom ? (
          <button type="button" disabled={busy} onClick={() => onChange(DEFAULT_RULES)} className="text-xs font-semibold text-primary">
            Back to standard
          </button>
        ) : (
          <span className="text-[11px] text-muted-foreground">Standard game</span>
        )}
      </div>
      <Row label="Drives each" value={rules.drives} busy={busy} onPick={(v) => set({ drives: v })} options={[[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]]} />
      <Row label="Drives start" value={rules.start} busy={busy} onPick={(v) => set({ start: v })} options={[["own25", "Own 25"], ["midfield", "Midfield"], ["redzone", "Red zone"]]} />
      <Row label="Style" note={rules.style === "shootout" ? "Receivers get open, lines hold" : rules.style === "defense" ? "Tight coverage, quick pressure" : undefined} value={rules.style} busy={busy} onPick={(v) => set({ style: v })} options={[["normal", "Normal"], ["shootout", "Shootout"], ["defense", "Defense wins"]]} />
      <Row label="Fourth down" value={rules.fourth} busy={busy} onPick={(v) => set({ fourth: v })} options={[["normal", "Punts and kicks"], ["go", "No kicking"]]} />
      <div className="grid grid-cols-2 gap-2">
        <Row label="Turbo speed" value={rules.turbo} busy={busy} onPick={(v) => set({ turbo: v })} options={[[false, "Off"], [true, "On"]]} />
        <Row label="Overtime" value={rules.overtime} busy={busy} onPick={(v) => set({ overtime: v })} options={[[true, "On"], [false, "Draws"]]} />
      </div>
      <Row label="Time to pick a play" value={rules.pick} busy={busy} onPick={(v) => set({ pick: v })} options={[[10, "10s"], [20, "20s"], [30, "30s"], [45, "45s"]]} />
    </div>
  );
}
