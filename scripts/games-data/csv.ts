/** Minimal CSV reader for the Games data build (quoted fields, commas, CRLF). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let field = "";
  let cur: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      cur.push(field);
      field = "";
    } else if (ch === "\n") {
      cur.push(field.endsWith("\r") ? field.slice(0, -1) : field);
      rows.push(cur);
      cur = [];
      field = "";
    } else field += ch;
  }
  if (field.length || cur.length) {
    cur.push(field);
    rows.push(cur);
  }
  const head = rows.shift() ?? [];
  return rows
    .filter((r) => r.length > 1)
    .map((r) => {
      const o: Record<string, string> = {};
      head.forEach((h, k) => {
        o[h] = r[k] ?? "";
      });
      return o;
    });
}

export const num = (v: string | undefined): number => {
  if (v === undefined || v === "" || v === "NA" || v === "--") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
