import { describe, expect, it } from "vitest";
import { OTHERS } from "./tale/who";
import { waitingName } from "./waiting-name";

const of = (name: string, from = "anon", kind = "text") => waitingName({ name, from, kind } as never);
describe("who is waiting, on the small button", () => {
  it("is a short real name, or Message", () => {
    const want: Record<string, string> = {
      "Ms. Reyes": "Reyes", "Mr. Oduya": "Oduya", "Ms. Orr": "Orr", "Cousin Ray": "Ray", "Marcus Bell": "Marcus", Junie: "Junie", "Coach Amos": "Coach", "Your coach": "Coach",
      "The barber": "Barber", "A scout": "Scout", "The kid": "Kid", "Unknown number": "Message", "New number": "Message", "Chair Two": "Message", "": "Message", "?": "Message",
      "The new caller": "Message", "A man from the stadium": "Message", Woman: "Message", Mom: "Mom", "Bartholomew Finch": "Message", "D'Andre Hill": "D'Andre", "J.": "Message",
    };
    for (const [name, says] of Object.entries(want)) expect(of(name), name).toBe(says);
    expect(of("Ed Hale", "coach")).toBe("Coach");
    expect(of("x", "anon", "group")).toBe("Team");
    expect(of("x", "anon", "feed")).toBe("News");
  });
  it("is never half of something, for anybody in the story", () => {
    const names = OTHERS.flatMap((x) => (x.name ? [x.name] : []));
    expect(names.length).toBeGreaterThan(10);
    for (const n of names) expect(of(n), n).toMatch(/^(?!(Ms|Mrs|Mr|Dr|New|Chair|The|A|Your|Unknown)$)\p{L}[\p{L}'’-]{1,7}$/u);
  });
});
