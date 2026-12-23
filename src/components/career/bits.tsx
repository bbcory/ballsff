/** Career — small pieces used across its screens. */
import type { CSSProperties, ReactNode } from "react";
import { haptic } from "@/lib/haptics";

/** A slider you can read: how far it's filled, where it can't go, and what opens along the way. */
export function Slide({ label, note, value, min, max, limit, marks = [], show, onChange, disabled }: { label: ReactNode; note?: ReactNode; value: number; min: number; max: number; /** The most it can be; past it the track is dark. */ limit?: number; marks?: { at: number; label: string; kind?: string }[]; show?: ReactNode; onChange: (v: number) => void; disabled?: boolean }) {
  const pct = (v: number) => ((v - min) / Math.max(0.0001, max - min)) * 100;
  const next = marks.find((m) => m.at > value && (limit === undefined || m.at <= limit));
  return (
    <label className="cr-slide" style={{ "--v": `${pct(value)}%`, "--lim": `${pct(limit ?? max)}%` } as CSSProperties}>
      <span className="cr-slide-top">
        <span className="min-w-0 truncate">{label}</span>
        <b>{show ?? value}</b>
      </span>
      <span className="cr-slide-track">
        {marks.map((m) => (
          <i key={`${m.at}${m.label}`} data-on={value >= m.at ? "1" : undefined} data-kind={m.kind} style={{ left: `${pct(m.at)}%` }} />
        ))}
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (marks.some((m) => (value < m.at) !== (v < m.at))) haptic("light");
            onChange(v);
          }}
        />
      </span>
      {(note || next) && <span className="cr-slide-note">{note ?? `${next!.label} at ${next!.at}`}</span>}
    </label>
  );
}

/** Color dots. */
export function Dots({ label, value, options, onPick }: { label: string; value: string | null; options: readonly string[]; onPick: (v: string) => void }) {
  return (
    <div className="cr-dots" role="group" aria-label={label}>
      {options.map((c) => (
        <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={value === c} onClick={() => (haptic("light"), onPick(c))} style={{ "--c": c } as CSSProperties} />
      ))}
    </div>
  );
}
/** A row of choices that scrolls sideways. */
export function Chips<T extends string>({ label, value, options, onPick }: { label: string; value: T | undefined; options: readonly { v: T; label: string; locked?: string | undefined }[]; onPick: (v: T) => void }) {
  return (
    <div className="cr-chips" role="group" aria-label={label} data-no-swipe-back>
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} disabled={!!o.locked} title={o.locked} onClick={() => (haptic("light"), onPick(o.v))}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
/** A rating with how far it can go behind it. */
export function Bar({ now, ceil, up }: { now: number; ceil: number; up?: number }) {
  return (
    <span className="cr-bar" role="img" aria-label={`${now} now, can reach ${ceil}`} style={{ "--v": `${((now - 25) / 74) * 100}%`, "--c": `${((ceil - 25) / 74) * 100}%`, "--w": `${((now - (up ?? 0) - 25) / 74) * 100}%` } as CSSProperties}>
      <i />
      {up ? <em /> : null}
    </span>
  );
}
export const letter = (g: number) => (g >= 93 ? "A+" : g >= 87 ? "A" : g >= 80 ? "A-" : g >= 75 ? "B+" : g >= 69 ? "B" : g >= 63 ? "B-" : g >= 57 ? "C+" : g >= 51 ? "C" : g >= 45 ? "C-" : g >= 38 ? "D" : "F");
export const clean = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#4a4a4a");
/** The section wears the team he plays for. */
export const teamVars = (t: { c: string; c2: string } | null): CSSProperties => ({ "--cr-a": clean(t?.c ?? "#3a3530"), "--cr-b": clean(t?.c2 ?? "#d9b45b") }) as CSSProperties;
