import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { CareerSave } from "../../contract";
import { talk, type Act } from "../../talks";
import { leagueMe } from "./pro";
import type { NflWorld } from "./state";
import { talkOf } from "./talks";
import { footballWorld as W } from "./world";

const old = JSON.parse(
  brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), {
    params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 },
  }).toString(),
) as Record<string, CareerSave>;

/** An old career in the league, his deal just run out. */
const upForIt = () => {
  const s = structuredClone(old["open: nfl traded"]!),
    w = s.world as unknown as NflWorld,
    p = s.player;
  const league = w.pro!.league,
    me = leagueMe(league, p)!;
  me.k = { s: league.season, base: [2000], pro: [0], gtd: [0] };
  me.exp = 4;
  me.ovr = 82;
  w.pro!.phase = "decide";
  w.pro!.decided = ["trade"];
  delete w.pro!.offers;
  return { w, p };
};

describe("football contract talks", () => {
  it("a decision left open the old way loads and finishes", () => {
    const { w, p } = upForIt();
    const asked = W.now(w, p).todos.find((t) => t.kind === "contract")!;
    const testing = W.act(w, p, asked.id, { option: "test" }).world;
    const shown = testing.pro!.offers!.map((o) => o.t);
    const at = talkOf(testing, p)!;
    expect(at.facts.clubs.map((c) => c.t)).toEqual(
      shown.filter((t) => t !== leagueMe(testing.pro!.league, p)!.t),
    );
    const acts: Act[] = [{ do: "agent" }];
    const last: Act[] = talk(at.facts, at.rules, acts).signed ? acts : [{ do: "minimum" }];
    const done = W.act(
      W.act(testing, p, "p:talk", { option: JSON.stringify(last) }).world,
      p,
      "p:talk-sign",
    ).world;
    expect(done.pro!.offers).toBeUndefined();
    expect(W.now(done, p).todos.some((t) => t.kind === "contract")).toBe(false);
  });

  it("his taps are kept, and what the table says is what he signs", () => {
    const { w, p } = upForIt();
    const at = talkOf(w, p)!;
    const first = talk(at.facts, at.rules).offers[0]!;
    expect(first.terms.perYear).toBeGreaterThanOrEqual(at.rules.min);
    const acts: Act[] = [{ do: "counter", t: first.t, terms: first.suggested }];
    const kept = W.act(w, p, "p:talk", { option: JSON.stringify(acts) }).world;
    const again = talkOf(kept, p)!;
    expect(again.acts).toEqual(acts);
    expect(again.facts).toEqual(at.facts);

    const take: Act[] = [...acts, { do: "take", t: first.t }];
    const want = talk(at.facts, at.rules, take).signed!;
    const done = W.act(
      W.act(kept, p, "p:talk", { option: JSON.stringify(take) }).world,
      p,
      "p:talk-sign",
    ).world;
    const him = leagueMe(done.pro!.league, p)!;
    expect(him.t).toBe(first.t);
    expect(him.k!.base).toHaveLength(want.terms.years);
    expect(done.pro!.talk).toBeUndefined();
    expect(W.now(done, p).todos.some((t) => t.kind === "contract")).toBe(false);
  });
});
