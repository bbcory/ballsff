/** Small shared pieces for the Prospects screens. */
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

import { cn } from "@/lib/utils";

export function Trend({ n }: { n: number | null }) {
  if (!n) return null;
  return n > 0
    ? <span className="inline-flex items-center text-[11px] font-bold text-success"><ArrowUp className="h-3 w-3" />{n}</span>
    : <span className="inline-flex items-center text-[11px] font-bold text-destructive"><ArrowDown className="h-3 w-3" />{-n}</span>;
}
export const when = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""; };

export function Problem({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : "Couldn't load this.";
  return <p className="panel p-4 text-sm text-muted-foreground">{/admin only/i.test(msg) ? "Prospects isn't open yet. It is being built and tested first." : msg}</p>;
}

const LETTER_TONE = (l: string) => (l.startsWith("A") ? "border-success/60 bg-success/15 text-success" : l.startsWith("B") ? "border-primary/50 bg-primary/10 text-primary" : l.startsWith("C") ? "border-border bg-surface-2 text-foreground" : "border-border bg-surface-2 text-muted-foreground");
export function GradeBadge({ letter, className }: { letter: string; className?: string }) {
  return <span className={cn("grid shrink-0 place-items-center rounded-lg border font-display leading-none", LETTER_TONE(letter), className)}>{letter}</span>;
}
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel p-3"><p className="mb-2 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{title}</p>{children}</section>;
}
