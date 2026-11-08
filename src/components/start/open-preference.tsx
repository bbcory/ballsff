import { useEffect, useState } from "react";
import { DoorOpen } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { openerEnabled, setOpenerEnabled } from "@/components/start/daily-opener";

import { clearEntryDefault, getEntryDefault, setEntryDefault, type EntryDestination } from "@/lib/entry-preference";
import { cn } from "@/lib/utils";

const OPTIONS: Array<{ value: EntryDestination; label: string; hint: string }> = [
  { value: "choose", label: "Home", hint: "Matchups, live games and every section" },
  { value: "fantasy", label: "Fantasy", hint: "Straight into your league" },
  { value: "live", label: "Live", hint: "Straight into scores" },
];

/** Settings: where BB Sports opens. Same device setting the start screen's press-and-hold writes. */
export function OpenPreference() {
  const [value, setValue] = useState<EntryDestination>("choose");
  const [opener, setOpener] = useState(false);
  useEffect(() => {
    setValue(getEntryDefault());
    setOpener(openerEnabled());
  }, []);
  const pick = (v: EntryDestination) => {
    setValue(v);
    if (v === "choose") clearEntryDefault();
    else setEntryDefault(v);
  };
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0]!;
  return (
    <section className="panel mt-4 p-4">
      <div className="mb-3 flex items-center gap-2">
        <DoorOpen className="h-5 w-5 text-primary" />
        <div>
          <h2 className="text-sm font-semibold">When the app opens</h2>
          <p className="text-[11px] text-muted-foreground">On this device. Tip: press and hold Fantasy or Live on Home.</p>
        </div>
      </div>
      <div role="radiogroup" aria-label="When the app opens" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => pick(o.value)}
            className={cn(
              "h-9 rounded-lg text-[12px] font-bold uppercase tracking-wide",
              value === o.value ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">{current.hint}</p>
      <label className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
        <span>
          <span className="block text-[13px] font-semibold">Daily opener</span>
          <span className="block text-[11px] text-muted-foreground">Once a day on Home: last result, your week and what needs you, as quick full-screen slides.</span>
        </span>
        <Switch checked={opener} onCheckedChange={(on) => { setOpener(on); setOpenerEnabled(on); }} aria-label="Daily opener" />
      </label>
    </section>
  );
}
