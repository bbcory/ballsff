/**
 * The Cards look (Cards 3.0): dark, glossy panels with an LED edge in the set's
 * colour, the same mood as the 3D opening stage. Every card screen builds from
 * these so they read as one place.
 */
import type { CSSProperties, ReactNode } from "react";

/** A dark glossy panel; `led` lights its top edge in that colour. */
export function LedPanel({ children, led, className = "", glow = false, as = "section", style, ...rest }: {
  children: ReactNode;
  led?: string | undefined;
  className?: string;
  /** A soft pool of the LED colour from the top edge. */
  glow?: boolean;
  as?: "section" | "div" | "li";
  style?: CSSProperties;
  "aria-label"?: string;
}) {
  const Tag = as;
  return (
    <Tag
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 ${className}`}
      style={style}
      {...rest}
    >
      {led && <LedEdge color={led} />}
      {led && glow && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28" style={{ background: `radial-gradient(70% 100% at 50% 0%, color-mix(in oklab, ${led} 22%, transparent), transparent 75%)` }} />}
      <div className="relative">{children}</div>
    </Tag>
  );
}

/** A thin strip of LED light along the top of a panel. */
export function LedEdge({ color, bottom = false }: { color: string; bottom?: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-6 ${bottom ? "bottom-0" : "top-0"} h-[2px] rounded-full`} style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)`, boxShadow: `0 0 12px 1px color-mix(in oklab, ${color} 60%, transparent)` }} />
  );
}

/** Small spaced caps above a section. */
export function Eyebrow({ children, color, className = "" }: { children: ReactNode; color?: string | undefined; className?: string }) {
  return <p className={`text-[10px] font-bold uppercase tracking-[0.24em] ${color ? "" : "text-muted-foreground"} ${className}`} style={color ? { color } : undefined}>{children}</p>;
}

/** A segmented control in the stage style. */
export function Segments<T extends string>({ value, options, onChange, color, size = "md" }: {
  value: T;
  options: Array<{ value: T; label: string; sub?: string | undefined }>;
  onChange: (v: T) => void;
  color?: string | undefined;
  size?: "sm" | "md";
}) {
  return (
    <div className="grid gap-1 rounded-full bg-background/60 p-1 ring-1 ring-inset ring-border/70" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={on}
            className={`flex ${size === "sm" ? "h-8" : "h-10"} min-w-0 flex-col items-center justify-center rounded-full px-2 leading-tight transition-colors ${on ? "bg-foreground text-background" : "text-muted-foreground"}`}
            style={on && color ? { boxShadow: `0 0 14px -2px color-mix(in oklab, ${color} 70%, transparent)` } : undefined}>
            <span className="truncate text-[11px] font-bold uppercase tracking-wide">{o.label}</span>
            {o.sub && <span className="truncate text-[9px] font-semibold opacity-70">{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The lit pedestal a hero pack or card floats over. */
export function Pedestal({ color, children }: { color: string; children: ReactNode }) {
  return (
    <div className="relative flex flex-col items-center">
      <div aria-hidden className="pointer-events-none absolute -inset-x-10 -top-6 bottom-6 -z-0" style={{ background: `radial-gradient(55% 50% at 50% 45%, color-mix(in oklab, ${color} 30%, transparent), transparent 72%)` }} />
      <div className="relative z-[1]">{children}</div>
      {/* the light on the floor under it */}
      <div aria-hidden className="relative z-0 -mt-4 h-6 w-[70%] rounded-[50%] blur-md" style={{ background: `radial-gradient(closest-side, color-mix(in oklab, ${color} 55%, transparent), transparent)` }} />
      <div aria-hidden className="relative z-0 -mt-3 h-[3px] w-[62%] rounded-full" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)`, boxShadow: `0 0 16px 2px color-mix(in oklab, ${color} 55%, transparent)` }} />
    </div>
  );
}

/** A tappable row: icon, title, one line, and something on the right. */
export function StageRow({ icon, title, sub, right, onClick, color }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: (() => void) | undefined; color?: string | undefined }) {
  const inner = (
    <>
      {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-background/60 ring-1 ring-inset ring-border/70" style={color ? { color } : undefined}>{icon}</span>}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px] font-bold">{title}</span>
        {sub && <span className="block truncate text-[12px] text-muted-foreground">{sub}</span>}
      </span>
      {right}
    </>
  );
  return onClick
    ? <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-3 py-2.5">{inner}</button>
    : <div className="flex w-full items-center gap-3 px-3 py-2.5">{inner}</div>;
}
