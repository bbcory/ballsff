/**
 * Shared look for the 1-10 matchup grade: 10 is the softest defense against
 * that position (great matchup, bright green), 1 is the toughest (red).
 */
export function gradeTone(grade: number | null | undefined) {
  if (grade == null) return "border-border bg-surface-2 text-muted-foreground";
  if (grade >= 9) return "border-success/50 bg-success/20 text-success";
  if (grade >= 7) return "border-success/30 bg-success/10 text-success";
  if (grade >= 5) return "border-border bg-surface-2 text-muted-foreground";
  if (grade >= 3) return "border-warning/40 bg-warning/10 text-warning";
  return "border-destructive/40 bg-destructive/15 text-destructive";
}

export function gradeLabel(grade: number | null | undefined) {
  if (grade == null) return "No grade";
  if (grade >= 9) return "Elite";
  if (grade >= 7) return "Good";
  if (grade >= 5) return "Neutral";
  if (grade >= 3) return "Tough";
  return "Avoid";
}
