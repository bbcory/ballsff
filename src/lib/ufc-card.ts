/**
 * UFC fight-card segments from ESPN's fightcenter feed: which bouts are on
 * the Main card, Prelims and Early prelims, when each segment starts and
 * where it airs. Pure; the card falls back to a position guess when the
 * fightcenter feed is missing.
 */

export type UfcSegmentLabel = "Main event" | "Main card" | "Prelims" | "Early prelims";

export interface UfcSegment {
  label: Exclude<UfcSegmentLabel, "Main event">;
  start: string;
  broadcast: string;
  fightIds: string[];
}

/** "MAIN CARD", "main", "Prelims1", "Early Prelims", "prelims2" → a fixed label. */
export function segmentLabel(name: string, key = ""): UfcSegment["label"] | null {
  const s = `${name} ${key}`.toLowerCase();
  if (/early/.test(s) || /prelims?\s*2\b|prelims2/.test(s)) return "Early prelims";
  if (/prelim/.test(s)) return "Prelims";
  if (/main/.test(s)) return "Main card";
  return null;
}

// Provider JSON is untyped; parsing below is defensive.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;

/**
 * Fightcenter `cards` (an array or an object keyed main/prelims1/prelims2)
 * → ordered segments, Main card first. Unknown shapes return [].
 */
export function parseFightcenterSegments(d: unknown): UfcSegment[] {
  const root = (d ?? {}) as J;
  const raw = root.cards;
  if (!raw) return [];
  const entries: Array<[string, J]> = Array.isArray(raw) ? raw.map((c: J, i: number) => [String(c?.id ?? i), c]) : Object.entries(raw as J);
  const out: UfcSegment[] = [];
  for (const [key, card] of entries) {
    if (!card || typeof card !== "object") continue;
    const label = segmentLabel(String(card.headline ?? card.name ?? card.displayName ?? card.title ?? ""), key);
    if (!label) continue;
    const comps = (card.competitions ?? []) as J[];
    const ids = comps.map((c) => String(c?.id ?? "")).filter(Boolean);
    const start = String(card.startDate ?? card.date ?? comps.map((c) => c?.date ?? c?.startDate).filter(Boolean).sort()[0] ?? "");
    const broadcast = String(
      card.broadcast ?? card.broadcasts?.[0]?.media?.shortName ?? card.broadcasts?.[0]?.names?.[0] ?? card.broadcasts?.[0]?.name ?? "",
    );
    const existing = out.find((s) => s.label === label);
    if (existing) {
      existing.fightIds.push(...ids);
      if (!existing.start || (start && start < existing.start)) existing.start = start;
      continue;
    }
    out.push({ label, start, broadcast, fightIds: ids });
  }
  const order = { "Main card": 0, Prelims: 1, "Early prelims": 2 } as const;
  return out.sort((a, b) => order[a.label] - order[b.label]);
}

/**
 * Segment for each bout, given fights in main-event-first order. Uses the
 * fightcenter assignment when it covers the bout; otherwise the old guess
 * (1 main event, 4 main card, 4 prelims, rest early prelims).
 */
export function assignSegments(fightIds: string[], segments: UfcSegment[]): Map<string, UfcSegmentLabel> {
  const out = new Map<string, UfcSegmentLabel>();
  const known = new Map<string, UfcSegment["label"]>();
  for (const s of segments) for (const id of s.fightIds) known.set(id, s.label);
  fightIds.forEach((id, index) => {
    if (index === 0) out.set(id, "Main event");
    else if (known.has(id)) out.set(id, known.get(id)!);
    else out.set(id, index < 5 ? "Main card" : index < 9 ? "Prelims" : "Early prelims");
  });
  return out;
}

/** The next segment yet to start, for the card countdown. */
export function nextSegment(segments: UfcSegment[], now = Date.now()): UfcSegment | null {
  return [...segments]
    .filter((s) => s.start && new Date(s.start).getTime() > now)
    .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null;
}
