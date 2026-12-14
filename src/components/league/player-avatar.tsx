import { useState } from "react";

import { smallEspnImage } from "@/lib/espn-image";

const HEADSHOT = "https://a.espncdn.com/i/headshots/nfl/players/full";
const TEAM_LOGO = "https://a.espncdn.com/i/teamlogos/nfl/500/scoreboard";

/** Official ESPN headshot (or team logo for a D/ST), falling back to initials. */
export function PlayerAvatar({
  playerId,
  headshot,
  name,
  position,
  proTeam,
  size = 36,
}: {
  playerId?: number | string | null | undefined;
  headshot?: string | null | undefined;
  name: string;
  position?: string | undefined;
  proTeam?: string | undefined;
  size?: number | undefined;
}) {
  const isDst = (position ?? "").toUpperCase().includes("D");
  const src = headshot || (isDst && proTeam
      ? `${TEAM_LOGO}/${proTeam.toLowerCase()}.png`
      : typeof playerId === "number"
        ? `${HEADSHOT}/${playerId}.png`
        : null);

  // Thumbnail-sized ESPN headshot first; the full image if the thumbnail fails, then initials.
  const [attempt, setAttempt] = useState(0);
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <span
      data-headshot
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 text-[10px] font-bold text-muted-foreground"
      style={{ width: size, height: size }}
    >
      {src && attempt < 2 ? (
        <img
          src={attempt === 0 ? smallEspnImage(src, size) : src}
          alt={name}
          loading="lazy"
          decoding="async"
          width={size}
          height={size}
          className="h-full w-full object-cover"
          onError={() => setAttempt((a) => a + 1)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function NflTeamLogo({ abbrev, size = 20 }: { abbrev: string; size?: number }) {
  if (!abbrev) return null;
  return (
    <img decoding="async"
      src={`${TEAM_LOGO}/${abbrev.toLowerCase()}.png`}
      alt={abbrev}
      loading="lazy"
      width={size}
      height={size}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}
