/**
 * Sends browser errors to the server so the admin gets a daily summary.
 * At most 5 reports per page load, each distinct message once, and nothing
 * the noise filter rejects (extensions, dropped connections).
 */
import { shouldReport } from "./client-errors";

const MAX_PER_LOAD = 5;
const sent = new Set<string>();
let installed = false;

function describe(error: unknown): { message: string; stack: string | null } {
  if (error instanceof Response) return { message: `Response ${error.status}${error.url ? ` at ${error.url}` : ""}`, stack: null };
  if (error instanceof Error) return { message: `${error.name === "Error" ? "" : `${error.name}: `}${error.message}`, stack: error.stack ?? null };
  return { message: typeof error === "string" ? error : String(error), stack: null };
}

export function reportClientError(error: unknown, extra?: { boundary?: string }) {
  if (typeof window === "undefined") return;
  const { message, stack } = describe(error);
  const text = extra?.boundary ? `${message} [${extra.boundary}]` : message;
  if (!shouldReport(message, stack) || sent.has(text) || sent.size >= MAX_PER_LOAD) return;
  sent.add(text);
  void import("./client-errors.functions")
    .then(({ reportClientError: send }) => send({ data: { message: text.slice(0, 1000), stack: stack?.slice(0, 4000) ?? null, route: window.location.pathname, userAgent: navigator.userAgent.slice(0, 400) } }))
    .catch(() => undefined);
}

export function installClientErrorReporting() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => reportClientError(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => reportClientError(e.reason));
}
