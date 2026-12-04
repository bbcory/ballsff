/** A draft board fetched outside the app's servers (scripts/prospect-board/fetch.mjs). */
export interface BoardFileRow { espnId: string; name: string; position: string; school: string; rank: number; info: Record<string, unknown> }
export interface BoardFile { sport: string; year: number; fetchedAt: string; rows: BoardFileRow[] }
