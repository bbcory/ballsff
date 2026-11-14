/**
 * Pick clock chooser built for phones: tap a preset, or Custom for any time.
 * The custom box updates the clock on every valid keystroke (so Save always gets it),
 * can be cleared while typing, and is tidied/limited when you leave it — typing "5"
 * never snaps back to "90".
 */
import { useEffect, useState } from "react";

export const PICK_CLOCK_PRESETS = [30, 60, 120, 300, 600, 3600, 28800];

export function clockText(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return seconds % 60 === 0 ? `${seconds / 60}m` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  const h = seconds / 3600;
  return Number.isInteger(h) ? `${h}h` : `${Math.round(h * 10) / 10}h`;
}

type Unit = "s" | "m" | "h";
const UNIT_SECONDS: Record<Unit, number> = { s: 1, m: 60, h: 3600 };

function splitUnit(seconds: number): { amount: string; unit: Unit } {
  if (seconds >= 3600 && seconds % 3600 === 0) return { amount: String(seconds / 3600), unit: "h" };
  if (seconds >= 60 && seconds % 60 === 0) return { amount: String(seconds / 60), unit: "m" };
  return { amount: String(seconds), unit: "s" };
}

export function ClockPicker({
  value,
  onChange,
  presets = PICK_CLOCK_PRESETS,
  min = 10,
  max = 86_400,
  disabled,
}: {
  value: number;
  onChange: (seconds: number) => void;
  presets?: number[];
  min?: number;
  max?: number;
  disabled?: boolean | undefined;
}) {
  const isPreset = presets.includes(value);
  const [custom, setCustom] = useState(!isPreset);
  const [{ amount, unit }, setText] = useState(() => splitUnit(value));
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!presets.includes(value)) setCustom(true);
  }, [value, presets]);
  // The saved clock can arrive after this mounts (settings load) or change from outside:
  // show it in the box unless someone is typing there. Without this the box kept showing
  // the old number, and leaving it put that old number back.
  useEffect(() => {
    if (typing) return;
    setText((t) => (Math.round(Number(t.amount) * UNIT_SECONDS[t.unit]) === value ? t : splitUnit(value)));
  }, [value, typing]);

  const secondsOf = (a: string, u: Unit) => {
    const n = Number(a);
    return a.trim() === "" || !Number.isFinite(n) || n <= 0 ? null : Math.round(n * UNIT_SECONDS[u]);
  };

  // Every valid keystroke updates the clock right away, so Save / Start never sees the old
  // value (tapping Save straight from the box used to save before the box was read).
  function live(nextAmount: string, nextUnit: Unit) {
    setText({ amount: nextAmount, unit: nextUnit });
    setError(null);
    const secs = secondsOf(nextAmount, nextUnit);
    if (secs != null) onChange(Math.min(max, Math.max(min, secs)));
  }

  function commit(nextAmount = amount, nextUnit = unit) {
    const secs = secondsOf(nextAmount, nextUnit);
    if (secs == null) {
      setError("Enter a time.");
      setText(splitUnit(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, secs));
    setError(clamped !== secs ? `Clock must be between ${clockText(min)} and ${clockText(max)}. Set to ${clockText(clamped)}.` : null);
    onChange(clamped);
    setText(splitUnit(clamped));
    // Typed a time that has its own button (e.g. 30 sec): light that button up instead.
    if (presets.includes(clamped) && clamped === secs) setCustom(false);
  }

  const chip = (on: boolean) =>
    `h-10 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-50 ${on ? "border-dynasty bg-dynasty/15 text-dynasty" : "border-border bg-surface-2 text-foreground active:bg-muted"}`;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-2">
        {presets.map((s) => (
          <button key={s} type="button" disabled={disabled} className={chip(!custom && value === s)} onClick={() => { setCustom(false); setError(null); onChange(s); setText(splitUnit(s)); }}>
            {clockText(s)}
          </button>
        ))}
        <button type="button" disabled={disabled} className={chip(custom)} onClick={() => { setCustom(true); setText(splitUnit(value)); }}>
          {custom && !isPreset ? clockText(value) : "Custom"}
        </button>
      </div>
      {custom && (
        <div className="flex items-center gap-2">
          <input
            inputMode="decimal"
            aria-label="Custom pick clock"
            disabled={disabled}
            value={amount}
            onFocus={() => setTyping(true)}
            onChange={(e) => live(e.target.value, unit)}
            onBlur={() => { setTyping(false); commit(); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="num h-10 w-24 rounded-xl border border-border bg-surface-2 px-3 text-center text-sm"
          />
          <div className="flex overflow-hidden rounded-xl border border-border">
            {(["s", "m", "h"] as Unit[]).map((u) => (
              <button
                key={u}
                type="button"
                disabled={disabled}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => commit(amount, u)}
                className={`h-10 w-12 text-sm font-semibold ${unit === u ? "bg-dynasty/15 text-dynasty" : "bg-surface-2 text-muted-foreground"}`}
              >
                {u === "s" ? "sec" : u === "m" ? "min" : "hr"}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="text-[11px] text-warning">{error}</p>}
      {value >= 3600 && <p className="text-[11px] text-muted-foreground">Clocks of an hour or more only run 8 AM – 11 PM Eastern, so nobody gets auto-picked overnight.</p>}
    </div>
  );
}

/** Round count with − / + and free typing (checked on leave), never below `min`. */
export function RoundsStepper({ value, onChange, min, max = 40, disabled }: { value: number; onChange: (n: number) => void; min: number; max?: number; disabled?: boolean | undefined }) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setText(String(value)); }, [value, focused]);
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  return (
    <span className="flex items-center overflow-hidden rounded-xl border border-border bg-surface-2">
      <button type="button" aria-label="Fewer rounds" disabled={disabled || value <= min} onClick={() => onChange(clamp(value - 1))} className="h-10 w-10 text-lg font-bold text-muted-foreground active:bg-muted disabled:opacity-40">−</button>
      <input
        inputMode="numeric"
        aria-label="Rounds"
        disabled={disabled}
        value={text}
        onFocus={() => setFocused(true)}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => { setFocused(false); const n = Number(text); onChange(text.trim() === "" || !Number.isFinite(n) ? value : clamp(n)); }}
        className="num h-10 w-12 bg-transparent text-center text-sm font-semibold outline-none"
      />
      <button type="button" aria-label="More rounds" disabled={disabled || value >= max} onClick={() => onChange(clamp(value + 1))} className="h-10 w-10 text-lg font-bold text-muted-foreground active:bg-muted disabled:opacity-40">+</button>
    </span>
  );
}
