/** The server's side of career/admin.ts. Every caller has been checked already; the tables may not be there yet. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { BuildCopy, Op } from "./admin";

// The generated types learn of the tables when the migration runs.
const db = () => supabaseAdmin as unknown as { from: (t: string) => any };

export interface Person {
  userId: string;
  name: string;
  username: string;
  careers: number;
  last: string;
}
export interface LogRow {
  id: string;
  summary: string;
  created_at: string;
  applied_at: string | null;
  undone_at: string | null;
  undoes: string | null;
}

/** No such table: the database step hasn't been done. Anything else is a real failure. */
export const notThere = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache/i.test(e.message ?? ""));
const check = <T>(r: { data: T; error: { code?: string; message: string } | null }): T => {
  if (r.error) throw new Error(notThere(r.error) ? "The database step for career admin isn't done yet." : r.error.message);
  return r.data;
};

export async function findPeople(q: string): Promise<Person[]> {
  const rows = check<{ user_id: string; updated_at: string }[]>(await db().from("career_builds").select("user_id, updated_at").order("updated_at", { ascending: false }).limit(2000));
  const by = new Map<string, { careers: number; last: string }>();
  for (const r of rows) {
    const had = by.get(r.user_id);
    if (had) had.careers++;
    else by.set(r.user_id, { careers: 1, last: r.updated_at });
  }
  if (!by.size) return [];
  const people = check<{ id: string; display_name: string | null; username: string | null }[]>(await db().from("profiles").select("id, display_name, username").in("id", [...by.keys()]));
  const want = q.trim().toLowerCase();
  return people
    .map((p) => ({ userId: p.id, name: p.display_name ?? "", username: p.username ?? "", ...by.get(p.id)! }))
    .filter((p) => !want || `${p.name} ${p.username}`.toLowerCase().includes(want))
    .sort((a, b) => b.last.localeCompare(a.last))
    .slice(0, 50);
}

export async function buildsOf(userId: string): Promise<BuildCopy[]> {
  const rows = check<{ build: BuildCopy }[]>(await db().from("career_builds").select("build").eq("user_id", userId).order("updated_at", { ascending: false }));
  return rows.map((r) => r.build);
}

export async function logOf(userId: string, careerId: string): Promise<LogRow[]> {
  return check<LogRow[]>(await db().from("career_admin_actions").select("id, summary, created_at, applied_at, undone_at, undoes").eq("user_id", userId).eq("career_id", careerId).order("created_at", { ascending: false }).limit(100));
}

export async function send(adminId: string, a: { userId: string; sport: string; slot: number; careerId: string; summary: string; ops: Op[] }): Promise<void> {
  // Only to a career there is a copy of.
  const have = check<{ career_id: string } | null>(await db().from("career_builds").select("career_id").eq("user_id", a.userId).eq("sport", a.sport).eq("slot", a.slot).maybeSingle());
  if (have?.career_id !== a.careerId) throw new Error("That career isn't there any more.");
  check(await db().from("career_admin_actions").insert({ user_id: a.userId, sport: a.sport, slot: a.slot, career_id: a.careerId, summary: a.summary, ops: a.ops, admin_id: adminId }));
}

type Sent = { user_id: string; sport: string; slot: number; career_id: string; summary: string };
async function opposite(adminId: string, row: Sent, ops: Op[], id: string) {
  check(await db().from("career_admin_actions").insert({ user_id: row.user_id, sport: row.sport, slot: row.slot, career_id: row.career_id, summary: `Undo: ${row.summary}`.slice(0, 200), ops, admin_id: adminId, undoes: id }));
}

/** Not picked up yet: it is called off. In already: the opposite is sent (by ack() if the phone's word is still on its way). */
export async function undo(adminId: string, id: string): Promise<void> {
  const row = check<(Sent & { undoes: string | null }) | null>(await db().from("career_admin_actions").select("user_id, sport, slot, career_id, summary, undoes").eq("id", id).maybeSingle());
  if (!row || row.undoes) throw new Error("That can't be undone.");
  // Claimed first, so two taps can't send two opposites; what it says is what is true at that moment.
  const claimed = check<{ applied_at: string | null; undo_ops: Op[] | null }[]>(await db().from("career_admin_actions").update({ undone_at: new Date().toISOString() }).eq("id", id).is("undone_at", null).select("applied_at, undo_ops"));
  if (claimed[0]?.applied_at) await opposite(adminId, row, claimed[0].undo_ops ?? [], id);
}

/** The changes waiting for one person's career, oldest first. A called-off one never goes out. */
export async function waiting(userId: string, careerId: string): Promise<{ id: string; ops: Op[] }[]> {
  const r = await db().from("career_admin_actions").select("id, ops, undone_at, undoes").eq("user_id", userId).eq("career_id", careerId).is("applied_at", null).order("created_at").limit(20);
  if (notThere(r.error)) return [];
  return check<{ id: string; ops: Op[]; undone_at: string | null; undoes: string | null }[]>(r)
    .filter((x) => !x.undone_at || x.undoes)
    .map(({ id, ops }) => ({ id, ops }));
}

export async function ack(userId: string, a: { id: string; undo: Op[]; before: unknown; after: unknown }): Promise<void> {
  const rows = check<(Sent & { id?: string; admin_id: string; undone_at: string | null; undoes: string | null })[]>(
    await db().from("career_admin_actions").update({ applied_at: new Date().toISOString(), undo_ops: a.undo, before: a.before, after: a.after }).eq("id", a.id).eq("user_id", userId).is("applied_at", null).select("user_id, sport, slot, career_id, summary, admin_id, undone_at, undoes"),
  );
  const row = rows[0];
  // Undone while the phone's word was on its way: the change is in, so the opposite goes now.
  if (row?.undone_at && !row.undoes) await opposite(row.admin_id, row, a.undo, a.id);
}

export async function dropBuild(userId: string, c: { sport: string; slot: number; careerId: string }): Promise<void> {
  const r = await db().from("career_builds").delete().eq("user_id", userId).eq("sport", c.sport).eq("slot", c.slot).eq("career_id", c.careerId);
  if (!notThere(r.error)) check(r);
}

/** The owner's own copy. Quiet when the table isn't there. */
export async function keepBuild(userId: string, b: BuildCopy): Promise<void> {
  const r = await db().from("career_builds").upsert({ user_id: userId, sport: b.sport, slot: b.slot, career_id: b.careerId, build: b, updated_at: new Date().toISOString() }, { onConflict: "user_id,sport,slot" });
  if (!notThere(r.error)) check(r);
}

/** Every admin call comes through here: the database says who is one, never the page. */
export async function mustBeAdmin(ctx: { supabase: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown }> }; userId: string }): Promise<string> {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
  return ctx.userId;
}
