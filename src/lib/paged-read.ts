/**
 * Supabase (PostgREST) answers at most 1,000 rows per request, however large .limit() is.
 * pageAll runs the same query in 1,000-row pages until a short page comes back. The query
 * must have a stable order (order by its key columns) or pages can overlap or skip rows.
 */
export async function pageAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  max = 50_000,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) break;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

/**
 * Same as awaiting `q.limit(max)`, but past Supabase's 1,000-row cap: runs the query in
 * 1,000-row pages until a short page or `max` rows. Returns { data, error } like a query.
 * Used everywhere a read asked for more than 1,000 rows (Dec 1, 2026 audit).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function pagedQuery<T = any>(q: any, max = 50_000): Promise<{ data: T[]; error: any }> {
  const rows: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const to = Math.min(from + 999, max - 1);
    const { data, error } = await q.range(from, to);
    if (error) return { data: rows, error: rows.length ? null : error };
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < to - from + 1) break;
  }
  return { data: rows, error: null };
}
