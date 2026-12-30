/** What the two save checks share: a comparison that names what differs, one row a case, and the run's end. */
export interface Row {
  part: string;
  name: string;
  loads: string;
  kept: string;
  step: string;
  resume: string;
}
/** Where two things differ, by path (the first `most`). `grew`: something the second has and the first hasn't is not a difference. */
export function differs(a: unknown, b: unknown, grew = false, most = 6, path = "", out: string[] = []): string[] {
  if (out.length >= most || Object.is(a, b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
    const A = a as Record<string, unknown>, B = b as Record<string, unknown>;
    if (Array.isArray(a) && a.length !== (b as unknown[]).length && !grew) out.push(`${path}.length ${a.length} → ${(b as unknown[]).length}`);
    for (const k of new Set([...Object.keys(A), ...(grew ? [] : Object.keys(B))])) if (!(A[k] === undefined && B[k] === undefined)) differs(A[k], B[k], grew, most, `${path}.${k}`, out);
    return out;
  }
  out.push(`${path || "."} ${JSON.stringify(a)?.slice(0, 40)} → ${JSON.stringify(b)?.slice(0, 40)}`);
  return out;
}
export const same = (a: unknown, b: unknown, grew = false): string => {
  const d = differs(a, b, grew);
  return d.length ? `DIFFERS ${d.join("; ")}` : "ok";
};
export const failed = (e: unknown) => `FAIL ${String((e as Error)?.stack ?? e).split("\n").slice(0, 3).join(" / ").slice(0, 260)}`;
export function report(rows: Row[]) {
  for (const r of rows) console.log(`ROW ${r.part} | ${r.name} | ${r.loads} | ${r.kept} | ${r.step} | ${r.resume}`);
  const bad = rows.filter((r) => [r.loads, r.kept, r.step, r.resume].some((x) => x.startsWith("FAIL")));
  console.log(`${rows[0]?.part}: ${rows.length} saves, ${bad.length} with a failure, ${rows.filter((r) => [r.kept, r.resume].some((x) => x.startsWith("DIFFERS"))).length} with a difference`);
  process.exit(bad.length ? 1 : 0);
}
