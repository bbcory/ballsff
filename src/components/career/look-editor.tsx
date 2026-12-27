/** Career — what he looks like and what he wears. Used when you make him and any time after. Every choice is a picture. */
import { type CSSProperties, useRef, useState } from "react";
import { Dices, Undo2 } from "lucide-react";
import type { CareerLook, CareerPlayer, GearPick, GearSlot } from "@/lib/career/contract";
import {
  BEARDS,
  BROW_CUTS,
  BROWS,
  DYES,
  EYES,
  FACE_GROUPS,
  FADES,
  FLESH,
  FRAMES,
  HAIRS,
  hairDef,
  HEADS,
  INK_PLACES,
  INKS,
  LINES,
  MARKS,
  SKINS,
} from "@/components/rebuild/athlete/hero-look";
import { ALL_INKS, BACKED, FLASH, FLASH_COLS, NEW_SINGLES, NEW_SLEEVES, HALVES, oldInk, PATTERNS, SINGLES, SLEEVES, SMALLS, WORN } from "@/components/rebuild/athlete/arcade-ink";
import { BUILD_RANGE } from "@/lib/rebuild/nba/play/appearance";
import { haptic } from "@/lib/haptics";
import { Chips, Dots, Slide } from "./bits";
import { Figure } from "./figure";
import { useHisFaces } from "./his-faces";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { TILES as OLD_TILES } from "./look-tiles";
import { ARCADE_TILES } from "./look-tiles-arcade";
import type { Shot } from "./player3d-view";
import "@/components/rebuild/gameday/small";

const ARCADE = arcadeOn();
const TILES = ARCADE ? ARCADE_TILES : OLD_TILES;
const PAINT = [
  "#f4f4f2",
  "#15171c",
  "#8f959e",
  "#c8102e",
  "#1d428a",
  "#007a33",
  "#fdb927",
  "#e56020",
  "#552583",
  "#35d0c0",
  "#ff6fa3",
  "#d4af37",
  "#7a1f2b",
  "#0c2340",
  "#a7e8bd",
  "#5b3a21",
] as const;
export const PLAIN_LOOK: CareerLook = {
  skin: "#a87450",
  head: "a",
  face: {},
  hair: { style: "short", color: DYES[0] },
  beard: { style: "none", color: DYES[0] },
  shape: {},
  tattoos: {},
  brow: { style: 11 },
  eye: EYES[0]!.v,
  marks: {},
};

const any = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;
function randomInk(): Record<string, string> {
  const one = () => any(Math.random() < 0.6 ? [...SLEEVES, ...HALVES, ...SMALLS] : ALL_INKS).v;
  return {
    armL: one(),
    ...(Math.random() < 0.6 ? { armR: one() } : {}),
    ...(Math.random() < 0.2 ? { neck: any(SMALLS).v } : {}),
    ...(Math.random() < 0.25 ? { [any(["legL", "legR"])]: one() } : {}),
  };
}
/** A whole new man who goes together: his head, skin, eyes and hair come from the same family. */
export function randomLook(): CareerLook {
  const head = any(HEADS);
  const [euro, asia] = [head.w["euro"] ?? 0, head.w["asia"] ?? 0];
  const skin =
    SKINS[
      euro > 0.7
        ? Math.floor(Math.random() * 5)
        : asia > 0.6
          ? 2 + Math.floor(Math.random() * 5)
          : euro > 0.3
            ? 3 + Math.floor(Math.random() * 7)
            : 6 + Math.floor(Math.random() * 10)
    ]!;
  const light = euro > 0.7;
  const color =
    Math.random() < 0.08 ? any(DYES) : light ? any(DYES.slice(0, 9)) : any(DYES.slice(0, 3));
  const straight = light || asia > 0.6;
  const styles = HAIRS.filter((h) => ARCADE || !h.more).filter((h) =>
    straight
      ? h.group === "Long" || (h.group === "Short" && h.v !== "waves") || h.v === "curly"
      : h.group !== "Long" && !["straight", "slick", "sidepart", "spiky", "crew"].includes(h.v),
  );
  const face = Object.fromEntries(
    FACE_GROUPS.flatMap((g) =>
      g.list
        .filter(() => Math.random() < 0.6)
        .map(({ k }) => [k, Number(((Math.random() + Math.random() - 1) * 0.6).toFixed(2))]),
    ),
  );
  const beard = Math.random() < 0.35 ? "none" : any(BEARDS.slice(1)).v;
  return {
    ...PLAIN_LOOK,
    head: head.v,
    skin,
    face,
    hair: { style: any(styles).v, color },
    beard: { style: beard, color },
    brow: { style: any([0, 1, 6, 7, 8, 9, 11]) },
    eye: light ? any(EYES.slice(0, 9)).v : any(EYES.slice(0, 2)).v,
    frame: any(FRAMES.slice(0, 12)).v,
    marks: light && Math.random() < 0.3 ? { freckles: 0.6 } : {},
    tattoos:
      Math.random() < 0.45
        ? ARCADE ? randomInk() : { armL: any(INKS).v, ...(Math.random() < 0.5 ? { armR: any(INKS).v } : {}) }
        : {},
  };
}

