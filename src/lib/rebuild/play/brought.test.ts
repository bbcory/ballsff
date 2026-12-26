import { describe, expect, it } from "vitest";
import { twoFor } from "@/components/rebuild/gameday/two-up";
import { one } from "../../../../scripts/air/feel";
import { PAIR, together } from "./brought";
import { BRING, type Contact } from "./contact";

const end = (who: string, ends: Contact["ends"], x: number, y: number, dir: number, foe: string) => ({ who, t: 1, stance: "jump", ends, hands: "both", at3: { ahead: 0, right: 0, high: 1.2 }, ball: {}, by: null, body: { x, y, dir, up: 0.5 }, foe: { id: foe, far: 1, up: true, hands: true, ends: null } }) as unknown as Contact;
describe("how far a man is brought to the ball", () => {
  it("puts two men up for it where the pair is drawn", () => {
    for (let i = 0; i < 40; i++) {
      const a = end("a", i % 3 ? "caught" : "robbed", 20, 30, i * 0.7, "b"), b = end("b", i % 3 ? "robbed" : "knocked", 20 + Math.cos(i) * 0.9, 30 + Math.sin(i * 2) * 0.9, i * 0.7 + (i % 2 ? 0.4 : 2.8), "a"), two = twoFor(a, b, 3);
      for (const [c, f] of [[a, b], [b, a]] as const) {
        const his = together(c, f, 3, BRING), drawn = two?.find((x) => x.who === c.who)?.bring ?? null;
        expect(!!his, `${i}`).toBe(!!drawn);
        if (his) expect(Math.hypot(his[0] - drawn![0], his[1] - drawn![1])).toBeLessThan(1e-9);
      }
    }
    expect(PAIR.beside).toBeGreaterThan(PAIR.behind);
  });
  it("the contact says where he ends up, and he is there", () => {
    let n = 0;
    for (const kind of ["deep", "fade", "shoulder", "short"] as const)
      for (let seed = 1; seed <= 6; seed++) {
        let c: Contact | null = null;
        one("alone", kind, seed, 0.31, 0.35, 0.5, (s) => {
          const m = s.me, now = m.contact;
          if (now?.ends === "caught" && now.t > s.free.t) c = now;
          if (c && s.free.held === m.id && Math.abs(s.free.t - c.t) < 1 / 100) {
            n++;
            expect(Math.hypot(m.x - c.body.x, m.y - c.body.y), `${kind} ${seed}`).toBeLessThan(0.12);
          }
        });
      }
    expect(n).toBeGreaterThan(10);
  });
});
