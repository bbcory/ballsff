/**
 * Which browser errors are worth recording, and how repeats are grouped.
 * Noise (browser extensions, ResizeObserver chatter, dropped connections) is
 * skipped; a failed code download after a new publish is kept because it
 * means someone's screen broke.
 */

const NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /chrome-extension:|moz-extension:|safari-extension:|safari-web-extension:/i,
  /AbortError|The operation was aborted|signal is aborted/i,
  /^Load failed$/i,
  /NetworkError when attempting to fetch/i,
  /^Failed to fetch$/i,
  /Non-Error promise rejection captured/i,
];

const KEEP = [/dynamically imported module/i, /Importing a module script failed/i, /ChunkLoadError/i];

export function shouldReport(message: string, stack?: string | null) {
  const text = message.trim();
  if (!text) return false;
  if (KEEP.some((r) => r.test(text))) return true;
  if (NOISE.some((r) => r.test(text))) return false;
  if (stack && /chrome-extension:|moz-extension:|safari-web-extension:/.test(stack)) return false;
  return true;
}

/** Strip ids, numbers and query strings so the same bug groups together. */
export function normalizeMessage(message: string) {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\?[^\s'")]*/g, "")
    .replace(/\b\d{3,}\b/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

/** Group by message and the route pattern (ids removed). */
export function errorFingerprint(message: string, route: string) {
  const path = route.split("?")[0]!.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id").replace(/\/\d+(?=\/|$)/g, "/:n");
  return `${normalizeMessage(message)}|${path}`.slice(0, 400);
}
