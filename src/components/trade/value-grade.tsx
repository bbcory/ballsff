import { cn } from "@/lib/utils";
import { tradeValueGrade } from "@/lib/trade-scale";

export function valueGradeTone(grade: number) {
  if (grade >= 90) return "border-success/50 bg-success/20 text-success";
  if (grade >= 80) return "border-primary/40 bg-primary/15 text-primary";
  if (grade >= 68) return "border-warning/40 bg-warning/15 text-warning";
  if (grade >= 55) return "border-value-mid/40 bg-value-mid/15 text-value-mid";
  if (grade >= 35) return "border-border bg-surface-2 text-muted-foreground";
  return "border-destructive/25 bg-destructive/10 text-destructive/80";
}

export function ValueGrade({ value, maxValue, compact = false }: { value: number; maxValue?: number; compact?: boolean }) {
  const grade = tradeValueGrade(value, maxValue);
  return (
    <span className="inline-flex shrink-0 flex-col items-end">
      <span className={cn("num inline-flex items-center justify-center rounded-md border font-black", compact ? "h-7 min-w-8 px-1.5 text-xs" : "h-8 min-w-9 px-2 text-sm", valueGradeTone(grade))}>
        {grade}
      </span>
      <span className="mt-0.5 text-[8px] font-bold uppercase text-muted-foreground">Value Grade</span>
    </span>
  );
}