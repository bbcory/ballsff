import { afterEach, describe, expect, it } from "vitest";
import { parkCourt, setParkCourt } from "./court";
import { parkField, setParkField } from "./field";
import { setParkNight } from "./hour";

const at = () => (setParkCourt("shore"), setParkField("lot"), { shore: !!parkCourt()?.night, lot: !parkField()?.day });
afterEach(() => (setParkNight(null), setParkCourt(null), setParkField(null)));

describe("day or night at the Park's places", () => {
  it("from the menu each place has its own hour: the Shore by day, the Lot by night", () => expect(at()).toEqual({ shore: false, lot: true }));
  it("from the City both have the City's hour, and their own again after it", () => {
    setParkNight(true);
    expect(at()).toEqual({ shore: true, lot: true });
    setParkNight(false);
    expect(at()).toEqual({ shore: false, lot: false });
    setParkNight(null);
    expect(at()).toEqual({ shore: false, lot: true });
  });
  it("two phones in one game see the same hour, wherever each of them came from", () => {
    setParkNight(false);
    setParkField("lot", false, true);
    expect(parkField()?.day).toBeUndefined();
  });
  it("the Cage and the gym have one hour each", () => {
    setParkNight(true);
    setParkCourt("cage");
    expect(parkCourt()?.night).toBeUndefined();
  });
});
