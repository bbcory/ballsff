/** Who he is in Park, both sports: one of his own career players on this phone, or the stand-in. The card on the page, and what it remembers. */
import { lazy, Suspense, useEffect, useState } from "react";
import { User } from "lucide-react";
import type { CareerPlayer, CareerSport } from "@/lib/career/contract";
import { loadCareer } from "@/lib/career/store";
import { parkPicks, type ParkPick } from "@/lib/park/game/squad";
import { keepYou, phone, whoIsYou } from "@/lib/park/kept";

/** His career player, drawn. (Brings the 3D with it, so only where there is one.) */
const Face = lazy(() => import("@/components/career/figure").then((m) => ({ default: m.Figure })));

/** (Until he says otherwise he is the first of his own players. One he has deleted since is nobody.) */
const slotOf = (picks: readonly ParkPick[], said: number | null | undefined): number | null =>
  said === null ? null : (picks.find((p) => p.slot === said)?.slot ?? picks[0]?.slot ?? null);

export function useYou(sport: CareerSport) {
  const [picks, setPicks] = useState<ParkPick[]>([]);
  const [said, setSaid] = useState(() => whoIsYou(phone(), sport));
  useEffect(() => {
    let gone = false;
    parkPicks(sport).then(
      (l) => !gone && setPicks(l),
      () => undefined,
    );
    return () => void (gone = true);
  }, [sport]);
  return {
    picks,
    you: slotOf(picks, said),
    choose: (slot: number | null) => {
      keepYou(phone(), slot, sport);
      setSaid(slot);
    },
    /** The same answer for a tap that comes before his players have been read. */
    sure: async () => slotOf(picks.length ? picks : await parkPicks(sport).catch(() => []), said),
  };
}

/** Him: his face, his name, who else he could be, and what he wears. (Choosing takes the place of the two buttons: nothing below it moves away.) */
export function YouCard({
  sport,
  picks,
  you,
  onPick,
  onCloset,
  slim = false,
}: {
  sport: CareerSport;
  picks: ParkPick[];
  you: number | null;
  onPick: (slot: number | null) => void;
  onCloset: () => void;
  /** One row held sideways: he stands under two cards there. */
  slim?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [man, setMan] = useState<CareerPlayer | null>(null);
  const me = picks.find((p) => p.slot === you);
  useEffect(() => {
    let gone = false;
    setMan(null);
    if (you !== null)
      loadCareer(sport, you).then(
        (s) => !gone && setMan(s?.player ?? null),
        () => undefined,
      );
    return () => void (gone = true);
  }, [sport, you]);
  const all = [...picks.map((p) => p.slot), null];
  return (
    <section className={`flex flex-col rounded-2xl border border-border bg-surface p-3.5 ${slim ? (open ? "landscape:py-2" : "landscape:flex-row landscape:items-center landscape:gap-3 landscape:py-1.5") : ""}`} aria-label="Who you are">
      {/* (In one row the choice takes his place: under it, it would be past the edge.) */}
      <div className={`flex min-w-0 flex-1 items-center gap-3 ${slim && open ? "landscape:hidden" : ""}`}>
        <span className={`relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-background font-display text-2xl ${slim ? "landscape:h-12" : ""}`}>
          {man ? (
            <Suspense fallback={man.num}>
              <Face
                player={man}
                colors={{ c: "#1d4ed8", c2: "#f8fafc", word: "" }}
                shot="face"
                className="h-14 w-14"
              />
            </Suspense>
          ) : (
            (me?.num ?? <User className="h-7 w-7 text-muted-foreground" aria-hidden />)
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-2xl leading-none">
            {me?.name ?? "You"}
          </span>
          <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">
            {me
              ? `Your career player, ${me.pos}`
              : picks.length
                ? "A player to try it with"
                : `Make a ${sport === "nba" ? "basketball" : "football"} player in Career and you play as him here`}
          </span>
        </span>
      </div>
      {!open && (
        <div className={`mt-auto grid gap-2 pt-3 ${picks.length ? "grid-cols-2" : ""} ${slim ? "landscape:mt-0 landscape:w-[17rem] landscape:shrink-0 landscape:pt-0" : ""}`}>
          <button type="button" onClick={onCloset} className="min-h-12 rounded-xl bg-surface-2 px-2 text-[15px] font-bold">
            Closet
          </button>
          {picks.length > 0 && (
            <button type="button" onClick={() => setOpen(true)} className="min-h-12 rounded-xl bg-surface-2 px-2 text-[15px] font-bold">
              Change player
            </button>
          )}
        </div>
      )}
      {open && (
        <div className={`mt-3 grid gap-1.5 ${slim ? "landscape:mt-0 landscape:grid-cols-3" : ""}`} role="radiogroup" aria-label="Who you are">
          {all.map((slot) => {
            const p = picks.find((x) => x.slot === slot);
            return (
              <button
                key={slot ?? "me"}
                type="button"
                role="radio"
                aria-checked={slot === you}
                onClick={() => {
                  onPick(slot);
                  setOpen(false);
                }}
                className={`flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-left ${slot === you ? "bg-foreground text-background" : "bg-surface-2"}`}
              >
                <span className="min-w-0 truncate text-[15px] font-bold">{p?.name ?? "You"}</span>
                <span className="shrink-0 text-[13px] opacity-75">{p ? p.pos : "To try it with"}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
