import { askConfirm } from "@/components/confirm-host";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { adminSetTemporaryPassword } from "@/lib/recovery.functions";

/** Site admin: give a locked-out member a temporary password to read out to them. */
export function AdminPasswordReset({ userId, name }: { userId: string; name: string }) {
  const reset = useServerFn(adminSetTemporaryPassword);
  const [temp, setTemp] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!(await askConfirm({ title: `Set a temporary password for ${name}?`, description: "Their current password stops working.", confirmLabel: "Set password", destructive: true }))) return;
    setBusy(true);
    try {
      setTemp((await reset({ data: { userId } })).password);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reset the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-1 p-3">
      <p className="flex items-center gap-2 text-sm font-bold"><KeyRound className="h-4 w-4" />Password help</p>
      <p className="text-[11px] text-muted-foreground">
        Only for someone who has confirmed to you they're locked out. Send them the temporary password privately and ask them to change it in Password &amp; security.
      </p>
      {temp ? (
        <p className="rounded-md bg-surface-2 p-2 text-center font-mono text-base font-bold">{temp}</p>
      ) : (
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void run()}>{busy ? "Resetting…" : "Set temporary password"}</Button>
      )}
    </div>
  );
}
