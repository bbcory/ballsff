/**
 * Launch speed readout rules (Dec 14, 2026 speed pass, Phase 0). Pure; the Site Admin readout in
 * components/app-worker.tsx collects the browser's timing entries and draws these results.
 *
 * Why this exists: the old readout said "code on phone 0/249" on every iPhone launch, including
 * one that took 0.57 s on a weak signal. That count only trusted `transferSize === 0 &&
 * decodedBodySize > 0`, which Chrome reports for cache hits but the iPhone web view does not
 * reliably fill in (it can report zero for every size). So a zero count there meant "can't
 * tell", not "nothing was kept". `codeSource` reads every signal a browser may give and says
 * "unknown" when none of them settles it.
 */

export type CodeSource = "phone" | "network" | "unknown";

export interface TimingEntry {
  name?: string;
  startTime?: number;
  duration?: number;
  fetchStart?: number;
  requestStart?: number;
  responseStart?: number;
  responseEnd?: number;
  transferSize?: number;
  encodedBodySize?: number;
  decodedBodySize?: number;
  /** Chrome 109+: "cache" for a cache hit. */
  deliveryType?: string;
  /** Chrome 109+, Safari 17.4+: 304 = the phone's copy was re-checked and reused. */
  responseStatus?: number;
}

/** A file answered this fast never crossed a mobile network. */
export const CACHE_MAX_WAIT_MS = 6;
export const CACHE_MAX_TOTAL_MS = 30;

/** Where one code file came from this launch. */
export function codeSource(e: TimingEntry): CodeSource {
  if (e.deliveryType === "cache") return "phone";
  if (e.responseStatus === 304) return "phone";
  const transfer = e.transferSize ?? 0, encoded = e.encodedBodySize ?? 0, decoded = e.decodedBodySize ?? 0;
  if (transfer > 0) {
    // Headers only for a file with a real body: the phone's copy was re-checked, not re-downloaded.
    if (encoded > 2000 && transfer < 600) return "phone";
    return "network";
  }
  if (decoded > 0 || encoded > 0) return "phone";
  // No sizes at all (iPhone web view, or a browser hiding them): go by how long the answer took.
  const req = e.requestStart ?? 0, res = e.responseStart ?? 0;
  if (req > 0 && res > 0) return res - req <= CACHE_MAX_WAIT_MS ? "phone" : "network";
  const end = e.responseEnd ?? 0, start = e.fetchStart || e.startTime || 0;
  if (end > 0 && end - start <= CACHE_MAX_TOTAL_MS) return "phone";
  return "unknown";
}

export interface CodeCount { total: number; phone: number; network: number; unknown: number; /** True when any answer came from timing, not sizes. */ estimated: boolean }

export function countCode(entries: TimingEntry[]): CodeCount {
  const out: CodeCount = { total: entries.length, phone: 0, network: 0, unknown: 0, estimated: false };
  for (const e of entries) {
    out[codeSource(e)] += 1;
    if (!(e.deliveryType === "cache") && !((e.transferSize ?? 0) > 0 || (e.decodedBodySize ?? 0) > 0 || (e.encodedBodySize ?? 0) > 0)) out.estimated = true;
  }
  return out;
}

/** What to print: "240/249", "~240/249" when estimated, "unknown" when the browser gives nothing to go on. */
export function codeLabel(c: CodeCount): string {
  if (!c.total) return "—";
  if (c.unknown > c.total * 0.2) return "unknown";
  return `${c.estimated ? "~" : ""}${c.phone}/${c.total}`;
}

/**
 * How the app was opened.
 *  cold   = a fresh page load with nothing left over from before (the app had been fully closed)
 *  reload = the page loaded again while the app was still alive (pull to refresh, the app
 *           reloading itself on resume): connections and memory are already warm
 *  back   = restored from the browser's back/forward memory
 */
export type LaunchKind = "cold" | "reload" | "back";
export function launchKind(navType: string | undefined, seenThisSession: boolean): LaunchKind {
  if (navType === "back_forward") return "back";
  if (navType === "reload" || seenThisSession) return "reload";
  return "cold";
}

