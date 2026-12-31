/**
 * The phone report: how the last screens with 3D did on this phone, for whoever works on them. Only for the site admin with the arcade look on
 * (arcade.ts), only on this phone: nothing is sent anywhere. He copies it himself in Site Admin (components/admin/phone-report.tsx).
 * No name, no account, no address: which screen, seconds and milliseconds.
 *
 * It may cost nothing while he plays: a picture is one number more in a row of buckets, and it is written down only when the field is there, once half a minute
 * later, and when he leaves.
 */
import { tallyNow, type LinkTally } from "@/lib/park/net/link-tally";
import { arcadeOn } from "./arcade";

export const REPORT = { screens: 20, errors: 12, /** Buckets of this many milliseconds, so many of them; longer goes into the last. */ step: 2, buckets: 130, /** A gap this long is a pause, not a picture. */ pause: 2000 } as const;
const KEY = "bb-phone-report";

export interface ScreenFacts {
  /** The picture's level (0 is everything), how many points of the glass to a point of the page, seconds of paint built off the frame. */
  level?: number;
  sharp?: number;
  paint?: number;
  /** A game with a friend on a second phone: how the line between them did (lib/park/net/link-tally.ts). */
  friend?: string;
}
export interface ScreenLine {
  /** Minutes since 1970, with their fraction: when it was opened, and what tells one screen from the next. */
  at: number;
  name: string;
  /** Seconds until the cover went; null: it never did. */
  up: number | null;
  facts: ScreenFacts;
  /** Pictures counted, the one in the middle and the longest (ms), how many took over 50 ms. */
  n: number;
  mid: number;
  worst: number;
  slow: number;
  /** Nearly all of them took 33 ms: the phone holds it at 30 a second (Low Power Mode). */
  even33: boolean;
  /** Graphics contexts alive as it was written down, and lost since the app was opened. */
  alive: number;
  lost: number;
  /** Still open as it was last written: if it is not open now, the app was closed or fell over in it. */
  open?: true;
  /** And the app was put away then: if it never came back, the phone closed it in the background, which is nothing bad. */
  away?: true;
}
interface Kept {
  screens: ScreenLine[];
  errors: string[];
}

/** The pictures of one screen: counted, never kept one by one. */
export class Pictures {
  private readonly at = new Uint32Array(REPORT.buckets);
  n = 0;
  worst = 0;
  slow = 0;
  private near33 = 0;
  add(ms: number) {
    if (!(ms > 0) || ms > REPORT.pause) return;
    this.at[Math.min(REPORT.buckets - 1, Math.floor(ms / REPORT.step))]!++;
    this.n++;
    if (ms > this.worst) this.worst = ms;
    if (ms > 50) this.slow++;
    if (ms > 30 && ms < 37) this.near33++;
  }
  get mid(): number {
    let left = this.n / 2;
    for (let i = 0; i < REPORT.buckets; i++) if ((left -= this.at[i]!) <= 0 && this.n) return (i + 0.5) * REPORT.step;
    return 0;
  }
  get even33(): boolean {
    return this.n >= 60 && this.near33 / this.n > 0.85;
  }
}

/** What went wrong, short and with nothing personal in it: no address, no query, no long number, no mail. */
export const plain = (s: string): string =>
  s
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+/g, "(mail)")
    .replace(/https?:\/\/[^\s)'"]+/g, (u) => u.split(/[?#]/)[0]!.split("/").pop() || "(address)")
    .replace(/[0-9a-f]{8}-[0-9a-f-]{20,}|\d{7,}/gi, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const store = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};
export function keptReport(s: Store | null = store()): Kept {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<Kept> | null;
    return { screens: Array.isArray(v?.screens) ? v.screens.filter((x) => x && typeof x.name === "string" && typeof x.at === "number").slice(-REPORT.screens) : [], errors: Array.isArray(v?.errors) ? v.errors.filter((x) => typeof x === "string").slice(-REPORT.errors) : [] };
  } catch {
    return { screens: [], errors: [] };
  }
}
const keep = (k: Kept, s: Store | null = store()) => {
  try {
    s?.setItem(KEY, JSON.stringify({ screens: k.screens.slice(-REPORT.screens), errors: k.errors.slice(-REPORT.errors) }));
  } catch {
    // (A full phone: no report.)
  }
};
export function dropReport(s: Store | null = store()) {
  try {
    s?.removeItem(KEY);
  } catch {
    // (Nothing there.)
  }
}

