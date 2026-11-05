import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Palette } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setAppDesign } from "@/lib/design.functions";
import { applyDesign, useDesignMode } from "@/components/design-mode";

/** Site Admin: Premium (default) or Classic for the whole app. */
export function DesignSwitch() {
  const mode = useDesignMode();
  const save = useServerFn(setAppDesign);
  const [busy, setBusy] = useState(false);
  const pick = async (next: "premium" | "classic") => {
    if (next === mode) return;
    setBusy(true);
    try {
      await save({ data: { mode: next } });
      applyDesign(next);
      toast.success(next === "classic" ? "Everyone is on the classic design." : "Everyone is on the premium design.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't switch the design.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Palette className="h-4.5 w-4.5 text-primary" /><p className="font-bold">App design</p></div>
      <p className="text-xs text-muted-foreground">Switches the look for everyone. Open apps update within a minute; nothing else changes.</p>
      <div className="grid grid-cols-2 gap-2">
        {(["premium", "classic"] as const).map((m) => (
          <Button key={m} type="button" variant={mode === m ? "default" : "outline"} disabled={busy} aria-pressed={mode === m} onClick={() => void pick(m)}>
            {m === "premium" ? "Premium" : "Classic"}
          </Button>
        ))}
      </div>
    </div>
  );
}
