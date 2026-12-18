/** One waiver claim as Admin → Waiver claims shows it (admin-claims.server.ts). */
export type AdminClaim = {
  id: string;
  leagueId: string;
  leagueName: string;
  teamId: string;
  teamName: string;
  manager: string | null;
  playerId: string;
  playerName: string;
  playerPos: string | null;
  playerTeam: string | null;
  dropName: string | null;
  bid: number | null;
  rank: number | null;
  status: string;
  note: string | null;
  createdAt: string;
  processedAt: string | null;
  clearsAt: string | null;
};
