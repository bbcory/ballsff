/**
 * City — the plain people who walk or stand along Coral Street, in full when you come near. Each keeps the plain one's clothes, skin and
 * hair, stands exactly where the plain one stands (whatever moves them), and takes its place only where nobody can see it happen: further
 * off than 60 feet, or out of the picture. (At the first picture, under the cover, whoever is near is full from the start.)
 */
import { LESS } from "./less";
import * as THREE from "three";
import { piecesOf, type Outfit } from "@/components/park/clothes/wear";
import type { CityFigures } from "./figures";
import { inSight, looking } from "./fewer";
import { alive, loadFull, walker, wardrobe } from "./full";
import { carried } from "./carried";
import { isWoman } from "./cast";
import { BI } from "@/components/rebuild/athlete/athlete";
import type { WayName } from "./stances";
import type { HairStyle } from "@/lib/rebuild/nba/play/appearance";
import { ghostly } from "./ghost";
import { HERS, styleOf, wear, type FigureLook, type FigurePose, type FullPerson } from "./people";

/** One of the plain ones: who, and (once they are built) which figure of which shape. */
export interface Swap { look: FigureLook; figs: CityFigures | null; i: number; box: boolean; pose?: FigurePose | undefined; /** How he stands (figures.ts standsAs): the full one stands the same way. */ way?: WayName | undefined; /** Not out at this hour (comings.ts): the same one is somewhere else then. */ away?: boolean; /** Walks beside a friend: the head turns with the plain one's. */ pal?: boolean }

/** How many of the computer's people have given up their place to a friend who is walking here (friends-town.ts counts them). */
export const taken = { n: 0, gave: 0 };

// (less=people: in full only right by him.)
const [FAR, KEEP, MOST] = LESS.has("people") ? [16, 22, 7] : [66, 78, 7];

/** The builder's own hair for each shape a plain one is seen with far off: the outline stays, and which of them it is goes by name. */
const HAIR: Record<string, readonly HairStyle[]> = { bald: ["bald"], bun: ["rowtails", "braids"], tail: ["rowtails", "braids"], long: ["long", "wavy", "straight", "braids"], big: ["afro", "curly", "twists", "dreads"] };
const SHORT: readonly HairStyle[] = ["short", "buzz", "sponge", "cornrows", "curly", "wavy"];
export const hairOf = (head: string, n: number): HairStyle => {
  const of = HAIR[head] ?? SHORT;
  return of[Math.floor(n / 8) % of.length]!;
};

/** A face of their own, from the builder's settings: everybody near had one man's face or one woman's. The same from their name, every time. */
export function faceOf(her: boolean, age: number, stern: boolean, n: number) {
  const of = (k: number, far = 0.4) => ((((n + 31 * k) * (2 * k + 13)) % 17) / 8 - 1) * far;
  const base: Record<string, number> = her ? HERS.face : {};
  const at = (key: string, k: number, far?: number) => Math.max(-1, Math.min(1, (base[key] ?? 0) + of(k, far)));
  return {
    ...base, age: age > 55 ? 0.8 : 0, smile: stern ? -0.2 : 0.3,
    headw: at("headw", 1), jaw: at("jaw", 2), nose: at("nose", 3, 0.5), nlen: at("nlen", 4), lips: at("lips", 5, 0.5), eyes: at("eyes", 6, 0.3), browy: at("browy", 7), cheeks: at("cheeks", 8), chin: at("chin", 9, 0.3),
  };
}

