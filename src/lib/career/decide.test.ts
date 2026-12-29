import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CareerSport, Todo } from "./contract";
import { act, newCareer, simGame, beforeGame, type Kit } from "./core";
import { decideFor } from "./decide";
import { loadKit } from "./kit";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).replace(/^https?:\/\/[^/]+/, "").split("?")[0]!, "utf8")) }));
});

const ids = (t: Todo) => t.options!.filter((o) => !o.locked).map((o) => o.id);

/** A new career played on until the world asks the page wanted. */
async function until(sport: CareerSport, want: string, choose: (t: Todo) => string[] = decideFor) {
  const k: Kit = (await loadKit(sport))!;
  const t = k.engine.tables[sport === "nba" ? "SG" : "WR"]!;
  const body = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Mill Creek", origin: "bluechip", build: t.starters[0]!.build, look: body as never, gear: {} }, 2026, 55433, 0, true);
  for (let i = 0; i < 1500; i++) {
    const now = k.world.now(s.world, s.player);
    const page = now.todos.find((x) => x.id === want);
    if (page) return { k, s, page };
    const todo = now.todos.find((x) => x.kind === "game") ?? now.todos[0]!;
    if (todo.kind === "game") s = simGame(k, beforeGame(k, s, todo.id), todo.id).save;
    else {
      const picks = choose(todo);
      for (const option of picks.length ? picks : [undefined]) s = act(k, s, todo.id, option ? { option } : {}).save;
    }
  }
  throw new Error(`never asked: ${want}`);
}

/** The pages "Decide for me" never leads to, as the world builds them once he has tapped his own way in. */
describe("Decide for me, on the world's own pages", () => {
  it("basketball: goes to the draft and stays in it, goes back from the portal", { timeout: 600_000 }, async () => {
    const at = await until("nba", "decide");
    expect(ids(at.page)).toContain("declare");
    expect(decideFor(at.page)).toEqual(["declare"]);
    const open = async (option: string, want: string) => {
      let s = act(at.k, at.s, "decide", { option }).save;
      for (let i = 0; i < 200; i++) {
        const now = at.k.world.now(s.world, s.player);
        const page = now.todos.find((x) => x.id === want);
        if (page) return { page, s };
        const todo = now.todos[0]!;
        for (const o of decideFor(todo).length ? decideFor(todo) : [undefined]) s = act(at.k, s, todo.id, o ? { option: o } : {}).save;
      }
      throw new Error(`never asked: ${want}`);
    };
    const portal = (await open("portal", "portal")).page;
    expect(ids(portal)).toContain("back");
    expect(decideFor(portal)).toEqual(["back"]);
    // (The pull-out day: the world's own page, on a man who has declared.)
    const world = structuredClone((await open("declare", "agent")).s.world) as { pre: { step: string } };
    world.pre.step = "stay";
    const stayin = at.k.world.now(world as never, at.s.player).todos.find((t) => t.id === "stayin")!;
    expect(ids(stayin)).toEqual(["in", "out"]);
    expect(decideFor(stayin)).toEqual(["in"]);
  });

  it("football: goes to the draft as soon as it is open, and otherwise stays at his school", { timeout: 600_000 }, async () => {
    const at = await until("nfl", "c:next");
    expect(ids(at.page)[0]).toBe("declare");
    expect(decideFor(at.page)).toEqual(["declare"]);
    expect(decideFor({ ...at.page, options: at.page.options!.filter((o) => o.id !== "declare") })).toEqual(["stay"]);
    const s = act(at.k, at.s, "c:next", { option: "portal" }).save;
    const page = at.k.world.now(s.world, s.player).todos.find((x) => x.id === "c:portal-pick");
    if (page) expect(decideFor(page)).toEqual(["stay"]);
  });

  it("takes the most money, and waits before it walks away", () => {
    const contract = (...o: [string, string?][]): Todo => ({ id: "p:fa", kind: "contract", title: "", options: o.map(([id, note]) => ({ id, label: id, ...(note ? { note } : {}) })) });
    expect(decideFor(contract(["3", "1 year, $2M a year"], ["9", "4 years, $10M a year"], ["wait"]))).toEqual(["9"]);
    expect(decideFor(contract(["wait"], ["retire"]))).toEqual(["wait"]);
  });
});
