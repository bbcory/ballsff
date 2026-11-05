import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Palette } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setAppDesign } from "@/lib/design.functions";
import { setSiteDesign, useDesignChoice } from "@/components/design-mode";

/** Site Admin: the default look (Premium unless changed). Personal picks still win. */
export function DesignSwitch() {
  const mode = useDesignChoice().site;
  const save = useServerFn(setAppDesign);
  const [busy, setBusy] = useState(false);
  const pick = async (next: "premium" | "classic") => {
    if (next === mode) return;
    setBusy(true);
    try {
      await save({ data: { mode: next } });
      setSiteDesign(next);
      toast.success(next === "classic" ? "Classic is now the default look." : "Premium is now the default look.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't switch the design.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Palette className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Default app design</p></div>
      <p className="text-xs text-muted-foreground">The look everyone gets unless they picked their own in Appearance. Open apps update within a minute; nothing else changes.</p>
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
