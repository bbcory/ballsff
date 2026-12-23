/** Career — what he looks like and what he wears. Used when you make him and any time after. */
import { useState } from "react";
import { Dices } from "lucide-react";
import type { CareerLook, CareerPlayer, GearPick, GearSlot } from "@/lib/career/contract";
import { FACE_SLIDERS } from "@/lib/rebuild/nba/play/face-shape";
import { BUILD_RANGE, FACE, HAIR, HAIR_COLORS } from "@/lib/rebuild/nba/play/appearance";
import { haptic } from "@/lib/haptics";
import { Chips, Dots, Slide } from "./bits";
import { Figure } from "./figure";
import type { Shot } from "./player3d-view";

export const SKIN = ["#f1cdb0", "#e3b594", "#d29b74", "#c08657", "#a87450", "#8f5f40", "#774b31", "#5f3a26", "#482b1d", "#352016"] as const;
export const DYES = [...Object.values(HAIR_COLORS), "#7d2230", "#2d4f8f", "#2f6b4a", "#c96f9d", "#5a3b82"] as const;
const PAINT = ["#f4f4f2", "#15171c", "#8f959e", "#c8102e", "#1d428a", "#007a33", "#fdb927", "#e56020", "#552583", "#35d0c0", "#ff6fa3", "#d4af37"] as const;
export const PLAIN_LOOK: CareerLook = { skin: SKIN[4], head: "a", face: {}, hair: { style: "short", color: HAIR_COLORS.black }, beard: { style: "none", color: HAIR_COLORS.black }, shape: {}, tattoos: {} };

const any = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;
export function randomLook(): CareerLook {
  const dye = Math.random() < 0.88 ? any(Object.values(HAIR_COLORS).slice(0, 3)) : any(DYES);
  const face = Object.fromEntries(FACE_SLIDERS.map(({ k }) => [k, Number(((Math.random() + Math.random() - 1) * 0.9).toFixed(2))]));
  return { ...PLAIN_LOOK, face, skin: any(SKIN), hair: { style: any(HAIR).v, color: dye }, beard: { style: any(FACE.slice(0, 6)).v, color: dye }, tattoos: Math.random() < 0.4 ? { armL: "a", ...(Math.random() < 0.5 ? { armR: "a" } : {}) } : {} };
}

const SHAPES = [
  ["shoulders", "Shoulders"], ["chest", "Chest"], ["waist", "Waist"], ["arms", "Arms"], ["legs", "Legs"], ["neck", "Neck"],
] as const;
const OUTFITS = [{ v: "home", label: "Home" }, { v: "away", label: "Away" }, { v: "cold", label: "Cold weather" }] as const;

