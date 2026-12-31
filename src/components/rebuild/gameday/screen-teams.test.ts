import { expect, it } from "vitest";
import { teamsOf } from "./arcade-paint";
import { kitFor, kitForDefense } from "./draw";

it("the big screens have each team's own letters on its own color, at home and away, with the ball and without", () => {
  const cin = { c: "#fb4f14", c2: "#000000", nick: "Bengals", ab: "CIN" }, no = { c: "#d3bc8d", c2: "#101820", nick: "Saints", ab: "NO" };
  for (const kit of [kitFor, kitForDefense]) {
    const [here, there] = [teamsOf(kit(cin, no, cin)), teamsOf(kit(cin, no, no))];
    expect([here.mark, here.homeName, here.awayMark, here.awayName]).toEqual(["CIN", "BENGALS", "NO", "SAINTS"]);
    expect([there.mark, there.homeName, there.awayMark, there.awayName]).toEqual(["NO", "SAINTS", "CIN", "BENGALS"]);
    expect(here.home.getHex()).toBe(there.away.getHex());
  }
});
