/**
 * Rebuild — who's in the beta. Site admin only: find an account, let it in or
 * take it out. A tester sees Rebuild in their menu and can host online games;
 * they get no admin powers.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { rebuildFindPeople, rebuildTesters, setRebuildTester, type BetaPerson } from "@/lib/rebuild-beta.functions";

export function BetaTesters({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const listFn = useServerFn(rebuildTesters);
  const findFn = useServerFn(rebuildFindPeople);
  const setFn = useServerFn(setRebuildTester);
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["rebuild-testers"], queryFn: () => listFn() });
  const found = useQuery({ queryKey: ["rebuild-find", q], queryFn: () => findFn({ data: { q } }), enabled: q.trim().length >= 2, staleTime: 15_000 });
  const set = useMutation({
    mutationFn: (v: { user: string; on: boolean }) => setFn({ data: v }),
    onSuccess: () => (setErr(null), void qc.invalidateQueries({ queryKey: ["rebuild-testers"] }), void qc.invalidateQueries({ queryKey: ["rebuild-find"] })),
    onError: (e: Error) => setErr(e.message),
  });
  const row = (p: BetaPerson, action: "add" | "remove") => (
    <div key={p.id} className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{p.name}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{p.username ? `@${p.username}` : "No username"}</span>
      </span>
      {action === "remove" ? (
        <button type="button" disabled={set.isPending} onClick={() => set.mutate({ user: p.id, on: false })} className="h-9 shrink-0 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground disabled:opacity-50">
          Remove
        </button>
      ) : p.tester ? (
        <span className="shrink-0 text-xs font-semibold text-muted-foreground">Has access</span>
      ) : (
        <button type="button" disabled={set.isPending} onClick={() => set.mutate({ user: p.id, on: true })} className="h-9 shrink-0 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
          Give access
        </button>
      )}
    </div>
  );
  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="font-display text-xl">Beta testers</div>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-primary">
          Done
        </button>
      </div>
      <p className="text-xs text-muted-foreground">People you let in see Rebuild in their menu and can play everything in it, online included. They get a pop-up when you add them. They don't get any admin powers.</p>
      {list.data && !list.data.ready && <div className="mt-2 rounded-xl border border-primary/50 bg-primary/10 p-3 text-xs">One step left: Publish in Lovable so the beta role is added to the database (migration 0284). Then this works.</div>}
      {err && <div className="mt-2 rounded-xl border border-destructive/50 p-3 text-xs">{err}</div>}
      {/* 16px text: anything smaller makes iPhones zoom in on focus. */}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find someone by name or username" autoCapitalize="none" autoCorrect="off" className="mt-3 h-12 w-full rounded-xl border border-border bg-background px-3 text-base" />
      {q.trim().length >= 2 && (
        <div className="mt-2 space-y-1">
          {found.isLoading && <p className="text-xs text-muted-foreground">Searching…</p>}
          {found.data && found.data.length === 0 && <p className="text-xs text-muted-foreground">Nobody by that name.</p>}
          {(found.data ?? []).map((p) => row(p, "add"))}
        </div>
      )}
      <div className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">In the beta now{list.data ? ` · ${list.data.people.length}` : ""}</div>
      <div className="mt-1 space-y-1">
        {list.isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
        {list.data && list.data.people.length === 0 && <p className="text-xs text-muted-foreground">Nobody yet. You always have access.</p>}
        {(list.data?.people ?? []).map((p) => row(p, "remove"))}
      </div>
    </div>
  );
}
