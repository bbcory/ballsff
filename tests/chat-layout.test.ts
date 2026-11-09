import { describe, expect, it } from "vitest";
import { activeLabel, isUnread, layoutMessages, listTime, mergeConversations, seenLine, type ConversationRow } from "../src/lib/chat-layout";

const at = (h: number, m = 0, day = 15) => new Date(2026, 8, day, h, m).toISOString();
const msg = (id: string, userId: string, createdAt: string) => ({ id, userId, createdAt });

describe("layoutMessages", () => {
  it("stacks quick messages from one person into one run", () => {
    const l = layoutMessages([msg("a", "u1", at(10, 0)), msg("b", "u1", at(10, 1)), msg("c", "u1", at(10, 2))]);
    expect(l.map((x) => x.startsRun)).toEqual([true, false, false]);
    expect(l.map((x) => x.endsRun)).toEqual([false, false, true]);
    expect(l.map((x) => x.showTime)).toEqual([true, false, false]);
  });

  it("starts a new run when the sender changes", () => {
    const l = layoutMessages([msg("a", "u1", at(10, 0)), msg("b", "u2", at(10, 1)), msg("c", "u1", at(10, 2))]);
    expect(l.every((x) => x.startsRun && x.endsRun)).toBe(true);
    expect(l.map((x) => x.showTime)).toEqual([true, false, false]);
  });

  it("shows a time after a 15-minute gap and a day label on a new day", () => {
    const l = layoutMessages([msg("a", "u1", at(10, 0)), msg("b", "u1", at(10, 20)), msg("c", "u1", at(9, 0, 16))]);
    expect(l.map((x) => x.showTime)).toEqual([true, true, true]);
    expect(l.map((x) => x.newDay)).toEqual([true, false, true]);
    expect(l.map((x) => x.startsRun)).toEqual([true, true, true]);
    expect(l.map((x) => x.endsRun)).toEqual([true, true, true]);
  });

  it("splits a run after five minutes", () => {
    const l = layoutMessages([msg("a", "u1", at(10, 0)), msg("b", "u1", at(10, 6))]);
    expect(l[1]!.startsRun).toBe(true);
    expect(l[1]!.showTime).toBe(false);
  });
});

describe("seenLine", () => {
  const list = [msg("a", "them", at(10)), msg("b", "me", at(10, 5))];
  it("marks your last message seen in a DM once they read past it", () => {
    expect(seenLine(list, "me", { them: at(10, 6) }, "dm")).toEqual({ messageId: "b", label: "Seen" });
    expect(seenLine(list, "me", { them: at(10, 4) }, "dm")).toBeNull();
  });
  it("is empty when the last message is theirs or still sending", () => {
    expect(seenLine([...list, msg("c", "them", at(11))], "me", { them: at(12) }, "dm")).toBeNull();
    expect(seenLine([msg("tmp-1", "me", at(10))], "me", { them: at(12) }, "dm")).toBeNull();
  });
  it("counts readers in a group", () => {
    expect(seenLine(list, "me", { them: at(11), x: null, me: at(11) }, "group")?.label).toBe("Seen by 1");
    expect(seenLine(list, "me", { them: at(11), x: at(11) }, "group")?.label).toBe("Seen by everyone");
  });
});

describe("activeLabel", () => {
  const now = Date.parse(at(12));
  it("reads online, minutes, hours and days", () => {
    expect(activeLabel(at(11, 59), now)).toBe("Online");
    expect(activeLabel(at(11, 40), now)).toBe("Active 20m ago");
    expect(activeLabel(at(9), now)).toBe("Active 3h ago");
    expect(activeLabel(at(12, 0, 13), now)).toBe("Active 2d ago");
  });
  it("hides missing or very old activity", () => {
    expect(activeLabel(null, now)).toBeNull();
    expect(activeLabel("nope", now)).toBeNull();
    expect(activeLabel(new Date(now - 60 * 86_400_000).toISOString(), now)).toBeNull();
  });
});

describe("listTime", () => {
  const now = Date.parse(at(12));
  it("uses short labels", () => {
    expect(listTime(at(12), now)).toBe("now");
    expect(listTime(at(11, 55), now)).toBe("5m");
    expect(listTime(at(9), now)).toBe("3h");
    expect(listTime(null, now)).toBe("");
  });
});

describe("isUnread", () => {
  it("only counts someone else's newer message", () => {
    expect(isUnread(at(10), false, at(9))).toBe(true);
    expect(isUnread(at(10), false, at(11))).toBe(false);
    expect(isUnread(at(10), true, null)).toBe(false);
    expect(isUnread(null, false, null)).toBe(false);
    expect(isUnread(at(10), false, null)).toBe(true);
  });
});

describe("mergeConversations", () => {
  const row = (o: Partial<ConversationRow>): ConversationRow => ({ key: o.id ?? "x", kind: "dm", id: "x", title: "T", preview: "", lastMessageAt: null, lastFromMe: false, unread: false, ...o });
  const rows = [
    row({ id: "l1", kind: "league", title: "Big Balls", lastMessageAt: at(9) }),
    row({ id: "l2", kind: "league", title: "Hoops", lastMessageAt: at(11) }),
    row({ id: "d1", title: "Diamond", preview: "sup", lastMessageAt: at(8) }),
    row({ id: "g1", kind: "group", title: "Crew", lastMessageAt: at(10) }),
  ];
  it("pins league rooms and sorts each part newest first", () => {
    const out = mergeConversations(rows);
    expect(out.pinned.map((r) => r.id)).toEqual(["l2", "l1"]);
    expect(out.recent.map((r) => r.id)).toEqual(["g1", "d1"]);
  });
  it("searches title and preview", () => {
    expect(mergeConversations(rows, "SUP").recent.map((r) => r.id)).toEqual(["d1"]);
    expect(mergeConversations(rows, "big").pinned.map((r) => r.id)).toEqual(["l1"]);
  });
});
