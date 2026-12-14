import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Gauge, Palette } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setAppDesign } from "@/lib/design.functions";
import { setSiteDesign, useDesignChoice } from "@/components/design-mode";
import { SPEED_READOUT_KEY, setSpeedReadout } from "@/components/app-worker";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { setSpeedSwitch, speedSwitchesQuery } from "@/lib/speed-switches.functions";
import { DEFAULT_MODES, rememberSpeedSwitches, SPEED_SWITCHES, SPEED_SWITCH_NAMES, speedOn, type SpeedMode, type SpeedSwitch } from "@/lib/speed-switches";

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

/** Site Admin: on-screen launch/screen timings for this device only. */
export function SpeedReadoutSwitch() {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem(SPEED_READOUT_KEY) === "1"); } catch { /* ignore */ } }, []);
  const toggle = () => { const next = !on; setOn(next); setSpeedReadout(next); };
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Gauge className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Speed readout</p></div>
      <p className="text-xs text-muted-foreground">Shows a small box on this device with how long the app took to open, the last screen's load time, and how many code files came from the phone instead of the internet. Only you see it.</p>
      <Button type="button" variant={on ? "default" : "outline"} aria-pressed={on} onClick={toggle}>{on ? "On — tap to hide" : "Show speed readout"}</Button>
    </div>
  );
}

const MODE_WORD: Record<SpeedMode, string> = { off: "Off", admin: "Admin only", everyone: "Everyone" };

/**
 * Site Admin: the speed pass switches (lib/speed-switches.ts). Each one is Off, Admin only or
 * Everyone, and a phone picks a change up on the launch AFTER it hears about it.
 */
export function SpeedSwitches() {
  const qc = useQueryClient();
  const q = useQuery(speedSwitchesQuery(true));
  const save = useServerFn(setSpeedSwitch);
  const [busy, setBusy] = useState<SpeedSwitch | null>(null);
  const modes = q.data?.modes ?? DEFAULT_MODES;
  const pick = async (name: SpeedSwitch, mode: SpeedMode) => {
    if (modes[name] === mode) return;
    setBusy(name);
    try {
      const res = await save({ data: { name, mode } });
      qc.setQueryData(["speed-switches"], res);
      rememberSpeedSwitches(res.modes, true);
      toast.success(`${MODE_WORD[mode]}. Phones pick it up the next time they open the app after this one.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the switch.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Gauge className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Speed switches</p></div>
      <p className="text-xs text-muted-foreground">Each speed change can be Off, on for you only, or on for everyone. A change reaches a phone the second time it opens the app after you switch it: the first launch hears about it, the next one uses it. To roll one back, set it to Off.</p>
      {SPEED_SWITCH_NAMES.map((name) => (
        <div key={name} className="space-y-1.5 border-t border-border pt-3">
          <p className="text-sm font-semibold">{SPEED_SWITCHES[name].title}</p>
          <p className="text-xs text-muted-foreground">{SPEED_SWITCHES[name].blurb}</p>
          <div className="grid grid-cols-3 gap-2">
            {(["off", "admin", "everyone"] as const).map((m) => (
              <Button key={m} type="button" size="sm" variant={modes[name] === m ? "default" : "outline"} aria-pressed={modes[name] === m} disabled={busy === name || q.isLoading} onClick={() => void pick(name, m)}>
                {MODE_WORD[m]}
              </Button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">On this phone right now: {speedOn(name) ? "in use" : "not in use"}.</p>
        </div>
      ))}
    </div>
  );
}
