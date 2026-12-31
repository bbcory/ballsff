import { describe, expect, it } from "vitest";
import { newsWords } from "./news-words";

describe("headlines in the new look", () => {
  it("writes the knee ligaments properly and says what a buyout man left", () => {
    expect(newsWords("Joe Burrow will miss about 3 games with a mcl sprain.")).toBe("Joe Burrow will miss about 3 games with an MCL sprain.");
    expect(newsWords("Al Fox (Bears) is out for the season: acl tear.")).toBe("Al Fox (Bears) is out for the season: ACL tear.");
    expect(newsWords("He gave up 8.1 points a game on a losing team for a shot at a title.")).toBe("He left a losing team, where he was scoring 8.1 a game, for a shot at a title.");
    expect(newsWords("The Jets beat the Bills 20-17.")).toBe("The Jets beat the Bills 20-17.");
  });
});
