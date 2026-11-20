/**
 * Board order kept with the app, for when the server can't read the provider's
 * prospect feed (Nov 20, 2026: the 2027 NFL list loaded from outside but was
 * refused from the server, so the saved board, still in the old position-rank
 * order, could never be re-imported and no mock could be built).
 *
 * Each list is the provider's own overall board order, by prospect id (never
 * names): position 0 is the No. 1 overall prospect. Checked by hand at ranks
 * 1–7, 9–16, 30, 40 and 50 on the date below. It only re-orders prospects that
 * are already saved; names, schools and details stay as imported.
 */
export const PROSPECT_ORDER: Record<string, { asOf: string; ids: string[] }> = {
  "nfl:2027": {
    asOf: "2026-11-20",
    ids: "4582818,4582819,4582822,4582820,4582828,4582835,4582825,4582830,4582836,4582821,4582823,4582832,4582839,4582868,4582869,4582871,4582874,4582831,4582844,4582838,4582842,4582870,4582864,4582853,4582875,4582840,4582824,4582827,4582850,4582876,4582841,4582855,4582829,4582860,4582826,4582847,4582877,4582848,4582856,4582837,4582863,4582878,4582866,4582833,4582872,4582851,4582879,4582873,4582865,4582880".split(","),
  },
};

/**
 * Put saved board rows into the seeded order. Rows the seed doesn't know keep
 * their old relative order after the seeded ones. Returns null when there is no
 * seed for this class or it matches too few rows to trust.
 */
export function seededOrder<T extends { espn_id: string | null; rank: number }>(sport: string, year: number, rows: T[]): T[] | null {
  const seed = PROSPECT_ORDER[`${sport}:${year}`];
  if (!seed) return null;
  const at = new Map(seed.ids.map((id, i) => [id, i]));
  const known = rows.filter((r) => r.espn_id != null && at.has(r.espn_id));
  if (known.length < 20 || known.length < rows.length * 0.6) return null;
  const rest = rows.filter((r) => r.espn_id == null || !at.has(r.espn_id)).sort((a, b) => a.rank - b.rank);
  return [...known.sort((a, b) => at.get(a.espn_id!)! - at.get(b.espn_id!)!), ...rest];
}
