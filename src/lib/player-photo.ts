/** Resolve NFL portraits by provider identity, never by internal UUID or name. */
export function playerPhotoSources(player: { espnId?: string | null; headshot?: string | null; pos?: string; team?: string }): string[] {
  const id = player.espnId?.trim();
  const defense = player.pos === "DEF" || player.pos === "DST";
  return [...new Set([
    defense && player.team ? `https://a.espncdn.com/i/teamlogos/nfl/500/${player.team.toLowerCase()}.png` : null,
    !defense && id && /^\d+$/.test(id) ? `https://a.espncdn.com/i/headshots/nfl/players/full/${id}.png` : null,
    player.headshot,
    !defense && id && /^\d+$/.test(id) ? `https://a.espncdn.com/i/headshots/nfl/players/65/${id}.jpg` : null,
  ].filter((url): url is string => Boolean(url)))];
}

export function playerInitials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}