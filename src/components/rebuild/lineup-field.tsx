/**
 * Football franchise, the new look: the lineup as it stands on the field, ball on top, with the formations to pick from (lib/rebuild/formations.ts). Tap a man to change who plays there. One depth chart
 * for all of them, as in the games; only the fullback, whom no depth chart has, is kept by himself (`save.fullback`).
 */
import { useEffect, useRef, useState } from "react";
import { isActive, type Lineup } from "@/lib/rebuild/depth";
import { blocks, DEF_FORMS, frontOf, fullbacks, OFF_FORMS, setOf, standing, type DefForm, type FieldSpot, type OffForm } from "@/lib/rebuild/formations";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import { Chips, Face, lastName, Sheet } from "./kit";
import { Plate, PlayerRow } from "./ui";

/** A man's room on the field: rows of so many pixels. */
const ROW = 98, TOP = 26;

export function LineupField({ save, unit, lineup, onSpot, update, openPlayer }: { save: RebuildSave; unit: "off" | "def"; lineup: Lineup; onSpot: (s: FieldSpot) => void; update: (fn: (s: RebuildSave) => void) => void; openPlayer: (id: string) => void }) {
  const staff = save.staff?.[save.team];
  const [off, setOff] = useState<OffForm>(() => setOf(staff?.off));
  const [def, setDef] = useState<DefForm>(() => frontOf(staff?.def));
  const [fb, setFb] = useState(false);
  const team = save.teams[save.team], roster = rosterOf(save, save.team);
  const form = unit === "off" ? OFF_FORMS.find((f) => f.id === off)! : DEF_FORMS.find((f) => f.id === def)!;
  const men = standing(form, lineup, depthOf(save, save.team), roster, save.fullback);
  const rb2 = lineup.RB[1];
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [off, def, unit]);
  return (
    <>
      <div ref={row} className="mt-3">
        {unit === "off" ? <Chips value={off} onChange={setOff} options={OFF_FORMS.map((f) => ({ v: f.id, label: f.name }))} /> : <Chips value={def} onChange={setDef} options={DEF_FORMS.map((f) => ({ v: f.id, label: f.name }))} />}
      </div>
      <div className="rb-field ps-field mt-2" style={{ height: TOP + ROW * 3 }}>
        <i className="rb-scrimmage" aria-hidden />
        {men.map(({ spot, p, at }) => (
          <button
            key={`${spot.pos}${spot.i}${spot.label}`}
            type="button"
            aria-label={`${spot.label}: ${p ? `${p.n}, ${at}` : "nobody"}`}
            data-extra={spot.extra ? "1" : undefined}
            onClick={() => (spot.pos === "FB" ? setFb(true) : onSpot(spot))}
            style={{ left: `${spot.x}%`, top: TOP + spot.y * ROW }}
          >
            <span>{spot.label}</span>
            <span className="relative">
              {p ? <Face p={p} team={team} size={42} /> : <span className="block h-[42px] w-[42px] rounded-md border border-dashed border-border" />}
              {p && <Plate v={at} size="sm" className="absolute -bottom-1.5 -right-2.5" />}
            </span>
            <b className={p?.inj && p.inj.w > 0 ? "text-destructive" : ""}>{p ? lastName(p.n) : "Empty"}</b>
          </button>
        ))}
      </div>
      <p className="ps-note mt-2 text-xs text-muted-foreground">
        {form.note}
        {!form.inGames && (
          <span className="ps-ring-means">
            <i aria-hidden /> Not in games
          </span>
        )}
      </p>
      {unit === "off" && rb2 && (
        <button type="button" onClick={() => onSpot({ pos: "RB", i: 1, label: "RB2", x: 0, y: 0 })} className="ps-paper ps-second mt-2 flex w-full items-center gap-2.5 text-left">
          <Face p={rb2} team={team} size={34} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-sm">{rb2.n}</b>
            <span className="block text-xs text-muted-foreground">Second back, about a third of the carries</span>
          </span>
          <Plate v={lineup.rating.get(rb2.id) ?? rb2.ovr} />
        </button>
      )}
      {fb && (
        <Sheet title="Fullback" onClose={() => setFb(false)}>
          <p className="mb-2 text-sm text-muted-foreground">Nobody is listed as a fullback, so a back or a tight end stands there. The number is how well he blocks.</p>
          <div className="rb-list">
            {fullbacks(roster.filter(isActive), lineup).map((p: Player) => {
              const on = men.some((m) => m.spot.pos === "FB" && m.p?.id === p.id);
              return (
                <div key={p.id} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <PlayerRow p={p} team={team} sub={`${p.arch} · Age ${p.age}`} right={<Plate v={Math.round(blocks(p))} />} onClick={() => openPlayer(p.id)} />
                  </div>
                  <button
                    type="button"
                    disabled={on}
                    onClick={() => {
                      update((x) => void (x.fullback = p.id));
                      setFb(false);
                    }}
                    className="h-9 w-[4.6rem] shrink-0 bg-foreground text-xs font-semibold text-background"
                  >
                    {on ? "There now" : "Pick"}
                  </button>
                </div>
              );
            })}
          </div>
        </Sheet>
      )}
    </>
  );
}