const SHAPES = [
  ["shoulders", "Shoulders"],
  ["chest", "Chest"],
  ["waist", "Waist"],
  ["arms", "Arms"],
  ["legs", "Legs"],
  ["neck", "Neck"],
] as const;
const OUTFITS = [
  { v: "home", label: "Home" },
  { v: "away", label: "Away" },
  { v: "cold", label: "Cold weather" },
] as const;
/** The arcade look's tattoos, by kind. The old look keeps its six. */
const INK_GROUPS = [
  { v: "sleeves", label: "Sleeves", list: [...NEW_SLEEVES, ...SLEEVES, ...BACKED] },
  { v: "new", label: "Bold", list: NEW_SINGLES },
  { v: "halves", label: "Half sleeves", list: HALVES },
  { v: "smalls", label: "A few small ones", list: SMALLS },
  { v: "patterns", label: "Patterns", list: PATTERNS },
  ...SINGLES.map((g) => ({ v: g.k as string, label: g.label as string, list: g.list })),
];
const FLASH_IDS = FLASH.map((f) => `x-${f.v}`);
const NEW_IDS = NEW_SINGLES.map((i) => i.v);
const WORN_IDS = WORN.map((i) => i.v);
const inkGroupOf = (id: string | undefined) =>
  INK_GROUPS.find((g) => g.list.some((i) => i.v === id))?.v ?? "sleeves";
const HAIR_GROUPS = ["All", "Short", "Curls", "Braids and locs", "Long"] as const;

/** A grid of pictures out of one sheet. */
function Tiles<T extends string | number>({
  label,
  sheet,
  cols = 6,
  all,
  options,
  value,
  onPick,
  own,
}: {
  label: string;
  /** Pictures of himself, by id, in place of the sheet's. */ own?: Record<string, string> | undefined;
  sheet: string | undefined;
  cols?: number;
  /** Every id in the order of the sheet. */ all: readonly T[];
  options: readonly { v: T; label: string; locked?: string | undefined }[];
  value: T | undefined;
  onPick: (v: T) => void;
}) {
  const rows = Math.ceil(all.length / cols);
  return (
    <div className="cr-tiles" role="group" aria-label={label}>
      {options.map((o) => {
        const i = all.indexOf(o.v);
        const mine = own?.[String(o.v)];
        const pos = mine
          ? { "--t": `url(${mine})`, "--s": "100% 100%", "--p": "0 0" }
          : own
            ? {}
            : sheet && i >= 0
            ? {
                "--t": `url(/rebuild-data/${ARCADE ? "look-arcade" : "look"}/${sheet})`,
                "--s": `${cols * 100}% ${rows * 100}%`,
                "--p": `${cols > 1 ? ((i % cols) / (cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(i / cols) / (rows - 1)) * 100 : 0}%`,
              }
            : {};
        return (
          <button
            key={String(o.v)}
            type="button"
            aria-pressed={value === o.v}
            disabled={!!o.locked}
            title={o.locked}
            onClick={() => (haptic("light"), onPick(o.v))}
          >
            <i style={pos as CSSProperties} aria-hidden />
            <span>{o.label}</span>
            {o.locked && <small>{o.locked}</small>}
          </button>
        );
      })}
    </div>
  );
}
const Part = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <section>
    <h3 className="rx-set-h mb-1.5">{name}</h3>
    {children}
  </section>
);
const HEAD_IDS = HEADS.map((h) => h.v);
const HEAD_PARTS = new Set(["face", "hair", "beard", "eyes", "skin"]);