export function LookEditor({ player, colors, gear, onLook, onGear }: { player: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">; colors: { c: string; c2: string; word: string }; gear: GearSlot[]; onLook: (l: CareerLook) => void; onGear: (g: Record<string, GearPick>) => void }) {
  const groups = [...new Set(gear.map((g) => g.group))];
  const [part, setPart] = useState("hair");
  const [fit, setFit] = useState<"home" | "away" | "cold">("home");
  const l = player.look;
  const wear = player.gear[fit] ?? player.gear["home"] ?? {};
  const put = (k: string, v: string) => onGear({ ...player.gear, [fit]: { ...wear, [k]: v } });
  const isGear = part.startsWith("g:");
  const shot: Shot = part === "hair" || part === "beard" || part === "face" || part === "skin" ? "head" : part === "shape" ? "full" : /feet|shoe|cleat|leg|sock/i.test(part) ? "feet" : /head|face|helmet/i.test(part) ? "head" : "body";
  return (
    <div className="cr-editor">
      <div className="relative min-h-0 flex-1">
        <Figure player={player} colors={colors} shot={shot} outfit={fit} className="h-full" />
        <button type="button" aria-label="Surprise me" onClick={() => (haptic("light"), onLook({ ...randomLook(), shape: l.shape }))} className="rx-round absolute bottom-2 right-1">
          <Dices className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <Chips
        label="Part"
        value={part}
        options={[{ v: "hair", label: "Hair" }, { v: "beard", label: "Beard" }, { v: "face", label: "Face" }, { v: "skin", label: "Skin" }, { v: "shape", label: "Build" }, { v: "ink", label: "Tattoos" }, ...groups.map((g) => ({ v: `g:${g}`, label: g }))]}
        onPick={setPart}
      />
      <div className="cr-tray">
        {part === "hair" && (
          <>
            <Chips label="Hair" value={l.hair.style} options={HAIR} onPick={(style) => onLook({ ...l, hair: { ...l.hair, style } })} />
            <Dots label="Hair color" value={l.hair.color} options={DYES} onPick={(color) => onLook({ ...l, hair: { ...l.hair, color } })} />
          </>
        )}
        {part === "beard" && (
          <>
            <Chips label="Beard" value={l.beard.style} options={FACE} onPick={(style) => onLook({ ...l, beard: { ...l.beard, style } })} />
            <Dots label="Beard color" value={l.beard.color} options={DYES} onPick={(color) => onLook({ ...l, beard: { ...l.beard, color } })} />
          </>
        )}
        {part === "face" && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {FACE_SLIDERS.map(({ k, name, lo, hi }) => {
              const at = Math.round((l.face[k] ?? 0) * 50) + 50;
              return (
                <Slide key={k} label={name} value={at} min={0} max={100} show={at === 50 ? "Middle" : at < 50 ? lo : hi} onChange={(n) => {
                  const face = { ...l.face };
                  if (Math.abs(n - 50) < 4) delete face[k];
                  else face[k] = Number(((n - 50) / 50).toFixed(2));
                  onLook({ ...l, face });
                }} />
              );
            })}
          </div>
        )}
        {part === "skin" && <Dots label="Skin" value={l.skin} options={SKIN} onPick={(skin) => onLook({ ...l, skin })} />}
        {part === "shape" && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {SHAPES.map(([k, name]) => {
              const [lo, hi] = BUILD_RANGE[k];
              // 50 is his natural shape for his height and weight; the ends are as far as a uniform fits.
              const v = l.shape[k];
              const at = v === undefined ? 50 : Math.round(v <= 1 ? 50 - ((1 - v) / (1 - lo)) * 50 : 50 + ((v - 1) / (hi - 1)) * 50);
              return (
                <Slide key={k} label={name} value={at} min={0} max={100} show={at === 50 ? "Natural" : at < 50 ? "Smaller" : "Bigger"} onChange={(n) => {
                  const shape = { ...l.shape };
                  if (Math.abs(n - 50) < 4) delete shape[k];
                  else shape[k] = Number((n < 50 ? 1 - ((50 - n) / 50) * (1 - lo) : 1 + ((n - 50) / 50) * (hi - 1)).toFixed(3));
                  onLook({ ...l, shape });
                }} />
              );
            })}
          </div>
        )}
        {part === "ink" && (
          <Chips
            label="Tattoos"
            value={(l.tattoos["armL"] ? 1 : 0) + (l.tattoos["armR"] ? 2 : 0) === 3 ? "both" : l.tattoos["armL"] ? "left" : l.tattoos["armR"] ? "right" : "none"}
            options={[{ v: "none", label: "None" }, { v: "left", label: "Left arm" }, { v: "right", label: "Right arm" }, { v: "both", label: "Both arms" }]}
            onPick={(v) => onLook({ ...l, tattoos: { ...(v === "left" || v === "both" ? { armL: "a" } : {}), ...(v === "right" || v === "both" ? { armR: "a" } : {}) } })}
          />
        )}
        {isGear && (
          <>
            <Chips label="Outfit" value={fit} options={OUTFITS} onPick={setFit} />
            {gear.filter((g) => `g:${g.group}` === part).map((g) => (
              <div key={g.k}>
                <h3 className="rx-set-h mb-1.5">{g.name}</h3>
                {g.kind === "color" ? <Dots label={g.name} value={wear[g.k] ?? null} options={PAINT} onPick={(v) => put(g.k, v)} /> : <Chips label={g.name} value={wear[g.k]} options={(g.options ?? []).map((o) => ({ v: o.id, label: o.name, locked: o.locked }))} onPick={(v) => put(g.k, v)} />}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
