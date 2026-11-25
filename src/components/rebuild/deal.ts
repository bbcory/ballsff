/**
 * Rebuild — a trade being built, carried in the URL (`deal` search param) so
 * "Trade for him" on any player card can open the trade screen with him in it.
 * Format: "<team>~<give tokens>~<get tokens>", tokens comma-separated:
 * a player id, or "pk:<season>:<round>:<original team>".
 */
import type { Asset, Offer } from "@/lib/rebuild/trade";

export interface Deal {
  to: number;
  give: Asset[];
  get: Asset[];
}

const tok = (a: Asset) => (a.kind === "player" ? a.id : `pk:${a.s}:${a.r}:${a.o}`);

function parseTok(t: string): Asset | null {
  if (!t) return null;
  if (t.startsWith("pk:")) {
    const [, s, r, o] = t.split(":").map(Number);
    if ([s, r, o].some((n) => n == null || !Number.isFinite(n))) return null;
    return { kind: "pick", s: s as number, r: r as number, o: o as number };
  }
  return { kind: "player", id: t };
}

export function encodeDeal(d: Deal): string {
  return `${d.to}~${d.give.map(tok).join(",")}~${d.get.map(tok).join(",")}`;
}

export function decodeDeal(s: string | undefined): Deal | null {
  if (!s) return null;
  const [to, give = "", get = ""] = s.split("~");
  const t = Number(to);
  if (!Number.isInteger(t) || t < 0) return null;
  const list = (x: string) => x.split(",").map(parseTok).filter((a): a is Asset => a != null);
  return { to: t, give: list(give), get: list(get) };
}

export const dealOffer = (me: number, d: Deal): Offer => ({ from: me, to: d.to, give: d.give, get: d.get });

export const sameAsset = (a: Asset, b: Asset) => tok(a) === tok(b);

export function toggleAsset(list: Asset[], a: Asset): Asset[] {
  return list.some((x) => sameAsset(x, a)) ? list.filter((x) => !sameAsset(x, a)) : [...list, a];
}
