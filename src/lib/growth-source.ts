/**
 * Where sign-ups come from (Dec 10, 2026). Pure, tested in tests/growth-source.test.ts. Kept
 * apart from growth.ts so the link-tag reader that loads on every page does not pull in the Lab.
 */


/**
 * A link's source tag: `?src=reddit` on any link into the app. Short, lowercase, letters,
 * digits and dashes only, so it can be stored and shown as is. Anything else is ignored.
 */
export function cleanSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{1,23}$/.test(v) ? v : null;
}

export interface GrowthWeek { start: string; signups: number; bySource: { source: string; count: number }[] }

/** Monday (UTC) of the week a time falls in, as YYYY-MM-DD. */
export function weekStart(iso: string): string {
  const d = new Date(iso);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

/**
 * Sign-ups per week, newest first, split by where each person came from: a link's source tag,
 * "invite" for a friend's invite link, "unknown" for everyone else.
 */
export function growthWeeks(o: { signups: { userId: string; createdAt: string }[]; sources: Map<string, string>; invited: ReadonlySet<string>; now: number; weeks?: number }): GrowthWeek[] {
  const n = o.weeks ?? 8;
  const out: GrowthWeek[] = [];
  const first = weekStart(new Date(o.now).toISOString());
  for (let i = 0; i < n; i++) out.push({ start: new Date(Date.parse(first) - i * 7 * 86_400_000).toISOString().slice(0, 10), signups: 0, bySource: [] });
  const at = new Map(out.map((w) => [w.start, w] as const));
  const counts = new Map<string, Map<string, number>>();
  for (const s of o.signups) {
    const w = at.get(weekStart(s.createdAt));
    if (!w) continue;
    w.signups += 1;
    const source = o.sources.get(s.userId) ?? (o.invited.has(s.userId) ? "invite" : "unknown");
    const m = counts.get(w.start) ?? counts.set(w.start, new Map()).get(w.start)!;
    m.set(source, (m.get(source) ?? 0) + 1);
  }
  for (const w of out) w.bySource = [...(counts.get(w.start) ?? new Map<string, number>()).entries()].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count || a.source.localeCompare(b.source));
  return out;
}

