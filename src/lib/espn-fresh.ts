/**
 * Pure rules for the ESPN fresh-copy test (I/O in espn-fresh.server.ts).
 * A sample compares one normal read and one fresh read of the same URL taken
 * at the same moment, by how many plays each one holds.
 */

export type FreshEndpoint = "summary" | "core";

export interface FreshTally {
  samples: number;
  /** Fresh copy held more plays than the normal one. */
  fresher: number;
  same: number;
  /** Fresh copy held fewer plays (normal one was ahead). */
  staler: number;
  /** Fresh read failed while the normal one worked — ESPN refusing the parameter. */
  failed: number;
  /** Plays the fresh copy was ahead by, summed over "fresher" samples. */
  extraPlays: number;
}

export interface FreshTest {
  since: string;
  last: string | null;
  summary: FreshTally;
  core: FreshTally;
}

export type FreshSample = "fresher" | "same" | "staler" | "failed";

const emptyTally = (): FreshTally => ({ samples: 0, fresher: 0, same: 0, staler: 0, failed: 0, extraPlays: 0 });

export function emptyFreshTest(since: string): FreshTest {
  return { since, last: null, summary: emptyTally(), core: emptyTally() };
}

/** Add a never-repeated `_` parameter (ESPN ignores it), keeping everything else. */
export function addFresh(url: string, now = Date.now(), salt = Math.random()) {
  const u = new URL(url);
  u.searchParams.set("_", `${now.toString(36)}${Math.floor(salt * 1e6).toString(36)}`);
  return u.toString();
}

/** Outcome of one side-by-side read; null when the normal read failed (no comparison). */
export function compareSample(plain: number | null, fresh: number | null): { kind: FreshSample; extra: number } | null {
  if (plain === null) return null;
  if (fresh === null) return { kind: "failed", extra: 0 };
  if (fresh > plain) return { kind: "fresher", extra: fresh - plain };
  if (fresh < plain) return { kind: "staler", extra: 0 };
  return { kind: "same", extra: 0 };
}

export function recordSample(test: FreshTest, endpoint: FreshEndpoint, sample: { kind: FreshSample; extra: number }, at: string): FreshTest {
  const prev = test[endpoint] ?? emptyTally();
  const tally: FreshTally = {
    ...prev,
    samples: prev.samples + 1,
    [sample.kind]: prev[sample.kind] + 1,
    extraPlays: prev.extraPlays + sample.extra,
  };
  return { ...test, last: at, [endpoint]: tally };
}

export type FreshVerdict = "too-early" | "turn-on" | "no-gain" | "refused";

/**
 * Plain-language call for Site Admin. Needs 40 samples on an endpoint. "Turn
 * on" when the fresh copy was ahead in at least 1 in 10 samples, never refused
 * and not behind more often than ahead.
 */
export function freshVerdict(t: FreshTally): FreshVerdict {
  if (t.samples < 40) return "too-early";
  if (t.failed > t.samples * 0.02) return "refused";
  if (t.fresher >= t.samples * 0.1 && t.fresher > t.staler) return "turn-on";
  return "no-gain";
}

/** Plays counted the same way the play sync reads them. */
export function summaryPlayCount(json: unknown) {
  const j = json as { plays?: unknown[]; drives?: { previous?: Array<{ plays?: unknown[] }>; current?: { plays?: unknown[] } } };
  const drives = [...(j.drives?.previous ?? []), ...(j.drives?.current ? [j.drives.current] : [])];
  return (j.plays?.length ?? 0) + drives.reduce((n, d) => n + (d.plays?.length ?? 0), 0);
}

export function corePlayCount(json: unknown) {
  const j = json as { items?: unknown[]; count?: number };
  return typeof j.count === "number" ? j.count : (j.items?.length ?? 0);
}
