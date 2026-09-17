import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { myAccountState, updateMyProfile } from "@/lib/profile.functions";
import { usernameProblem, USERNAME_MAX, USERNAME_RULE } from "@/lib/account.functions";

/**
 * Usernames are now 4-12 characters. Anyone whose old name breaks that rule
 * picks a new one the next time they open the app.
 */
export function UsernameGate() {
  const { user } = useAuth();
  const load = useServerFn(myAccountState);
  const save = useServerFn(updateMyProfile);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const state = useQuery({
    queryKey: ["account-state", user?.userId ?? "anon"],
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
    queryFn: () => load({}),
  });

  if (!user || done || !state.data?.mustRename) return null;

  const submit = async () => {
    const problem = usernameProblem(name);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      await save({ data: { username: name } });
      toast.success("Username updated");
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save that username.");
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-background/98 px-5 pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface-1 p-5">
        <h2 className="text-lg font-extrabold uppercase tracking-tight">Pick a new username</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Usernames changed: {USERNAME_RULE} Yours doesn't fit any more, so choose one now. This
          one is free — the usual 30-day wait doesn't apply.
        </p>
        <Input
          value={name}
          maxLength={USERNAME_MAX}
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Username"
          className="mt-4"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
          }}
        />
        <Button className="mt-3 h-11 w-full" disabled={busy} onClick={() => void submit()}>
          {busy ? "Saving…" : "Save username"}
        </Button>
      </div>
    </div>
  );
}
