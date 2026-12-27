import { getRequest } from "@tanstack/react-start/server";

type WaitUntil = (p: Promise<unknown>) => void;

/** The worker's waitUntil for this request, or null when the runtime doesn't expose one. */
function findWaitUntil(): WaitUntil | null {
  try {
    const req = getRequest() as unknown as {
      waitUntil?: WaitUntil;
      runtime?: { cloudflare?: { context?: { waitUntil?: WaitUntil } } };
    };
    if (typeof req?.waitUntil === "function") return req.waitUntil.bind(req);
    const ctx = req?.runtime?.cloudflare?.context;
    if (ctx && typeof ctx.waitUntil === "function") return ctx.waitUntil.bind(ctx);
  } catch {
    /* outside a request */
  }
  return null;
}

/**
 * For HEAVY work (a rebuild) a screen's answer doesn't need: starts a moment later, so the answer goes out first.
 * A server request has one thread and a handful of database connections, and a rebuild started before the reply
 * takes both, so the reply crawled behind it (Dec 26, 2026: a ready copy took 0.4 s alone, 1.5 s with a rebuild beside it).
 * Same return as runInBackground: false means nothing was started and the caller decides.
 */
export function runAfterReply(work: () => Promise<unknown>, delayMs = 400): boolean {
  return runInBackground(() => new Promise<void>((resolve) => setTimeout(resolve, delayMs)).then(work));
}

/**
 * Runs work after the response is sent when the worker allows it (Cloudflare waitUntil).
 * Returns true when it was handed off; false means the caller should await `work` itself.
 */
export function runInBackground(work: () => Promise<unknown>): boolean {
  const waitUntil = findWaitUntil();
  if (!waitUntil) return false;
  waitUntil(work().catch(() => undefined));
  return true;
}