export function LookEditor({
  player,
  colors,
  gear,
  onLook,
  onGear,
}: {
  player: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">;
  colors: { c: string; c2: string; word: string };
  gear: GearSlot[];
  onLook: (l: CareerLook) => void;
  onGear: (g: Record<string, GearPick>) => void;
}) {
  const groups = [...new Set(gear.map((g) => g.group))];
  const [part, setPart] = useState("face");
  const [zone, setZone] = useState("Faces");
  const [cut, setCut] = useState<(typeof HAIR_GROUPS)[number]>("All");
  const [place, setPlace] = useState<string>("armL");
  const [inkKind, setInkKind] = useState(() => inkGroupOf(player.look.tattoos["armL"]));
  const inkList = ARCADE ? INK_GROUPS.find((g) => g.v === inkKind)!.list : INKS;
  const inkFlat = ARCADE && SINGLES.some((g) => g.k === inkKind);
  const inkNew = ARCADE && inkKind === "new";
  const [fit, setFit] = useState<"home" | "away" | "cold">("home");
  const [past, setPast] = useState<{ look: CareerLook; gear: Record<string, GearPick> }[]>([]);
  const last = useRef({ k: "", t: 0 });
  const l = player.look;
  /** Remembers how he was, once for each choice (a slider being dragged is one choice). */
  const keep = (k: string) => {
    const now = Date.now();
    if (last.current.k !== k || now - last.current.t > 1500)
      setPast((p) => [...p.slice(-39), { look: l, gear: player.gear }]);
    last.current = { k, t: now };
  };
  const set = (k: string, next: CareerLook) => (keep(k), onLook(next));
  const wear = player.gear[fit] ?? player.gear["home"] ?? {};
  const put = (k: string, v: string) => (
    keep(`g${k}`),
    onGear({ ...player.gear, [fit]: { ...wear, [k]: v } })
  );
  const undo = () => {
    const was = past[past.length - 1];
    if (!was) return;
    haptic("light");
    last.current = { k: "", t: 0 };
    setPast(past.slice(0, -1));
    onLook(was.look);
    onGear(was.gear);
  };
  const isGear = part.startsWith("g:");
  const shot: Shot =
    part === "face" || part === "eyes"
      ? "face"
      : HEAD_PARTS.has(part)
        ? "head"
        : part === "shape"
          ? "full"
          : part === "ink"
            ? place.startsWith("leg")
              ? "feet"
              : "body"
            : /feet|shoe|cleat|leg|sock/i.test(part)
              ? "feet"
              : /head|face|helmet/i.test(part)
                ? "head"
                : "body";
  const slider = (k: string, name: string, lo: string, hi: string) => {
    const at = Math.round((l.face[k] ?? 0) * 50) + 50;
    return (
      <Slide
        key={k}
        label={name}
        value={at}
        min={0}
        max={100}
        show={at === 50 ? "" : at < 50 ? lo : hi}
        onChange={(n) => {
          const face = { ...l.face };
          if (Math.abs(n - 50) < 4) delete face[k];
          else face[k] = Number(((n - 50) / 50).toFixed(2));
          set(`f${k}`, { ...l, face });
        }}
      />
    );
  };
  const hd = hairDef(l.hair.style);
  const faces = useHisFaces(player, colors, HEAD_IDS, ARCADE && part === "face" && zone === "Faces");
  return (
    <div
      className="cr-editor"
      data-arcade={ARCADE || undefined}
      style={{ "--tc": colors.c, "--tc2": colors.c2 } as CSSProperties}
    >
      <div className="cr-stage">
        <Figure player={player} colors={colors} shot={shot} outfit={fit} helmet={ARCADE && part === "g:Head"} className="h-full" />
        <div className="cr-stage-btns">
          <button
            type="button"
            aria-label="Undo"
            disabled={!past.length}
            onClick={undo}
            className="cr-stage-btn"
          >
            <Undo2 className="h-5 w-5" aria-hidden />
            Undo
          </button>
          <button
            type="button"
            aria-label="Surprise me"
            onClick={() => (haptic("light"), set("dice", { ...randomLook(), shape: l.shape }))}
            className="cr-stage-btn"
          >
            <Dices className="h-5 w-5" aria-hidden />
            Surprise me
          </button>
        </div>
      </div>
      <Chips
        label="Part"
        value={part}
        options={[
          { v: "face", label: "Face" },
          { v: "hair", label: "Hair" },
          { v: "beard", label: "Beard" },
          { v: "eyes", label: "Eyes" },
          { v: "skin", label: "Skin" },
          { v: "shape", label: "Body" },
          { v: "ink", label: "Tattoos" },
          ...groups.map((g) => ({ v: `g:${g}`, label: g })),
        ]}
        onPick={setPart}
      />
      <div className="cr-tray cr-tray-tall" key={part}>
        {part === "face" && (
          <>
            <div className="cr-seg" role="group" aria-label="Part of the face">
              {["Faces", ...FACE_GROUPS.map((g) => g.g)].map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={zone === g}
                  onClick={() => (haptic("light"), setZone(g))}
                >
                  {g}
                </button>
              ))}
            </div>
            {zone === "Faces" ? (
              <Tiles
                label="Head"
                sheet={TILES["head"]}
                cols={8}
                all={HEADS.map((h) => h.v)}
                options={HEADS}
                value={HEADS.some((h) => h.v === l.head) ? l.head : "a"}
                own={faces}
                onPick={(head) => set("head", { ...l, head })}
              />
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {FACE_GROUPS.find((g) => g.g === zone)!.list.map((s) =>
                  slider(s.k, s.name, s.lo, s.hi),
                )}
              </div>
            )}
          </>
        )}
        {part === "hair" && (
          <>
            <Dots
              label="Hair color"
              value={l.hair.color}
              options={DYES}
              onPick={(color) => set("hairC", { ...l, hair: { ...l.hair, color } })}
            />
            <div className="cr-seg" role="group" aria-label="Kind of hair">
              {HAIR_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={cut === g}
                  onClick={() => (haptic("light"), setCut(g))}
                >
                  {g}
                </button>
              ))}
            </div>
            <Tiles
              label="Hair"
              sheet={TILES["hair"]}
              cols={8}
              all={HAIRS.map((h) => h.v)}
              options={HAIRS.filter((h) => (ARCADE || !h.more) && (cut === "All" || h.group === cut))}
              value={hd.v}
              onPick={(style) => {
                const hair = { ...l.hair, style };
                delete hair.fade;
                set("hair", { ...l, hair });
              }}
            />
            {hd.len > 0 && (
              <>
                {!hd.card && (
                  <Part name="Fade">
                    <Tiles
                      label="Fade"
                      sheet={TILES["fade"]}
                      all={FADES.map((h) => h.v)}
                      options={FADES}
                      value={l.hair.fade ?? hd.fade ?? "none"}
                      onPick={(fade) => set("fade", { ...l, hair: { ...l.hair, fade } })}
                    />
                  </Part>
                )}
                <Part name="Hairline">
                  <Tiles
                    label="Hairline"
                    sheet={TILES["line"]}
                    all={LINES.map((h) => h.v)}
                    options={LINES}
                    value={l.hair.line ?? (hd.group === "Long" ? "natural" : "sharp")}
                    onPick={(line) => set("line", { ...l, hair: { ...l.hair, line } })}
                  />
                </Part>
                {hd.len > 0.004 || hd.card ? (
                  <Part name="Dyed ends">
                    <Dots
                      label="Dyed ends"
                      value={l.hair.tips ?? l.hair.color}
                      options={DYES}
                      onPick={(tips) => {
                        const hair = { ...l.hair, tips };
                        if (tips === l.hair.color) delete (hair as { tips?: string }).tips;
                        set("tips", { ...l, hair });
                      }}
                    />
                  </Part>
                ) : null}
              </>
            )}
          </>
        )}
        {part === "beard" && (
          <>
            <Dots
              label="Beard color"
              value={l.beard.color}
              options={DYES}
              onPick={(color) => set("beardC", { ...l, beard: { ...l.beard, color } })}
            />
            <Tiles
              label="Beard"
              sheet={TILES["beard"]}
              cols={8}
              all={BEARDS.map((h) => h.v)}
              options={BEARDS}
              value={l.beard.style || "none"}
              onPick={(style) => set("beard", { ...l, beard: { ...l.beard, style } })}
            />
          </>
        )}
        {part === "eyes" && (
          <>
            <Part name="Eye color">
              <Dots
                label="Eye color"
                value={l.eye ?? EYES[0]!.v}
                options={EYES.map((e) => e.v)}
                onPick={(eye) => set("eye", { ...l, eye })}
              />
            </Part>
            <Part name="Eyebrows">
              <Tiles
                label="Eyebrows"
                sheet={TILES["brow"]}
                all={BROWS.map((b) => b.v)}
                options={BROWS}
                value={l.brow?.style ?? 11}
                onPick={(style) => set("brow", { ...l, brow: { ...l.brow, style } })}
              />
            </Part>
            <Part name="Eyebrow cut">
              <Chips
                label="Eyebrow cut"
                value={l.brow?.cut ?? "none"}
                options={BROW_CUTS}
                onPick={(c) =>
                  set("browcut", {
                    ...l,
                    brow: {
                      style: l.brow?.style ?? 11,
                      ...(l.brow?.color ? { color: l.brow.color } : {}),
                      ...(c === "none" ? {} : { cut: c }),
                    },
                  })
                }
              />
            </Part>
            <Part name="Eyebrow color">
              <Dots
                label="Eyebrow color"
                value={l.brow?.color ?? l.beard.color}
                options={DYES.slice(0, 13)}
                onPick={(color) =>
                  set("browC", { ...l, brow: { ...l.brow, style: l.brow?.style ?? 11, color } })
                }
              />
            </Part>
          </>
        )}
        {part === "skin" && (
          <>
            <Dots
              label="Skin"
              value={l.skin}
              options={SKINS}
              onPick={(skin) => set("skin", { ...l, skin })}
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {MARKS.filter((m) => !ARCADE || m.k !== "rough").map(({ k, name }) => {
                const v = Math.round((l.marks?.[k] ?? (k === "rough" ? 0.45 : 0)) * 100);
                return (
                  <Slide
                    key={k}
                    label={name}
                    value={v}
                    min={0}
                    max={100}
                    show=""
                    onChange={(n) => set(`m${k}`, { ...l, marks: { ...l.marks, [k]: n / 100 } })}
                  />
                );
              })}
            </div>
          </>
        )}
        {part === "shape" && (
          <>
            <Tiles
              label="Body type"
              sheet={TILES["frame"]}
              cols={7}
              all={FRAMES.map((b) => b.v)}
              options={FRAMES}
              value={l.frame ?? "natural"}
              onPick={(frame) => set("frame", { ...l, frame })}
            />
            <h3 className="rx-set-h">Fine-tune</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {FLESH.map(({ k, name }) => {
                const at = Math.round((l.flesh?.[k] ?? 0) * 50) + 50;
                return (
                  <Slide
                    key={k}
                    label={name}
                    value={at}
                    min={0}
                    max={100}
                    show={at === 50 ? "" : at < 50 ? "Less" : "More"}
                    onChange={(n) => {
                      const flesh = { ...l.flesh };
                      if (Math.abs(n - 50) < 4) delete flesh[k];
                      else flesh[k] = Number(((n - 50) / 50).toFixed(2));
                      set(`b${k}`, { ...l, flesh });
                    }}
                  />
                );
              })}
              {SHAPES.map(([k, name]) => {
                const [lo, hi] = BUILD_RANGE[k];
                // 50 is his natural shape for his height and weight; the ends are as far as a uniform fits.
                const v = l.shape[k];
                const at =
                  v === undefined
                    ? 50
                    : Math.round(
                        v <= 1 ? 50 - ((1 - v) / (1 - lo)) * 50 : 50 + ((v - 1) / (hi - 1)) * 50,
                      );
                return (
                  <Slide
                    key={k}
                    label={name}
                    value={at}
                    min={0}
                    max={100}
                    show={at === 50 ? "" : at < 50 ? "Smaller" : "Bigger"}
                    onChange={(n) => {
                      const shape = { ...l.shape };
                      if (Math.abs(n - 50) < 4) delete shape[k];
                      else
                        shape[k] = Number(
                          (n < 50
                            ? 1 - ((50 - n) / 50) * (1 - lo)
                            : 1 + ((n - 50) / 50) * (hi - 1)
                          ).toFixed(3),
                        );
                      set(`s${k}`, { ...l, shape });
                    }}
                  />
                );
              })}
            </div>
          </>
        )}
        {part === "ink" && (
          <>
            <div className="cr-seg" role="group" aria-label="Where">
              {INK_PLACES.map((p) => (
                <button
                  key={p.v}
                  type="button"
                  aria-pressed={place === p.v}
                  data-on={l.tattoos[p.v] ? "1" : undefined}
                  onClick={() => (haptic("light"), setPlace(p.v), l.tattoos[p.v] && setInkKind(inkGroupOf(l.tattoos[p.v])))}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {ARCADE && (
              <Chips
                label="Kind of tattoo"
                value={inkKind}
                options={INK_GROUPS}
                onPick={(v) => setInkKind(v)}
              />
            )}
            <Tiles
              label="Design"
              sheet={TILES[inkNew ? "ink-new" : inkFlat ? "ink-flash" : "ink"]}
              cols={inkFlat || inkNew ? FLASH_COLS : 6}
              all={ARCADE ? (inkNew ? NEW_IDS : inkFlat ? FLASH_IDS : WORN_IDS) : INKS.map((i) => i.v)}
              options={[{ v: "none", label: "None" }, ...inkList]}
              value={(ARCADE ? l.tattoos[place] : oldInk(l.tattoos[place])) ?? "none"}
              onPick={(v) => {
                const tattoos = { ...l.tattoos };
                if (v === "none") delete tattoos[place];
                else tattoos[place] = v;
                set(`i${place}`, { ...l, tattoos });
              }}
            />
          </>
        )}
        {isGear && (
          <>
            <Chips label="Outfit" value={fit} options={OUTFITS} onPick={setFit} />
            {gear
              .filter((g) => `g:${g.group}` === part)
              .map((g) => {
                const opts = (g.options ?? []).map((o) => ({
                  v: o.id,
                  label: o.name,
                  locked: o.locked,
                }));
                // (Left and right look the same, so they share a sheet. Football has pictures in the arcade look only.)
                const pair = /^(sleeve|elbow|bicep|wrist|legSleeve)R$/.test(g.k) ? `${g.k.slice(0, -1)}L` : g.k;
                const sheet = player.sport === "nba" ? TILES[g.k === "sleeveR" ? "sleeveL" : g.k] : TILES[`fb-${pair}`];
                return (
                  <Part key={g.k} name={g.name}>
                    {g.kind === "color" ? (
                      <Dots
                        label={g.name}
                        value={wear[g.k] ?? null}
                        options={PAINT}
                        onPick={(v) => put(g.k, v)}
                      />
                    ) : sheet ? (
                      <Tiles
                        label={g.name}
                        sheet={sheet}
                        cols={6}
                        all={opts.map((o) => o.v)}
                        options={opts}
                        value={wear[g.k] ?? opts[0]?.v}
                        onPick={(v) => put(g.k, v)}
                      />
                    ) : (
                      <Chips
                        label={g.name}
                        value={wear[g.k]}
                        options={opts}
                        onPick={(v) => put(g.k, v)}
                      />
                    )}
                  </Part>
                );
              })}
          </>
        )}
      </div>
    </div>
  );
}
