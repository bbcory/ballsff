/**
 * Shared look for matchup difficulty: 1 is easiest and green, 10 is hardest
 * and red. This direction is intentionally covered by matchup-grade tests.
 */
export function gradeTone(grade: number | null | undefined) {
  if (grade == null) return "border-border bg-surface-2 text-muted-foreground";
  if (grade <= 2) return "border-success/50 bg-success/20 text-success";
  if (grade <= 4) return "border-success/30 bg-success/10 text-success";
  if (grade <= 6) return "border-border bg-surface-2 text-muted-foreground";
  if (grade <= 8) return "border-warning/40 bg-warning/10 text-warning";
  return "border-destructive/40 bg-destructive/15 text-destructive";
}

export function gradeLabel(grade: number | null | undefined) {
  if (grade == null) return "No grade";
  if (grade <= 2) return "Easiest";
  if (grade <= 4) return "Favorable";
  if (grade <= 6) return "Neutral";
  if (grade <= 8) return "Tough";
  return "Avoid";
}
