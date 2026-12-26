import { describe, expect, it } from "vitest";
import { LIT, litBy, litNow } from "./comes-on";
import NOT_YET from "../../athlete/packs/not-yet";

const man = (sig: string, kind: string) => ({ pl: { cx: { sig, kind } } });
describe("basketball: a takeover coming on", () => {
  it("goes by the kind of player, and only for the takeover itself", () => {
    expect(litBy({ k: "badge", e: 0, id: "s" }, [man("s", "sht")])).toBe("e_wrist");
    expect(litBy({ k: "badge", e: 0, id: "s" }, [man("s", "def")])).toBe("e_no");
    expect(litBy({ k: "badge", e: 0, id: "other" }, [man("s", "sht")])).toBeUndefined();
    expect(litBy({ k: "make", e: 0 }, [man("s", "sht")])).toBeUndefined();
    expect(litBy({ k: "badge", e: 0, id: "s" }, [{ pl: {} }])).toBeUndefined();
  });
  it("shows the ones drawn for it once they are here, and a big defender his own", () => {
    const all = () => true;
    expect(litBy({ k: "badge", e: 0, id: "s" }, [man("s", "sht")], all)).toBe("e_litsht");
    expect(litBy({ k: "badge", e: 0, id: "s" }, [man("s", "def")], (m) => m !== "e_litdef")).toBe("e_no");
    expect(litBy({ k: "badge", e: 0, id: "s" }, [{ pl: { ...man("s", "def").pl, ht: 84 } }], all)).toBe("e_litbig");
  });
  it("waits while something is asked of him", () => {
    expect(litNow({ idle: true, busy: true, pace: 0, since: 100 })).toBeNull();
    expect(litNow({ idle: false, busy: false, pace: 0, since: 100 })).toBeNull();
    expect(litNow({ idle: true, busy: false, pace: 1, since: 0 })).toBe("stand");
    expect(litNow({ idle: true, busy: false, pace: 12, since: 10 })).toBeNull();
    expect(litNow({ idle: true, busy: false, pace: 12, since: 60 })).toBe("run");
  });
  it("only asks for moves that are ready", () => {
    for (const m of Object.values(LIT)) expect(JSON.stringify(NOT_YET)).not.toContain(`"${m}"`);
  });
});
