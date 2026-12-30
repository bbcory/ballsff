import { arcadeOn } from "./arcade";

/** "2026-12-22" as a person says it: "Dec 22, 2026". Anything that isn't a date comes back as it was. */
export function dayWords(iso: string): string {
  if (!arcadeOn() || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
