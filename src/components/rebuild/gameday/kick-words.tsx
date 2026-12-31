/** Kicking by hand: the card the first time he meets each kick, and his choices (lib/rebuild/play/kick-prefs.ts). */
import { useEffect, useState } from "react";
import { Pills } from "@/components/rebuild/app/stage";
import { small } from "@/components/rebuild/gameday/small";
import { CARD, kickPrefs, markTold, saveKickPrefs, SHOW, wasTold, WHO, type KickKind } from "@/lib/rebuild/play/kick-prefs";

/** Over the field while he lines the kick up. One sentence, once for each kind of kick; it goes with the kick. */
export function KickCard({ kind }: { kind: KickKind }) {
  const [first] = useState(() => !wasTold(kind));
  useEffect(() => markTold(kind), [kind]);
  if (!first) return null;
  return (
    <div role="status" className="rx-panel pointer-events-none mx-auto w-fit max-w-[300px] rounded-2xl border-2 border-primary bg-background/95 px-3 py-2 text-center text-sm font-semibold leading-snug text-foreground animate-in fade-in">
      {CARD[kind]}
    </div>
  );
}

export function KickSettings() {
  const [p, setP] = useState(kickPrefs);
  const note = `mt-1.5 ${small("text-[11px]")} leading-4 text-muted-foreground`;
  return (
    <div className="mt-2">
      <div className="mb-1 text-xs font-semibold text-muted-foreground">Kicks</div>
      <Pills label="Who kicks" value={p.who} options={WHO} onPick={(who) => setP(saveKickPrefs({ who }))} />
      <p className={note}>{WHO.find((o) => o.v === p.who)?.note}</p>
      {p.who === "me" && (
        <button type="button" aria-pressed={p.xpKicker} onClick={() => setP(saveKickPrefs({ xpKicker: !p.xpKicker }))} className="mt-1.5 flex min-h-10 w-full items-center justify-between rounded-xl border border-border bg-surface px-3 py-1.5 text-left text-sm font-semibold">
          Always let the kicker take extra points
          <span className={`ml-2 rounded-full px-2 py-0.5 ${small("text-[11px]")} ${p.xpKicker ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{p.xpKicker ? "On" : "Off"}</span>
        </button>
      )}
      <div className="mb-1 mt-2 text-xs font-semibold text-muted-foreground">Show kicks</div>
      <Pills label="Show kicks" value={p.show} options={SHOW} onPick={(show) => setP(saveKickPrefs({ show }))} />
      <p className={note}>{SHOW.find((o) => o.v === p.show)?.note}</p>
    </div>
  );
}
