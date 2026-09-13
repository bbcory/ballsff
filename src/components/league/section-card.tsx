import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Weight = "hero" | "standard" | "quiet";

const WEIGHT: Record<Weight, string> = {
  hero: "panel shadow-[var(--shadow-glow)]",
  standard: "panel",
  quiet: "rounded-xl border border-border bg-surface/60",
};

/**
 * One card shell for every home/section block, in three visual weights.
 * Collapsible cards keep the phone screen short without hiding features.
 */
export function SectionCard({
  title,
  eyebrow,
  icon: Icon,
  action,
  weight = "standard",
  collapsible = false,
  defaultOpen = true,
  children,
  className = "",
}: {
  title: string;
  eyebrow?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  weight?: Weight;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const body = (
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
      )}
      <h2 className="flex items-center gap-2 text-lg uppercase tracking-tight">
        {Icon && <Icon className="h-4 w-4 shrink-0 text-primary" />}
        {title}
      </h2>
    </div>
  );

  return (
    <section className={`${WEIGHT[weight]} mb-4 ${className}`}>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        {collapsible ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
          >
            {body}
            <ChevronDown className={`ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        ) : (
          body
        )}
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {(!collapsible || open) && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}
