/** Settings: the one Sound and Vibration for everything played (new look). The same rows the games' own settings show. */
import { useEffect, useState } from "react";
import { setGameSound } from "@/components/rebuild/gameday/sound";
import { VolumeSliders } from "@/components/rebuild/gameday/audio/volume-sliders";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { buzzOn, setSwitches, soundKept } from "@/lib/switches";

export function GameSound({ className = "" }: { className?: string }) {
  // (Read after the first paint: the server knows nothing of this phone.)
  const [at, setAt] = useState<{ sound: boolean; buzz: boolean } | null>(null);
  useEffect(() => void (arcadeOn() && setAt({ sound: soundKept("football"), buzz: buzzOn("football") })), []);
  if (!at) return null;
  const set = (next: Partial<typeof at>) => {
    setSwitches(next);
    if (next.sound !== undefined) setGameSound(next.sound);
    setAt({ ...at, ...next });
  };
  return (
    <section className={`panel p-4 ${className}`}>
      <h2 className="text-sm font-semibold">Games: sound and vibration</h2>
      <p className="text-[11px] text-muted-foreground">Both sports, the Park and the City.</p>
      {(["sound", "buzz"] as const).map((k) => (
        <div key={k}>
          <button type="button" role="switch" aria-checked={at[k]} onClick={() => set({ [k]: !at[k] })} className="flex h-11 w-full items-center justify-between text-sm font-semibold">
            {k === "sound" ? "Sound" : "Vibration"}
            <span className={at[k] ? "text-primary" : "text-muted-foreground"}>{at[k] ? "On" : "Off"}</span>
          </button>
          {k === "sound" && at.sound && <VolumeSliders />}
        </div>
      ))}
    </section>
  );
}
