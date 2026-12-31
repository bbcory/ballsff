import { describe, expect, it } from "vitest";
import { cityPath, mayAsk, readCityInvite, resetCityInvite, takeCityInvite } from "./friends-invite";

const two = (a: string, b: string) => [{ follower_id: a, followed_id: b }, { follower_id: b, followed_id: a }];

describe("inviting a friend to the City", () => {
  it("asks only people who follow each other with you, and nobody blocked", () => {
    const follows = [...two("me", "sam"), ...two("me", "jo"), { follower_id: "me", followed_id: "fan" }, { follower_id: "other", followed_id: "me" }];
    expect(mayAsk("me", ["sam", "jo", "fan", "other", "me", "sam"], follows, new Set())).toEqual(["sam", "jo"]);
    expect(mayAsk("me", ["sam", "jo"], follows, new Set(["jo"]))).toEqual(["sam"]);
  });
  it("asks three at the most", () => {
    const ids = ["a", "b", "c", "d", "e"];
    expect(mayAsk("me", ids, ids.flatMap((id) => two("me", id)), new Set())).toHaveLength(3);
  });
  it("reads the code from its own link, once", () => {
    expect(readCityInvite(cityPath("ABCDE").split("?")[1]!)).toBe("ABCDE");
    for (const bad of ["", "?city=abc", "?city=ABCDE1", "?city=AB<DE", "?park=ABCDE"]) expect(readCityInvite(bad)).toBe("");
    resetCityInvite("?city=ABCDE");
    expect(takeCityInvite()).toBe("ABCDE");
    expect(takeCityInvite()).toBe("");
    resetCityInvite();
  });
});
