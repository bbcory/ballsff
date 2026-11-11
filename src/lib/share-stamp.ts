/** Lab screenshot stamp (pure, tested in tests/lab-compare.test.ts). */

/** "BB Sports Lab · Week 11 · PPR · Nov 11" — what the screenshot was built on. */
export function shareStamp({ week, scoring, date }: { week: number | null; scoring: string | null; date: Date }) {
  const day = date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
  return ["BB Sports Lab", week ? `Week ${week}` : null, scoring, day].filter(Boolean).join(" · ");
}