/** The same person, in full. */
export function fullOf(l: FigureLook, night: boolean, box: boolean, sits = false, way?: WayName, goes = false): FullPerson {
  // (Out walking: what they have with them, the same as their plain one.)
  const has = goes && !box && !sits && !way ? carried(l.id) : null;
  const her = isWoman(l.id), small = l.size < 0.8;
  const shirt = night ? l.night.shirt : l.shirt, second = (night && l.night.second) || l.second, head = (night && l.night.head) || l.head;
  const hat: Outfit["hat"] = head === "cap" || head === "sun" ? "cap" : head === "back" ? "capback" : head === "beanie" || head === "hood" ? "beanie" : "none";
  // (Which of these somebody is, from their name: the same one near or far, today and tomorrow.)
  const { n, bag } = styleOf(l.id);
  const cloth = ([{ topP: "stripes" }, { topX: "plaid" }, { topP: "block" }, { topX: "checks" }, { topX: "split" }, { front: "sun" }, { topP: "patches" }, { topX: "dots" }] as const)[n % 8]!;
  const over = l.id === "porter" ? "vest" : l.bare && !night ? "tee" : (["ltee", "polo", "zipped", "jacket", "vest"] as const)[n % 5]!;
  const o = l.outfit ?? wear([over, shirt, second], [l.shorts ? "shorts" : (["jeans", "longs", "cargo", "joggers"] as const)[n % 4]!, l.legs, second], ["runner", l.shoes, shirt, "#f4f4f0"], [hat, second, shirt], { ...cloth, printC: second, ...(bag || has?.pack ? { bag: "yes" as const, bagC: second } : {}) });
  const style = hairOf(head, n);
  return {
    id: "city-near-" + l.id, name: l.doing, age: l.age, doing: l.doing, story: "Somebody of Coral Street.", size: 0.95 * l.size,
    look: {
      skin: l.skin, build: her ? HERS.build : { shoulders: 0.96 * l.wide, chest: 0.95 * l.wide, waist: l.wide, arms: 0.94 * l.wide, legs: l.wide, neck: 1 },
      hero: {
        head: her ? "a" : small ? "q" : "n", face: faceOf(her, l.age, !!l.stern, n), frame: "lean", flesh: { belly: l.wide > 1.05 ? 0.35 : 0 },
        hair: { style, color: l.hair }, beard: { style: !her && l.age > 45 ? "stubble" : "none", color: l.hair }, brow: { style: her ? 7 : 6, color: l.hair }, eye: "#35231a", marks: {},
      },
    },
    day: o, night: o, ...(sits ? { pose: "b_sit" as const, pack: "nba-offball" as const } : way ? { pose: "i_tall" as const, way } : { pose: "i_tall" as const, walks: 1 as const }), holds: box ? "toolbox" : has?.phone ? "phone" : has?.bag ? "bag" : null, ...(has?.pocket ? { pocketed: true } : {}), arms: has?.pocket ? ["pocket", "side"] : ([["side", "pocket"], ["hip", "side"], ["back", "back"], ["pocket", "pocket"]] as const)[n % 4]!,
    ...(small ? { head: 1.2 } : her ? { head: 1.08, hands: 0.85, feet: 0.88, close: 0.06 } : { head: 1.04 }),
  };
}

