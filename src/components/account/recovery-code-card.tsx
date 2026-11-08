import { askConfirm } from "@/components/confirm-host";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { createRecoveryCode, getRecoveryStatus } from "@/lib/recovery.functions";

/** Security page card: make or replace the one-time code used to reset a forgotten password. */
export function RecoveryCodeCard() {
  const qc = useQueryClient();
  const status = useServerFn(getRecoveryStatus);
  const create = useServerFn(createRecoveryCode);
  const q = useQuery({ queryKey: ["recovery-status"], queryFn: () => status() });
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function make() {
    if (q.data?.hasCode && !(await askConfirm({ title: "Replace your recovery code?", description: "The old one will stop working.", confirmLabel: "Replace" }))) return;
    setBusy(true);
    try {
      const res = await create({});
      setCode(res.code);
      void qc.invalidateQueries({ queryKey: ["recovery-status"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make a recovery code.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Copied");
    } catch {
      toast.error("Couldn't copy. Write it down instead.");
    }
  }

  return (
    <section className="mt-4 rounded-lg border border-border bg-surface-1 p-4">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase"><KeyRound className="h-4 w-4" />Recovery code</h2>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        If you forget your password, this code lets you set a new one from the sign-in screen. Each code works once. Keep it somewhere safe, like your notes or password manager.
      </p>
      {code ? (
        <div className="mt-3 space-y-2">
          <p className="rounded-md border border-primary/40 bg-primary/10 p-3 text-center font-mono text-lg font-bold tracking-wider">{code}</p>
          <p className="text-[11px] text-warning">This is the only time it's shown. Save it now.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => void copy()}><Copy className="mr-2 h-4 w-4" />Copy</Button>
            <Button onClick={() => setCode(null)}>I saved it</Button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-2 text-xs">
            {q.isPending ? "Checking…" : q.data?.hasCode ? `You have a code, made ${new Date(q.data.createdAt!).toLocaleDateString()}.` : "You don't have a recovery code yet."}
          </p>
          <Button className="mt-3 h-11 w-full" variant={q.data?.hasCode ? "outline" : "default"} disabled={busy || q.isPending} onClick={() => void make()}>
            {busy ? "Making…" : q.data?.hasCode ? "Replace code" : "Make a recovery code"}
          </Button>
        </>
      )}
    </section>
  );
}
