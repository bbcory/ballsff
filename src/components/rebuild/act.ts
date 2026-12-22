/** Rebuild — run a front-office action on the save and tell the user how it went. */
import { toast } from "sonner";
import type { Result } from "@/lib/rebuild/office";
import type { RebuildSave } from "@/lib/rebuild/season";

type Update = (fn: (s: RebuildSave) => void) => void;

export function act(update: Update, fn: (s: RebuildSave) => Result, done: string): boolean {
  let r: Result = { ok: false, why: "Something went wrong." };
  update((s) => {
    r = fn(s);
  });
  const res = r as Result;
  if (res.ok) toast.success(res.note ? `${done} ${res.note}` : done);
  else toast.error(res.why);
  return res.ok;
}
