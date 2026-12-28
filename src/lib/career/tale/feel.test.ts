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
    expect(feelOf("Are you okay?")).toBe("worry");
  });
  it("shows nothing rather than the wrong face", () => {
    expect(feelOf("No thanks, I'll get my own.")).toBeNull();
    expect(feelOf("I'm not proud of you.")).toBeNull();
    expect(feelOf("That's my stool.")).toBeNull();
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
