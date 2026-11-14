/**
 * Mock drafts saved on this device (localStorage), so leaving the app, swiping
 * back or closing it never loses a mock. Each save is the whole session; the
 * newest few are kept. Storage failures (private mode, full) never break a mock —
 * it just keeps running in memory.
 */
import type { MockSession } from "./mock-session";
import { isComplete } from "./mock-session";

const KEY = "bb-mocks-v1";
const MAX_SAVED = 4;

function readAll(): MockSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as MockSession[]) : [];
    return Array.isArray(list) ? list.filter((m) => m && m.v === 1 && m.id && Array.isArray(m.board)) : [];
  } catch {
    return [];
  }
}

function writeAll(list: MockSession[]) {
  if (typeof window === "undefined") return;
  // Newest first; finished mocks go first when trimming.
  const sorted = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  let keep = sorted.slice(0, MAX_SAVED);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(keep));
      return;
    } catch {
      // Out of room: drop the oldest finished mock, then the oldest of any kind.
      const done = [...keep].reverse().find((m) => isComplete(m));
      keep = done ? keep.filter((m) => m !== done) : keep.slice(0, -1);
      if (!keep.length) return;
    }
  }
}

export function listMocks(): MockSession[] {
  return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getMock(id: string): MockSession | null {
  return readAll().find((m) => m.id === id) ?? null;
}

export function saveMock(m: MockSession) {
  const rest = readAll().filter((x) => x.id !== m.id);
  writeAll([m, ...rest]);
}

export function deleteMock(id: string) {
  writeAll(readAll().filter((m) => m.id !== id));
}

export function newMockId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
