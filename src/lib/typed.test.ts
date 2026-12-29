import { describe, expect, it } from "vitest";
import { clearTyped, readTyped, typedKey, writeTyped } from "./typed";

function box() {
  const s = {} as Record<string, string> & Storage;
  Object.defineProperties(s, {
    getItem: { value: (k: string) => s[k] ?? null },
    setItem: { value: (k: string, v: string) => void (s[k] = v) },
    removeItem: { value: (k: string) => void delete s[k] },
  });
  return s;
}

describe("what was typed stays", () => {
  it("is one box per person and per chat", () => {
    const s = box(), a = typedKey("u1", "chat:x"), b = typedKey("u1", "chat:y"), c = typedKey("u2", "chat:x");
    writeTyped(a, "hello", "", s);
    expect(readTyped(a, "", s)).toBe("hello");
    expect(readTyped(b, "", s)).toBe("");
    expect(readTyped(c, "", s)).toBe("");
  });
  it("nobody signed in: nothing kept", () => {
    expect(typedKey(null, "chat:x")).toBeNull();
    const s = box();
    writeTyped(null, "hello", "", s);
    expect(Object.keys(s)).toEqual([]);
  });
  it("an emptied box (sent) is forgotten", () => {
    const s = box(), k = typedKey("u1", "feedback");
    writeTyped(k, { message: "broken" }, { message: "" }, s);
    expect(Object.keys(s)).toHaveLength(1);
    writeTyped(k, { message: "" }, { message: "" }, s);
    expect(Object.keys(s)).toEqual([]);
  });
  it("sign-out takes all of it, and nothing else", () => {
    const s = box();
    writeTyped(typedKey("u1", "chat:x"), "a", "", s);
    writeTyped(typedKey("u2", "stub"), "b", "", s);
    s.setItem("bb-other", "1");
    clearTyped(s);
    expect(Object.keys(s)).toEqual(["bb-other"]);
  });
  it("rubbish or another shape is the empty box", () => {
    const s = box();
    s.setItem("bb-typed:u:w", "{nope");
    expect(readTyped("bb-typed:u:w", "", s)).toBe("");
    s.setItem("bb-typed:u:w", "[1]");
    expect(readTyped("bb-typed:u:w", { a: 1 }, s)).toEqual({ a: 1 });
  });
});