/** Milliseconds from the start of the page load to each point. Null = not known on this browser. */
export interface LaunchSteps {
  /** First byte of the page arrived (connecting + the server building the page). */
  server: number | null;
  /** Of `server`, the part the server itself spent (its Server-Timing header), when exposed. */
  serverWork: number | null;
  /** The page and the code and styles the first screen needs had arrived. */
  download: number | null;
  /** Something first showed on screen. */
  paint: number | null;
  /** The app was running (hydrated). The old "launch" number. */
  ready: number | null;
  /** Sign-in was restored and the splash could go. */
  signedIn: number | null;
  /** The first screen's own data had finished loading. */
  data: number | null;
}

export interface LaunchRecord extends LaunchSteps {
  at: string;
  kind: LaunchKind;
  /** "240/249", "~240/249", "unknown". */
  code: string;
  worker: boolean;
  /** "4g", "3g"… where the browser says. */
  net: string;
  path: string;
}

export interface NavTiming { responseStart?: number; responseEnd?: number; type?: string; serverTiming?: ReadonlyArray<{ name: string; duration: number }> }

/** The steps a launch can already report at the moment the app is running. */
export function stepsFrom(nav: NavTiming | undefined, assets: TimingEntry[], paintMs: number | null, readyMs: number): LaunchSteps {
  const r = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : null);
  const before = assets.filter((e) => (e.responseEnd ?? 0) > 0 && (e.responseEnd ?? 0) <= readyMs);
  const lastFile = before.reduce((m, e) => Math.max(m, e.responseEnd ?? 0), 0);
  const work = nav?.serverTiming?.find((t) => t.name === "render" || t.name === "app");
  return {
    server: r(nav?.responseStart),
    serverWork: work ? Math.round(work.duration) : null,
    download: r(Math.max(nav?.responseEnd ?? 0, lastFile)),
    paint: r(paintMs),
    ready: r(readyMs),
    signedIn: null,
    data: null,
  };
}

export const HISTORY_MAX = 10;

/** Newest first, capped. */
export function pushLaunch(history: LaunchRecord[], rec: LaunchRecord): LaunchRecord[] {
  return [rec, ...history.filter((h) => h.at !== rec.at)].slice(0, HISTORY_MAX);
}

export function median(values: Array<number | null | undefined>): number | null {
  const xs = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  if (!xs.length) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid]! : Math.round((xs[mid - 1]! + xs[mid]!) / 2);
}

/** The middle launch for each step, over real (cold) launches when there are at least 3, else over all. */
export function medianLaunch(history: LaunchRecord[]): { steps: LaunchSteps; count: number; coldOnly: boolean } {
  const cold = history.filter((h) => h.kind === "cold");
  const use = cold.length >= 3 ? cold : history;
  const pick = (k: keyof LaunchSteps) => median(use.map((h) => h[k]));
  return {
    steps: { server: pick("server"), serverWork: pick("serverWork"), download: pick("download"), paint: pick("paint"), ready: pick("ready"), signedIn: pick("signedIn"), data: pick("data") },
    count: use.length,
    coldOnly: cold.length >= 3,
  };
}

/** Reads a saved history back safely (a bad or old copy is dropped, never thrown on). */
export function readHistory(raw: string | null): LaunchRecord[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) return [];
    return list.filter((x): x is LaunchRecord => Boolean(x) && typeof (x as LaunchRecord).at === "string" && typeof (x as LaunchRecord).kind === "string").slice(0, HISTORY_MAX);
  } catch {
    return [];
  }
}

export const secs = (ms: number | null | undefined) => (ms == null ? "—" : `${(ms / 1000).toFixed(2)}s`);

/** The biggest single wait in a launch, in plain words (for the readout's one-line verdict). */
export function slowestStep(s: LaunchSteps): string | null {
  const parts: Array<[string, number | null]> = [
    ["waiting on the server", s.server],
    ["downloading code", s.download != null && s.server != null ? s.download - s.server : null],
    ["starting the app", s.ready != null && s.download != null ? s.ready - s.download : null],
    ["restoring sign-in", s.signedIn != null && s.ready != null ? s.signedIn - s.ready : null],
    ["loading the screen's data", s.data != null && (s.signedIn ?? s.ready) != null ? s.data - (s.signedIn ?? s.ready)! : null],
  ];
  const known = parts.filter((p): p is [string, number] => p[1] != null && p[1] > 0).sort((a, b) => b[1] - a[1]);
  return known.length ? `${known[0]![0]} (${secs(known[0]![1])})` : null;
}
