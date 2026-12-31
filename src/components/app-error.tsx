import { onAdmin, said } from "@/lib/shown-toasts";
import { useContext, useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { browserStorage, signOutEverywhereOrLocal } from "@/lib/session-keeper";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { reportClientError } from "@/lib/client-error-report";
import { isStaleBuildError, reloadForNewBuild } from "@/lib/stale-build";
import { recoverFromSavedCopy } from "@/lib/persist-cache";
import { QueryClientContext, type QueryClient } from "@tanstack/react-query";

function errorText(error: unknown): string {
  if (error instanceof Response) return `Request failed (${error.status})`;
  if (error instanceof Error) return error.message;
  return String(error ?? "Something went wrong.");
}

/** Session problems are the most common cause: expired or half-written tokens. */
function looksLikeAuthProblem(error: unknown): boolean {
  if (error instanceof Response) return error.status === 401 || error.status === 403;
  const message = errorText(error).toLowerCase();
  return (
    message.includes("unauthorized") ||
    message.includes("not signed in") ||
    message.includes("jwt") ||
    message.includes("401")
  );
}

/**
 * Full-screen recovery card. "Try again" re-runs the failed data, and a hard
 * reset clears the stored session so a stale login can't trap someone on this
 * screen forever.
 */
export function AppError({
  error,
  reset,
  boundary,
}: {
  error: unknown;
  reset: () => void;
  boundary: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary });
    if (!looksLikeAuthProblem(error)) reportClientError(error, { boundary });
  }, [error, boundary]);

  // A screen file from before the last Publish: reload once to get the new build.
  const staleBuild = isStaleBuildError(error);
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    if (staleBuild && reloadForNewBuild()) setReloading(true);
  }, [staleBuild]);
  // A saved copy from the phone was on screen when this broke: drop it and load the screen fresh,
  // instead of showing an error for data the server would have replaced a moment later.
  // (The root draws this screen in place of the app, outside the query provider: `useQueryClient` would
  // crash it there. The router holds the same client.)
  const qc = useContext(QueryClientContext) ?? (router.options.context as { queryClient?: QueryClient } | undefined)?.queryClient;
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    if (staleBuild || !qc) return;
    if (!recoverFromSavedCopy(qc)) return;
    setRecovering(true);
    reset();
    void router.invalidate();
  }, [error, staleBuild, qc, reset, router]);
  const authProblem = looksLikeAuthProblem(error);
  // Brand-new accounts have no league yet: send them to the create/join hub
  // instead of stranding them on an error screen.
  const needsLeague = errorText(error).toLowerCase().includes("join or create a league");

  useEffect(() => {
    if (!needsLeague) return;
    if (window.location.pathname === "/leagues") return;
    window.location.replace("/leagues");
  }, [needsLeague]);

  if (reloading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Updating to the newest version…</p>
      </div>
    );
  }
  if (recovering) return <div className="min-h-[70vh]" />;
  if (needsLeague) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Taking you to your leagues…</p>
      </div>
    );
  }

  const resetSession = async () => {
    setBusy(true);
    await signOutEverywhereOrLocal(supabase.auth, browserStorage());
    try {
      window.localStorage.removeItem("bb-active-league");
      window.sessionStorage.clear();
    } catch {
      /* ignore */
    }
    window.location.replace("/login");
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {authProblem
            ? "Your sign-in looks out of date. Signing in again usually fixes it."
            : (said(errorText(error), "Something broke on this screen. Try again.") as string)}
        </p>
        {onAdmin() && <p className="mt-2 break-words text-xs text-muted-foreground">{errorText(error)}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              void router.invalidate();
              reset();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Try again
          </button>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground"
          >
            Reload app
          </button>
          <button
            disabled={busy}
            onClick={() => void resetSession()}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-muted-foreground disabled:opacity-60"
          >
            Sign in again
          </button>
        </div>
      </div>
    </div>
  );
}