/** The graphics contexts this page has made, without keeping any of them alive. */
const made: WeakRef<WebGLRenderingContext>[] = [];
let lost = 0, listening = false;
const alive = (): number => made.reduce((n, r) => n + (r.deref()?.isContextLost() === false ? 1 : 0), 0);
export function noteError(what: string, s: Store | null = store()) {
  const k = keptReport(s), line = plain(what);
  if (!line || k.errors.at(-1)?.slice(6) === line) return;
  const d = new Date();
  k.errors.push(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${line}`);
  keep(k, s);
}
/** Once, by the first screen with 3D: from then on contexts are counted and what goes wrong is written down. */
function listen() {
  if (listening || typeof window === "undefined" || typeof WeakRef === "undefined") return;
  listening = true;
  const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...more: unknown[]) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
    const c = get.call(this, kind, ...more);
    if (c && kind.startsWith("webgl") && !made.some((r) => r.deref() === c)) {
      made.push(new WeakRef(c as WebGLRenderingContext));
      // (Given back by ourselves is not lost: nobody is told of that one, it happens after the canvas is gone.)
      this.addEventListener("webglcontextlost", () => this.isConnected && (lost++, noteError("graphics context lost")));
    }
    return c;
  } as typeof HTMLCanvasElement.prototype.getContext;
  window.addEventListener("error", (e) => {
    const t = e.target as { src?: string; href?: string } | null;
    noteError(t && t !== (window as unknown) && (t.src || t.href) ? `file failed: ${t.src || t.href}` : e.message || "error");
  }, true);
  window.addEventListener("unhandledrejection", (e) => noteError(String((e.reason as Error | undefined)?.message ?? e.reason)));
}
// (As soon as this file is here, with the first 3D: a screen makes its context before it says its name.)
if (typeof window !== "undefined" && arcadeOn()) listen();

/** One screen being watched. Everything is safe to call at any time, any number of times. */
export interface Watched {
  /** The cover has gone: he sees it. */
  up(): void;
  /** A picture was drawn (`performance.now()`). */
  frame(now: number): void;
  /** It is drawn less often from here on, on purpose: the wait till the next picture is not a slow one. */
  rests(): void;
  /** Written down and over. */
  close(): void;
}
const NOBODY: Watched = { up() {}, frame() {}, rests() {}, close() {} };
let ids = 0;
/** A screen with 3D opens. `facts` is asked only when it is written down. `name` may be found out later. `began`: when he asked for it, if that was earlier (`performance.now()`). */
export function watchScreen(name: string | (() => string), facts: () => ScreenFacts = () => ({}), s: Store | null = store(), began?: number): Watched {
  if (!arcadeOn()) return NOBODY;
  listen();
  const t0 = began ?? performance.now(), at = (Date.now() + (++ids % 100) / 100) / 60000, pics = new Pictures();
  let up: number | null = null, last = 0, over = false, later: ReturnType<typeof setTimeout> | undefined;
  /** The friend game's line, held on to: the link may be closed before this screen is. Only a game's screen has one. */
  let line2: LinkTally | null = null;
  const write = (open: boolean, put = false) => {
    let f: ScreenFacts = {};
    try {
      f = facts();
    } catch {
      // (Its stage has gone already.)
    }
    const k = keptReport(s), was = k.screens.find((x) => x.at === at);
    const called = typeof name === "string" ? name : name();
    if (/^(Basketball|Football)/.test(called)) line2 = tallyNow() ?? line2;
    if (line2) f = { ...f, friend: line2.words() };
    const line: ScreenLine = { at, name: called, up, facts: { ...was?.facts, ...f }, n: pics.n, mid: pics.mid, worst: Math.round(pics.worst), slow: pics.slow, even33: pics.even33, alive: alive(), lost, ...(open ? { open: true as const } : {}), ...(put ? { away: true as const } : {}) };
    k.screens = [...k.screens.filter((x) => x.at !== at), line];
    keep(k, s);
  };
  const away = () => {
    last = 0;
    if (!over) write(true, document.visibilityState === "hidden");
  };
  const left = () => void (!over && write(true, true));
  document.addEventListener("visibilitychange", away);
  window.addEventListener("pagehide", left);
  write(true);
  return {
    up() {
      if (up !== null || over) return;
      up = Math.round((performance.now() - t0) / 100) / 10;
      write(true);
      later = setTimeout(() => !over && write(true), 30_000);
    },
    frame(now) {
      if (up !== null && last) pics.add(now - last);
      last = now;
    },
    rests() {
      last = 0;
    },
    close() {
      if (over) return;
      over = true;
      clearTimeout(later);
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("pagehide", left);
      write(false);
    },
  };
}

/** The phone in a few words: which system and engine, how big, how sharp. Nothing that tells one person's from another's. */
export function phoneWords(ua: string, w: number, h: number, dpr: number): string {
  const ios = ua.match(/(?:iPhone|CPU) OS (\d+[_.]\d+)/)?.[1]?.replace("_", "."), droid = ua.match(/Android (\d+)/)?.[1], v = ua.match(/Version\/(\d+(?:\.\d+)?)/)?.[1];
  return `${ios ? `iOS ${ios}` : droid ? `Android ${droid}` : "computer"}${v ? `, Safari ${v}` : ""}, ${w}x${h}, ${Math.round(dpr * 100) / 100}x`;
}
/** Plain text, one line a screen, the newest first. */
export function reportText(k: Kept, phone: string, openNow: ReadonlySet<number> = new Set()): string {
  const when = (at: number) => ((d) => `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`)(new Date(at * 60000));
  const n = (v: number | undefined, d = 1) => (v === undefined ? "?" : String(Math.round(v * 10 ** d) / 10 ** d));
  const line = (x: ScreenLine) =>
    `${when(x.at)} ${x.name}: cover ${x.up === null ? "never went" : `${x.up} s`}, paint ${n(x.facts.paint)} s, level ${n(x.facts.level, 0)}, sharp ${n(x.facts.sharp, 2)}, ` +
    (x.n ? `middle ${n(x.mid, 0)} ms, worst ${x.worst} ms, over 50 ms ${x.slow} of ${x.n}, even 33 ${x.even33 ? "YES" : "no"}` : "no pictures") +
    `, contexts ${x.alive} alive ${x.lost} lost${x.facts.friend ? `, ${x.facts.friend}` : ""}${x.open && !openNow.has(x.at) ? (x.away ? ", app put away" : ", CUT OFF WHILE OPEN") : ""}`;
  return [`PHONE REPORT, ${phone}`, ...(k.screens.length ? [...k.screens].reverse().map(line) : ["no 3D screens yet"]), k.errors.length ? "WENT WRONG:" : "nothing went wrong", ...[...k.errors].reverse()].join("\n");
}
