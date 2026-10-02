import { cn } from "@/lib/utils";
import { tradeValueGrade } from "@/lib/trade-scale";

export function valueGradeTone(grade: number) {
  if (grade >= 80) return "border-success/40 bg-success/15 text-success";
  if (grade >= 60) return "border-warning/40 bg-warning/15 text-warning";
  if (grade >= 40) return "border-value-mid/40 bg-value-mid/15 text-value-mid";
  return "border-destructive/40 bg-destructive/15 text-destructive";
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