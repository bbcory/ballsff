/**
 * Head-to-head tiebreak for any number of tied teams. Comparing teams two at a
 * time inside a sort gives an inconsistent order once three or more teams are
 * tied (A beat B, B beat C, C beat A). Instead, each tied team gets one number:
 * its winning percentage in games against the other tied teams only.
 */
export function headToHeadPct(
  groupIds: string[],
  winsOver: (team: string, opponent: string) => number,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of groupIds) {
    let wins = 0;
    let games = 0;
    for (const other of groupIds) {
      if (other === id) continue;
      const w = winsOver(id, other);
      const l = winsOver(other, id);
      wins += w;
      games += w + l;
    }
    out.set(id, games === 0 ? 0.5 : wins / games);
  }
  return out;
}
