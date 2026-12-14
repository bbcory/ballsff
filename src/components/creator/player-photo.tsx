import { useState } from "react";
import { playerInitials, playerPhotoSources } from "@/lib/player-photo";
import type { LabPlayer } from "@/lib/lab";

export function PlayerPhoto({ player, className }: { player: LabPlayer; className: string }) {
  const sources = playerPhotoSources(player);
  return <Photo key={sources.join("|")} sources={sources} name={player.name} className={className} />;
}

function Photo({ sources, name, className }: { sources: string[]; name: string; className: string }) {
  const [index, setIndex] = useState(0);
  const src = sources[index];
  return <span className={`inline-flex items-center justify-center overflow-hidden text-muted-foreground ${className}`}>
    {src ? <img decoding="async" src={src} crossOrigin="anonymous" alt={name} className="h-full w-full object-contain" onError={() => setIndex((current) => current + 1)} /> : <span role="img" aria-label={`${name}, portrait unavailable`} className="font-display text-xl">{playerInitials(name)}</span>}
  </span>;
}