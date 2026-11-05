/**
 * ESPN serves full-size headshots (hundreds of KB each) and 500px team logos.
 * For small list images, ask ESPN's image combiner for a thumbnail instead — a
 * long injury list, roster, box score or play-by-play then loads a fraction of
 * the bytes. Other URLs pass through. Callers keep the original URL as an
 * onError fallback (EspnImg does this for you).
 */
export function smallEspnImage(url: string | null | undefined, px: number): string {
  const src = (url ?? "").trim();
  const m = /^https?:\/\/a\.espncdn\.com(\/i\/(headshots|teamlogos)\/[^?#]+\.(?:png|jpg))(?:[?#].*)?$/i.exec(src);
  if (!m) return src;
  // Twice the display size for sharp phone screens.
  const w = Math.max(16, Math.round(px * 2));
  if (m[2]!.toLowerCase() === "teamlogos") {
    // Logos are square and transparent; keep them PNG-sized, no crop.
    return `https://a.espncdn.com/combiner/i?img=${m[1]}&w=${w}&h=${w}`;
  }
  // Headshots are 350×254; keep that shape so object-cover crops the same.
  const h = Math.round((w * 254) / 350);
  return `https://a.espncdn.com/combiner/i?img=${m[1]}&w=${w}&h=${h}&scale=crop&cquality=80`;
}
