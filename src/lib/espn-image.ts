/**
 * ESPN serves full-size headshots (hundreds of KB each). For small list
 * avatars, ask ESPN's image combiner for a thumbnail instead — a long injury
 * list or roster then loads a fraction of the bytes. Other URLs pass through.
 * Callers keep the original URL as an onError fallback.
 */
export function smallEspnImage(url: string | null | undefined, px: number): string {
  const src = (url ?? "").trim();
  const m = /^https?:\/\/a\.espncdn\.com(\/i\/headshots\/[^?#]+\.(?:png|jpg))(?:[?#].*)?$/i.exec(src);
  if (!m) return src;
  // Headshots are 350×254; keep that shape so object-cover crops the same.
  const w = Math.max(16, Math.round(px * 2));
  const h = Math.round((w * 254) / 350);
  return `https://a.espncdn.com/combiner/i?img=${m[1]}&w=${w}&h=${h}&scale=crop&cquality=80`;
}
