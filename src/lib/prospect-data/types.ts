/** A draft board fetched outside the app's servers (scripts/prospect-board/fetch.mjs). */
export interface BoardFileRow { espnId: string; name: string; position: string; school: string; rank: number; info: Record<string, unknown> }
export interface BoardFile { sport: string; year: number; fetchedAt: string; rows: BoardFileRow[] }
/** [college athlete id, name, position, school, class, height in, weight lb] */
export type RosterRow = [string, string, string, string, string, number, number];
export interface RosterFile { fetchedAt: string; rows: RosterRow[] }
/** [year, pick, round, name, position, school, height in, weight lb, college athlete id, pre-draft grade, pre-draft overall rank, college seasons, last college season by category, outcome] */
export type PastRow = [number, number, number, string, string, string, number, number, string, number, number, number, Record<string, string[]>, [number, number, number, number, number, number] | null];
export interface PastFile { fetchedAt: string; labels: Record<string, string[]>; rows: PastRow[] }
