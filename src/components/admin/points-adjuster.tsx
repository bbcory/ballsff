import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Coins } from "lucide-react";
import { toast } from "sonner";

import { adminAdjustPoints, adminFindWallets } from "@/lib/points.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/league/section-card";

/** Site admin: look up anyone (you included) and add, subtract or set their BB Points. */
export function PointsAdjuster() {
  const find = useServerFn(adminFindWallets);
  const adjust = useServerFn(adminAdjustPoints);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<{ id: string; name: string; balance: number } | null>(null);
  const [mode, setMode] = useState<"add" | "subtract" | "set">("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const results = useQuery({
    queryKey: ["admin", "wallets", search],
    queryFn: () => find({ data: { search } }),
    staleTime: 10_000,
  });

  const save = useMutation({
    mutationFn: () => {
      if (!picked) throw new Error("Choose a user first.");
      return adjust({ data: { userId: picked.id, mode, amount: Number(amount), reason } });
    },
    onSuccess: (r) => {
      toast.success(`${picked?.name ?? "User"} now has ${r.balance.toLocaleString()} points.`);
      setPicked((p) => (p ? { ...p, balance: r.balance } : p));
      setAmount("");
      setReason("");
      void qc.invalidateQueries({ queryKey: ["admin", "wallets"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
      void qc.invalidateQueries({ queryKey: ["bank"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = picked && amount !== "" && Number.isInteger(Number(amount)) && Number(amount) >= 0 && reason.trim().length > 0;

  return (
    <SectionCard title="BB Points balances" eyebrow="Site admin" icon={Coins} collapsible defaultOpen={false}>
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter the list (optional)" className="mb-2" />
      <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
        {(results.data ?? []).map((u) => (
          <li key={u.id}>
            <button type="button" onClick={() => setPicked(u)}
              className={`flex min-h-11 w-full items-center justify-between px-3 text-left text-sm ${picked?.id === u.id ? "bg-primary/10" : ""}`}>
              <span className="min-w-0 truncate">{u.name}{u.username ? <span className="text-muted-foreground"> @{u.username}</span> : null}</span>
              <span className="shrink-0 font-semibold tabular-nums text-amber-300">{u.balance.toLocaleString()}</span>
            </button>
          </li>
        ))}
        {results.isPending && <li className="px-3 py-4 text-center text-[12px] text-muted-foreground">Loading everyone…</li>}
        {results.isError && (
          <li className="space-y-2 px-3 py-4 text-center text-[12px] text-destructive">
            <p>{results.error instanceof Error ? results.error.message : "Couldn't load the user list."}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void results.refetch()}>Try again</Button>
          </li>
        )}
        {!results.isPending && !results.isError && results.data?.length === 0 && <li className="px-3 py-4 text-center text-[12px] text-muted-foreground">No one found.</li>}
      </ul>

      {picked && (
        <div className="mt-3 space-y-2 rounded-lg border border-border bg-surface-2 p-3">
          <p className="text-sm font-semibold">{picked.name} · <span className="text-amber-300">{picked.balance.toLocaleString()} pts</span></p>
          <div className="flex gap-1">
            {(["add", "subtract", "set"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)}
                className={`h-8 flex-1 rounded-md text-[11px] font-semibold uppercase ${mode === m ? "bg-primary text-primary-foreground" : "bg-surface-3 text-muted-foreground"}`}>
                {m}
              </button>
            ))}
          </div>
          <Input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))} placeholder={mode === "set" ? "New balance" : "Amount"} />
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (shows in their history)" maxLength={140} />
          <Button className="w-full" disabled={!valid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : "Update balance"}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}
