import type { UfcDivision } from "./ufc-types";

const divisions = [
  ["Strawweight", "poids paille"],
  ["Flyweight", "poids mouche"],
  ["Bantamweight", "poids coq"],
  ["Featherweight", "poids plume"],
  ["Lightweight", "poids legers"],
  ["Welterweight", "poids mi moyens"],
  ["Middleweight", "poids moyens"],
  ["Light Heavyweight", "poids mi lourds"],
  ["Heavyweight", "poids lourds"],
] as const;

const normalize = (raw: string) => raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[’']/g, "").replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();

/** Canonical division identity, not translated fighter names or guessed weights. */
export function ufcDivisionInfo(raw: string) {
  const text = normalize(raw);
  const women = /\bwomen|\bfeminin|^w\s/.test(text);
  const p4p = /pound\s+for\s+pound|livre\s+pour\s+livre/.test(text);
  const cleaned = text.replace(/\([^)]*\)/g, "").replace(/\b(?:womens?|mens?|feminins?|w)\b/g, "")
    .replace(/\b(?:division|rankings|champions)\b/g, "").replace(/\s+/g, " ").trim();
  const match = divisions.find(([name, french]) => cleaned === normalize(name) || cleaned === french);
  const base = p4p ? "Pound for Pound" : match?.[0];
  if (!base) return null;
  return {
    women, p4p, base,
    key: `${women ? "w" : "m"}-${base.toLowerCase().replace(/\s+/g, "-")}`,
    title: `${women ? "Women's " : ""}${base}`,
    limit: raw.match(/up to (\d+)/i)?.[1] ?? "",
  };
}

export function ufcWeightClass(raw: string): string {
  return ufcDivisionInfo(raw)?.title ?? raw;
}

/** Repairs older localized snapshots on read, including gender and P4P identity. */
export function canonicalUfcDivisions(rows: UfcDivision[]): UfcDivision[] {
  return rows.flatMap(row => {
    const info = ufcDivisionInfo(row.title);
    if (!info) return [];
    return [{ ...row, key: info.key, title: info.title, short: info.base,
      gender: info.women ? "women" as const : "men" as const, p4p: info.p4p,
      limit: row.limit || info.limit }];
  });
}