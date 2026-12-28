import { describe, expect, it } from "vitest";
import { faceOfShow, feelOf, PLAIN_FACE, showOf } from "./feel";

describe("what a face shows", () => {
  it("goes by the line's own mood first", () => {
    expect(feelOf("Hello!", "hurt")).toBe("sad");
    expect(feelOf("Sit down.", "cold")).toBe("annoyed");
  });
  it("reads the words where there is no mood", () => {
    expect(feelOf("Oh, hello! I brought you a towel.")).toBe("smile");
    expect(feelOf("Wait, what?")).toBe("surprised");
    expect(feelOf("I miss him.")).toBe("sad");
    expect(feelOf("I miss my dad. He would have loved this.")).toBe("sad");
    expect(feelOf("I miss my free throws.")).not.toBe("sad");
    expect(feelOf("Are you okay?")).toBe("worry");
  });
  it("shows nothing rather than the wrong face", () => {
    expect(feelOf("No thanks, I'll get my own.")).toBeNull();
    expect(feelOf("I'm not proud of you.")).toBeNull();
    expect(feelOf("That's my stool.")).toBeNull();
  });
  it("reads somebody thinking it over", () => {
    for (const t of ["Hmm.", "Hmm, give me a second.", "Let me think about that.", "I don't know yet."]) expect(feelOf(t)).toBe("thinking");
    expect(feelOf("I think we won.")).toBeNull();
    expect(showOf({ t: "Hmm." }, false)).toBeNull();
  });
  it("gives the listener less, and the narrator nothing", () => {
    expect(showOf({ t: "Thank you." }, true)).toBe("smile:10");
    expect(showOf({ t: "Thank you." }, false)).toBe("smile:5");
    expect(showOf({ t: "Thank you.", who: "narrator" }, false)).toBeNull();
  });
  it("leaves the face alone with nothing to show", () => {
    expect(faceOfShow(null)).toEqual(PLAIN_FACE);
    expect(faceOfShow("smile:10").mouth).toBe(1);
  });
});
