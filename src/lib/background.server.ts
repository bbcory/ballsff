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
 * Runs work after the response is sent when the worker allows it (Cloudflare waitUntil).
 * Returns true when it was handed off; false means the caller should await `work` itself.
 */
export function runInBackground(work: () => Promise<unknown>): boolean {
  const waitUntil = findWaitUntil();
  if (!waitUntil) return false;
  waitUntil(work().catch(() => undefined));
  return true;
}
