import { EspnImg } from "@/components/espn-img";
import { useEffect, useState } from "react";
import type { SportKey } from "@/lib/sports-config";

/** ESPN's legacy archive retains portraits missing from retired athlete profiles. */
export function PlayerPortrait({ sport, id, headshot, name, size = 40 }: { sport: SportKey; id: string; headshot?: string | undefined; name: string; size?: number }) {
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [sport, id, headshot]);
  const folder = sport === "ncaam" || sport === "ncaaw" ? "mens-college-basketball" : sport === "ncaaf" ? "college-football" : sport;
  const sources = [...new Set([headshot, `https://a.espncdn.com/i/headshots/${folder}/players/65/${encodeURIComponent(id)}.jpg`, `https://a.espncdn.com/i/headshots/${folder}/players/full/${encodeURIComponent(id)}.png`].filter((src): src is string => Boolean(src)))];
  const src = sources[index];
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("");
  return <span style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 text-[11px] font-bold text-muted-foreground">
    {src ? <EspnImg src={src} px={size} alt={name} className="h-full w-full object-cover" onError={() => setIndex((current) => current + 1)} /> : initials}
  </span>;
}