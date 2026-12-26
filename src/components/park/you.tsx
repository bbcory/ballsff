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

/** Him: his face, his name, who else he could be, and what he wears. */
export function YouCard({
  sport,
  picks,
  you,
  onPick,
  onCloset,
}: {
  sport: CareerSport;
  picks: ParkPick[];
  you: number | null;
  onPick: (slot: number | null) => void;
  onCloset: () => void;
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
    <div className="mt-4 rounded-2xl border border-border bg-surface p-3">
      <div className="flex items-center gap-3">
        <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-background font-display text-2xl">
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
      <div className={`mt-3 grid gap-2 ${picks.length ? "grid-cols-2" : ""}`}>
        <button
          type="button"
          onClick={onCloset}
          className="min-h-11 rounded-xl border border-border px-3 text-[15px] font-bold"
        >
          Closet
        </button>
        {picks.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="min-h-11 rounded-xl border border-border px-3 text-[15px] font-bold"
          >
            Change player
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Who you are">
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
                className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3 text-left ${slot === you ? "border-primary bg-primary/15" : "border-border bg-background"}`}
              >
                <span className="min-w-0 truncate text-[15px] font-bold">{p?.name ?? "You"}</span>
                <span className="shrink-0 text-[13px] text-muted-foreground">
                  {p ? `${p.pos}, ${p.team}` : "A player to try it with"}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
