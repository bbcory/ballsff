/**
 * Admin retention math (pure): weekly sign-up cohorts and how many came back,
 * daily active people, stickiness, and what people who stuck around did in
 * their first 3 days compared with people who didn't.
 */

const DAY = 86_400_000;

export interface ProfileLite { user_id: string; created_at: string | null; last_seen_at: string | null }
export interface EventLite { user_id: string; created_at: string; feature: string }

/** Monday 00:00 UTC of the week containing t. */
function weekStart(t: number) {
  const d = new Date(t);
  const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}

export function cohortTable(profiles: ProfileLite[], now = Date.now(), weeks = 8) {
  const thisWeek = weekStart(now);
  const rows: { week: string; signups: number; d1: number | null; d7: number | null; d30: number | null }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = thisWeek - i * 7 * DAY, end = start + 7 * DAY;
    const cohort = profiles.filter((p) => { const t = p.created_at ? Date.parse(p.created_at) : NaN; return t >= start && t < end; });
    const rate = (n: number) => {
      const eligible = cohort.filter((p) => now - Date.parse(p.created_at!) >= n * DAY);
      if (!eligible.length) return null;
      const back = eligible.filter((p) => p.last_seen_at && Date.parse(p.last_seen_at) - Date.parse(p.created_at!) >= n * DAY).length;
      return Math.round((back / eligible.length) * 100);
    };
    rows.push({ week: new Date(start).toISOString().slice(5, 10), signups: cohort.length, d1: rate(1), d7: rate(7), d30: rate(30) });
  }
  return rows;
}

export function dailyActive(events: EventLite[], now = Date.now(), days = 30) {
  const byDay = new Map<string, Set<string>>();
  for (const e of events) {
    const k = e.created_at.slice(0, 10);
    (byDay.get(k) ?? byDay.set(k, new Set()).get(k)!).add(e.user_id);
  }
  const out: { day: string; users: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = new Date(now - i * DAY).toISOString().slice(0, 10);
    out.push({ day: k, users: byDay.get(k)?.size ?? 0 });
  }
  const last7 = new Set(events.filter((e) => now - Date.parse(e.created_at) < 7 * DAY).map((e) => e.user_id)).size;
  const last30 = new Set(events.filter((e) => now - Date.parse(e.created_at) < 30 * DAY).map((e) => e.user_id)).size;
  const avgDau = out.reduce((a, d) => a + d.users, 0) / Math.max(1, out.length);
  return { days: out, wau: last7, mau: last30, stickiness: last30 ? Math.round((avgDau / last30) * 100) : 0 };
}

/**
 * Among people who signed up 8–30 days ago: share of returners vs drop-offs who
 * used each feature in their first 3 days. Big gaps hint at what makes people stay.
 */
export function firstDaysFeatures(events: EventLite[], profiles: ProfileLite[], now = Date.now()) {
  const cohort = profiles.filter((p) => { const t = p.created_at ? Date.parse(p.created_at) : NaN; return now - t >= 8 * DAY && now - t <= 30 * DAY; });
  const stayed = new Set(cohort.filter((p) => p.last_seen_at && Date.parse(p.last_seen_at) - Date.parse(p.created_at!) >= 7 * DAY).map((p) => p.user_id));
  const joined = new Map(cohort.map((p) => [p.user_id, Date.parse(p.created_at!)]));
  const used = new Map<string, { stayed: Set<string>; left: Set<string> }>();
  for (const e of events) {
    const j = joined.get(e.user_id);
    if (j === undefined) continue;
    if (Date.parse(e.created_at) - j > 3 * DAY) continue;
    const u = used.get(e.feature) ?? { stayed: new Set(), left: new Set() };
    (stayed.has(e.user_id) ? u.stayed : u.left).add(e.user_id);
    used.set(e.feature, u);
  }
  const nStay = stayed.size, nLeft = cohort.length - stayed.size;
  return {
    cohort: cohort.length, stayed: nStay, left: nLeft,
    features: [...used.entries()].map(([feature, u]) => ({
      feature,
      stayedPct: nStay ? Math.round((u.stayed.size / nStay) * 100) : 0,
      leftPct: nLeft ? Math.round((u.left.size / nLeft) * 100) : 0,
    })).map((f) => ({ ...f, gap: f.stayedPct - f.leftPct })).sort((a, b) => b.gap - a.gap).slice(0, 12),
  };
}
