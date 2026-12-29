/** The server's part against a stand-in for the database: the real tables don't exist until the owner says so. */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any>;
let tables: Record<string, Row[]> = {};
let missing = false;
let n = 0;

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(name: string) {
      const where: ((r: Row) => boolean)[] = [];
      let write: (() => Row[]) | null = null;
      let one = false;
      const run = () => {
        if (missing) return { data: null, error: { code: "42P01", message: `relation "${name}" does not exist` } };
        const rows = write ? write() : (tables[name] ??= []).filter((r) => where.every((f) => f(r)));
        return { data: one ? (rows[0] ?? null) : rows.map((r) => ({ ...r })), error: null };
      };
      const q: any = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq: (k: string, v: unknown) => (where.push((r) => r[k] === v), q),
        is: (k: string, v: unknown) => (where.push((r) => (r[k] ?? null) === v), q),
        in: (k: string, v: unknown[]) => (where.push((r) => v.includes(r[k])), q),
        maybeSingle: () => ((one = true), q),
        insert: (row: Row) => ((write = () => [(tables[name] ??= []).at((tables[name]!.push({ id: `id${++n}`, ...row }), -1))!]), q),
        update: (set: Row) => ((write = () => (tables[name] ??= []).filter((r) => where.every((f) => f(r))).map((r) => Object.assign(r, set))), q),
        upsert: (row: Row) => ((write = () => ((tables[name] = [...(tables[name] ?? []).filter((r) => !(r["user_id"] === row["user_id"] && r["sport"] === row["sport"] && r["slot"] === row["slot"])), row]), [row])), q),
        delete: () => ((write = () => { const gone = (tables[name] ??= []).filter((r) => where.every((f) => f(r))); tables[name] = tables[name]!.filter((r) => !gone.includes(r)); return gone; }), q),
        then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
      };
      return q;
    },
  },
}));

const s = await import("./admin.server");
const ops = [{ t: "points" as const, by: 3 }];
const send = () => s.send("boss", { userId: "u", sport: "nfl", slot: 0, careerId: "c1", summary: "+3 points", ops });
const rows = () => tables["career_admin_actions"]!;

beforeEach(() => {
  missing = false;
  tables = { career_builds: [{ user_id: "u", sport: "nfl", slot: 0, career_id: "c1", build: {} }] };
});

describe("career admin on the server", () => {
  it("lets in only who the database calls an admin", async () => {
    const ctx = (yes: boolean) => ({ userId: "x", supabase: { rpc: async () => ({ data: yes }) } });
    await expect(s.mustBeAdmin(ctx(false))).rejects.toThrow("Site admin only.");
    await expect(s.mustBeAdmin(ctx(true))).resolves.toBe("x");
  });
  it("sends only to the career that is there, and logs who", async () => {
    await expect(s.send("boss", { userId: "u", sport: "nfl", slot: 0, careerId: "old", summary: "x", ops })).rejects.toThrow("isn't there");
    await send();
    expect(rows()[0]).toMatchObject({ admin_id: "boss", career_id: "c1" });
  });
  it("is picked up once, and only by its own person", async () => {
    await send();
    const id = rows()[0]!["id"];
    expect(await s.waiting("someone else", "c1")).toEqual([]);
    expect(await s.waiting("u", "c1")).toHaveLength(1);
    await s.ack("someone else", { id, undo: [], before: {}, after: {} });
    expect(rows()[0]!["applied_at"]).toBeUndefined();
    await s.ack("u", { id, undo: [{ t: "points", by: -3 }], before: { points: 0 }, after: { points: 3 } });
    expect(await s.waiting("u", "c1")).toEqual([]);
    expect(rows()[0]).toMatchObject({ before: { points: 0 }, after: { points: 3 } });
  });
  it("undo calls off one that hasn't arrived", async () => {
    await send();
    await s.undo("boss", rows()[0]!["id"]);
    expect(rows()).toHaveLength(1);
    expect(await s.waiting("u", "c1")).toEqual([]);
  });
  it("undo of one that arrived sends the opposite, once", async () => {
    await send();
    const id = rows()[0]!["id"];
    await s.ack("u", { id, undo: [{ t: "points", by: -3 }], before: {}, after: {} });
    await s.undo("boss", id);
    await s.undo("boss", id);
    expect(rows()).toHaveLength(2);
    expect(await s.waiting("u", "c1")).toEqual([{ id: rows()[1]!["id"], ops: [{ t: "points", by: -3 }] }]);
    await expect(s.undo("boss", rows()[1]!["id"])).rejects.toThrow("can't be undone");
  });
  it("an undo that beats the phone's word still sends the opposite, once", async () => {
    await send();
    const id = rows()[0]!["id"];
    // Picked up and put in on the phone, not heard of yet.
    await s.undo("boss", id);
    expect(rows()).toHaveLength(1);
    await s.ack("u", { id, undo: [{ t: "points", by: -3 }], before: {}, after: {} });
    await s.ack("u", { id, undo: [{ t: "points", by: -3 }], before: {}, after: {} });
    expect(rows()).toHaveLength(2);
    expect(await s.waiting("u", "c1")).toEqual([{ id: rows()[1]!["id"], ops: [{ t: "points", by: -3 }] }]);
  });
  it("a deleted career's copy goes, only for its own person and only that career; the record stays", async () => {
    await send();
    await s.dropBuild("someone else", { sport: "nfl", slot: 0, careerId: "c1" });
    await s.dropBuild("u", { sport: "nfl", slot: 0, careerId: "a newer one" });
    expect(tables["career_builds"]).toHaveLength(1);
    await s.dropBuild("u", { sport: "nfl", slot: 0, careerId: "c1" });
    expect(tables["career_builds"]).toHaveLength(0);
    expect(rows()).toHaveLength(1);
    await expect(send()).rejects.toThrow("isn't there");
  });
  it("without the tables the app's own calls stay quiet", async () => {
    missing = true;
    expect(await s.waiting("u", "c1")).toEqual([]);
    await expect(s.keepBuild("u", { sport: "nfl", slot: 0, careerId: "c1" } as never)).resolves.toBeUndefined();
    await expect(s.findPeople("")).rejects.toThrow("database step");
  });
});
