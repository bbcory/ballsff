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
