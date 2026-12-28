/** Career — the last step of making him: his name, his town and where he comes from. Shared by both ways of building him. */
import type { Build, BuilderTable, CareerPlayer, CareerSport } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { overallFor } from "@/lib/career/open";
import { feet } from "@/lib/career/stats";
import { useArcade } from "./arcade-place";
import { Chips } from "./bits";
import { Figure } from "./figure";

const TOWNS = ["Akron", "Baton Rouge", "Compton", "Dayton", "Fresno", "Gary", "Macon", "Mobile", "Newark", "Oakland", "Pensacola", "Tulsa"];
export interface Who {
  first: string;
  last: string;
  num: string;
  town: string;
}
/** The numbers somebody at his position wears. */
const WEARS: Record<string, [number, number][]> = {
  QB: [[1, 19]], RB: [[20, 39], [1, 9]], WR: [[1, 19], [80, 89]], TE: [[80, 89], [40, 49]], EDGE: [[90, 99], [50, 59]], LB: [[40, 59], [0, 9]], CB: [[20, 39], [1, 9]], S: [[20, 39], [1, 9]],
};
export function numberFor(sport: CareerSport, pos?: string): string {
  const range = (pos && WEARS[pos]) || (sport === "nba" ? [[0, 45]] : [[1, 49]]);
  const [lo, hi] = range[Math.random() < 0.7 ? 0 : range.length - 1]!;
  return String(lo! + Math.floor(Math.random() * (hi! - lo! + 1)));
}
/** Only his name is asked for. The rest is filled in, and can be changed. */
export const newWho = (sport: CareerSport, pos?: string): Who => ({ first: "", last: "", num: numberFor(sport, pos), town: TOWNS[Math.floor(Math.random() * TOWNS.length)]! });

export function NameStep({ kit, table: t, build, preview, colors, who, onWho, origin, onOrigin }: { kit: Kit; table: BuilderTable; build: Build; preview: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">; colors: { c: string; c2: string; word: string }; who: Who; onWho: (w: Who) => void; origin: string; onOrigin: (id: string) => void }) {
  const from = kit.world.origins.find((o) => o.id === origin);
  // (The arcade look's careers: his play decides what kind of prospect he is, nobody picks it. lib/career/prospect.ts)
  const picks = !useArcade();
  const grown = overallFor(t, build, build.ceil);
  return (
    <div className="grid gap-3.5">
      <Figure player={preview} colors={colors} shot="body" className="cr-mk-name-man" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name" value={who.first} max={14} onChange={(first) => onWho({ ...who, first })} />
        <Field label="Last name" value={who.last} max={16} onChange={(last) => onWho({ ...who, last })} />
      </div>
      <div className="grid grid-cols-[1fr_6.5rem] gap-3">
        <Field label="Hometown" value={who.town} max={24} onChange={(town) => onWho({ ...who, town })} />
        <Field label="Number" value={who.num} max={2} number onChange={(num) => onWho({ ...who, num: num.replace(/\D/g, "") })} />
      </div>
      {picks && <div className="min-w-0">
        <span className="rx-set-h mb-1.5 block">His story so far</span>
        <Chips label="Where he comes from" value={origin} options={kit.world.origins.map((o) => ({ v: o.id, label: o.name }))} onPick={onOrigin} />
      </div>}
      {picks && <p className="px-1 text-[14px] leading-snug text-muted-foreground">{from?.note}</p>}
      <p className="px-1 text-[14px] leading-snug text-muted-foreground">
        {t.archetype(build).name}, {feet(build.body.ht)}, {build.body.wt} lb. He starts {build.open ? "at 60" : `around ${overallFor(t, build, t.start(build, 17))}`} overall and can grow to {grown}. Big moments in his career can take him higher.
      </p>
    </div>
  );
}

function Field({ label, value, max, number, onChange }: { label: string; value: string; max: number; number?: boolean; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="rx-set-h">{label}</span>
      <input value={value} maxLength={max} inputMode={number ? "numeric" : "text"} autoComplete="off" autoCorrect="off" autoCapitalize="words" onChange={(e) => onChange(e.target.value)} className="cr-input" />
    </label>
  );
}
