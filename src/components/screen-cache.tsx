import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { clearPersisted, isPersistable, persistedOwner, restore, startPersisting } from "@/lib/persist-cache";

/** Restores remembered screens on launch and keeps them saved for this account. */
export function ScreenCache() {
  const qc = useQueryClient();
  const { ready, user } = useAuth();
  const restoredFor = useRef<string | null>(null);

  // Paint right away for the account that used this device last. Done while this component first
  // renders (it sits above every screen), so the copies are in place before any screen asks for data;
  // as an effect it ran after the screens had already drawn once without them.
  useState(() => {
    if (typeof window === "undefined") return null;
    const owner = persistedOwner();
    if (owner) {
      restore(qc, owner);
      restoredFor.current = owner;
    }
    return null;
  });

  useEffect(() => {
    if (!ready) return;
    const id = user?.id ?? null;
    if (restoredFor.current && restoredFor.current !== id) {
      // Different account (or signed out): drop the other person's copies.
      qc.removeQueries({ predicate: (q) => isPersistable(q.queryKey) });
      clearPersisted();
      restoredFor.current = null;
    }
    if (!id) return;
    if (restoredFor.current !== id) {
      restore(qc, id);
      restoredFor.current = id;
    }
    return startPersisting(qc, id);
  }, [ready, user?.id, qc]);

  return null;
}
