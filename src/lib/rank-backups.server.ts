/** Last few versions of the master NFL board, kept before anything overwrites it. */
export const BACKUP_KEY = "rank_board_backups";
const KEEP = 10;

export interface BoardBackup {
  at: string;
  reason: string;
  players: { player_id: string; note: string }[];
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function readBackups(): Promise<BoardBackup[]> {
  const conn = await admin();
  const { data } = await conn.from("site_settings").select("value").eq("key", BACKUP_KEY).maybeSingle();
  return Array.isArray(data?.value) ? (data.value as BoardBackup[]) : [];
}

/** Copy the live board into the backup list. Never throws. */
export async function backupCurrentBoard(reason: string) {
  try {
    const conn = await admin();
    const { data } = await conn.from("ranking_board_entries").select("player_id, note, overall_rank").order("overall_rank");
    const players = ((data ?? []) as { player_id: string; note: string | null }[]).map((r) => ({ player_id: r.player_id, note: r.note ?? "" }));
    if (!players.length) return;
    const list = await readBackups();
    const last = list[0];
    if (last && last.players.map((p) => p.player_id).join() === players.map((p) => p.player_id).join()) return;
    const next = [{ at: new Date().toISOString(), reason, players }, ...list].slice(0, KEEP);
    await conn.from("site_settings").upsert({ key: BACKUP_KEY, value: next, updated_at: new Date().toISOString() }, { onConflict: "key" });
  } catch {
    /* backups are best-effort */
  }
}