/** Builds them (a `rest` between), and returns what to do once a picture. */
export async function nearFar(list: readonly Swap[], night: boolean, keep: (o: { dispose(): void }) => void, street: THREE.Object3D, camOf: () => THREE.PerspectiveCamera, rest?: () => Promise<void>) {
  const all: { s: Swap; one: ReturnType<typeof walker>; on: boolean; last: THREE.Vector3 }[] = [];
  // (Who has one place by day and another by night is one body for both.)
  const made = new Map<string, ReturnType<typeof walker>>();
  const all3 = list.map((s) => fullOf(s.look, night, s.box, !!s.pose?.startsWith("sit"), s.way, s.pose === "walk"));
  if (list.length) await loadFull([2], [...new Set(all3.flatMap((p) => piecesOf(p.day)))]);
  for (const [n, s] of list.entries()) {
    const had = s.away === undefined ? undefined : made.get(s.look.id);
    if (had) {
      all.push({ s, one: had, on: false, last: new THREE.Vector3(1e9, 0, 0) });
      continue;
    }
    await rest?.();
    // (The town says beforehand which clothes its shaders paint; these say theirs for the one moment they are made.)
    const was = wardrobe.who;
    wardrobe.who = was && all3.map((p) => p.day);
    const one = all3[n]!.way ? alive(all3[n]!, night, 2) : walker(all3[n]!, night, 2);
    wardrobe.who = was;
    if (s.away !== undefined) made.set(s.look.id, one);
    keep({ dispose: () => one.gone() });
    one.ath.root.visible = false;
    ghostly(one.ath.root);
    street.add(one.ath.root);
    all.push({ s, one, on: false, last: new THREE.Vector3(1e9, 0, 0) });
  }
  const at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), hand = new THREE.Vector3(), said = new Map<object, number>();
  let first = true, clock = 0, given = 0;
  return (_t: number, dt: number) => {
    // (A friend walking here takes one of the computer's places: somebody not in full just now gives up their full body for good,
    // and stays the plain one they were. Memory is tight, and this way a friend adds next to none.)
    for (let i = all.length - 1; given < taken.n && i >= 0; i--) {
      const a = all[i]!;
      if (a.on || all.some((o) => o !== a && o.one === a.one)) continue;
      street.remove(a.one.ath.root);
      a.one.gone();
      a.one.gone = () => undefined;
      all.splice(i, 1);
      given++;
      taken.gave++;
    }
    // (Asked for now: the camera is made after the people.)
    const cam = camOf();
    // (Which way this street's camera looks. Only Coral Street said so: on the others whoever came near was asked for in Coral's last picture, and vanished.)
    looking(cam);
    for (const a of all) if (a.on && a.s.away) (a.on = false), (a.one.ath.root.visible = false);
    const here = all.filter((a) => a.s.figs && !a.s.away).map((a) => {
      const w = a.s.figs!.where(a.s.i);
      at.set(w.x, w.y, w.z);
      const d = Math.hypot(w.x - cam.position.x, w.z - cam.position.z);
      return { a, w, d, unseen: first || d > 60 || !inSight(at, cam, 9) };
    });
    let full = all.filter((a) => a.on).length;
    // Those who leave first, then the nearest who may come.
    for (const q of here) if (q.a.on && q.d > KEEP && q.unseen) (set(q.a, false), full--);
    // (All places taken: the farthest one nobody sees gives theirs to somebody well nearer, so those left behind never hold up those ahead.)
    for (const q of here.sort((p, n) => p.d - n.d)) {
      if (q.a.on || q.d >= FAR || !q.unseen) continue;
      if (full >= MOST - taken.n) {
        const out = [...here].reverse().find((o) => o.a.on && o.unseen && o.d > q.d + 12);
        if (!out) continue;
        (set(out.a, false), full--);
      }
      (set(q.a, true), full++);
    }
    for (const { a, w } of here) {
      if (!a.on) continue;
      const root = a.one.ath.root, moved = Math.hypot(w.x - a.last.x, w.z - a.last.z);
      a.last.set(w.x, w.y, w.z);
      // (Whoever sits is put by the seat of their pants.)
      root.position.set(w.x, a.one.seat ? w.y + 1.4 - a.one.seat : w.y, w.z);
      root.rotation.y = w.turn;
      // (A jump is them being put somewhere else, not a step.)
      if (!(root.visible = inSight(root.position, cam, 9))) continue;
      a.one.step(dt, dt > 0 && moved < 1 ? moved / dt : 0);
      if (a.s.pal) talk(a.one, a.s.figs!.gaze(a.s.i), dt);
    }
    first &&= !here.length;
  };
  /** Beside a friend: the head goes over to them and, while it does, the hand on the other side has something to add. */
  function talk(one: ReturnType<typeof walker>, yaw: number, dt: number) {
    const { ath } = one;
    const had = (said.get(ath) ?? 0), now = had + ((Math.abs(yaw) > 0.3 ? 1 : 0) - had) * Math.min(1, dt * 5);
    said.set(ath, now);
    clock += dt;
    if (now < 0.02) return;
    ath.bones[BI.head]!.rotateOnWorldAxis(up, yaw * 0.8);
    ath.root.updateMatrixWorld(true);
    // (The hand away from the friend: 0 is the one on his +x side.)
    const s = yaw > 0 ? 1 : 0;
    ath.stretch(s, ath.root.localToWorld(hand.set((s ? -1 : 1) * 0.15, 0.6 + Math.sin(clock * 5) * 0.025, 0.18).multiplyScalar(ath.H)), now * 0.7);
  }
  function set(a: (typeof all)[number], on: boolean) {
    a.on = on;
    a.s.figs!.hide(a.s.i, on);
    a.one.ath.root.visible = false;
  }
}
