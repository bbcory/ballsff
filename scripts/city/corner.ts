// The City's first street corner, as a picture: /corner.html?hour=day|night&w=844&h=390 (corner-shot.ts opens it).
//   man=0 leaves the full player out; lite=1 the lighter build (nothing in the air). When it is done the page's title
//   says "done" and window.STATS has the draws, triangles and memory of the last picture.
//   live=1: the page then keeps drawing, with the hour going on (the tram comes, stands and goes, the wind is in the
//   palms and flags), and `live.hold(seconds)` and `live.one(pictures)` measure it (corner-live.md says how). pr=2 sets
//   how many dots a point of the screen has; t=40 the moment of the still picture. fit=1&meter=1: for a phone, as large
//   as its screen, with a small badge in the corner: pictures a second, the page's own time for one, the longest wait
//   between two in the last ten seconds and since the start. The badge is one line until tapped; a tap opens it and copies
//   the numbers. Turning the phone and the Day / Night button change the picture inside the page, without loading it again.
import { nextAt } from "./next-mark";
import { backTo } from "./from-career";
import { Restful } from "@/lib/rebuild/restful";
import { sliced } from "./slice";
import * as THREE from "three";
import { arriveLook, takesALook } from "./arrival";
import { sunHim, sunPass, takesSun } from "./sun";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { letters } from "@/components/park/courts/kit";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { throwOut } from "./room-ready";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { faces } from "./corner-paint";
import { corner, shadowOf, SUN, type CornerOf } from "./corner-scene";
import { CornerSound } from "./corner-sound";
import { Feet, floorAt, followSetting, type Body as Treader } from "./city-steps";
import { dripRoom } from "./drip-room";
import { HOME_IN, WIDE, buildHome, type Home } from "./his-walk";
import { RACKS, IN_AT, OUT_AT, ROOM_AT, SHOP, goesIn, goesOut, puton, rackAt, roomCam, wears, type Rack } from "./drip-shop";
import { type CityYou, cityYou } from "./city-you";
import { asParent, cityHome, cityJersey, FANS, inJersey } from "./city-home";
import { give, purse } from "@/lib/city/coins";
import { JERSEY_ID, type Jersey } from "@/lib/city/jersey";
import { aboutHisGame, readCareer } from "./city-career";
import { visit as comeHome, type Visit } from "./home-tales";
import { NOBODY, OVER_DOOR, OVER_HIS, TaleMark, answered, taleTown, type TaleTown } from "./tale-town";
import { StreetTale } from "./street-tale";
import { type Cast, PLACES, cast, doing } from "./street-tales";
import { GUESTS } from "./tale-cast";
import { warmFace } from "./lou-light";
import { setLou } from "./lou-stand";
import { SQUARE, type Shown, wallPanel } from "./wall-panel";
import { nightAt } from "./hour";
import type { TownRoom } from "@/lib/career/tale/in-town";
import { leaveAt } from "./town-clock";
import { eveningAt, setWeather, weather } from "./rain";
import { clock, daylight, FINISH, graded, lookAt, plain, runDay, setDay, sunOf, under } from "./town-day";
import { startRatio } from "./pace";
import { ghostAt, ghostOff, ghostly, wholeAt } from "./ghost";
import { softFor, softStreet, softly } from "./soft";
import { backOf, camOf, youWalk, turned, type You, UP_TIP } from "./you-walk";
import { skateboard, type Skate } from "./board-street";
import { boxOf, EDGES } from "./board-edges";
import { follows } from "./board-ride";
import { hears } from "./board-sound";
import { alive, loadFull, person, walker, wardrobe } from "./full";
import { finish as coat } from "./people-finish";
import type { FromHome } from "@/lib/city/from-home";
import { STREET_VOICES, saysNext } from "@/lib/city/says";
import { exchange, hourOf, keep, pick as talkPick, recall, said as noted, type Told } from "@/lib/city/talk";
import { TALK } from "@/lib/city/talk-words";
import { HEAR, SAY_AT, SAY_IN_SHOP, fresh, hear, talking, tapped, type Heard } from "./says-at";
import { signBoxes } from "./name-signs";
import { around, faceBox, inView, answering, type Box, Speech, readTime, split } from "./speech";
import { cutsAhead, freshCuts } from "./cuts";
import { shoeWallRoom } from "./shoe";
import { packDay } from "./pack-room";
import { packReady } from "./pack-shop";
import { COVER_MOST } from "./cover";
import { CHIN, CUTS } from "./cuts-data";
import { drawnOnly } from "./drawn";
import { Body } from "./you-body";
import { Aside, Loop, touching, SOMEBODY } from "./strollers";
import { him, says as saysNow } from "./notice";
import { BODY, type Box2, CAM, free, outView, putAt, SEAT, ROOMS, doorAt, goes, groundY, paceOf, press, pressing, waited, roomAt, turnTo, walk, STREET, type Post, type Room, type Ground } from "./walk-map";
import { MORE } from "./crowd-full";
import { fullOf, nearFar } from "./near-far";
import { FULL, NEAR } from "./people";
import { inSight, looking, Shades, spared } from "./fewer";
import { heard as lifeHeard } from "./life";
import { OUT, OUT_CSS, SIGN_TOP } from "./out";
import { keepCut, keptCut } from "./keep-cut";
import { didToday, heardToday } from "@/lib/city/coins";
import { buyAndWear, isOwned, wearKept } from "./shop-buy";
import { buyLabel, buyLook } from "./buy-button";
import { across, bent, heads, leaves, MEET, saysWay, shadersOf, town, waiter, wayTo, within as tellWithin } from "./town";
import { across as gateAcross, gate, ungate } from "./road-gate";
/** Feet more round everybody for him on the skateboard. */
const BOARD_ROOM = 0.7;
/** And round what is parked at the kerb: the board is longer than he is, and its nose went into the bike and the scooter. */
const RIDDEN: Ground = { ...STREET, boxes: STREET.boxes.map((b) => (b.name === "the delivery bike" || b.name === "the scooter" ? { ...b, x0: b.x0 - BOARD_ROOM, x1: b.x1 + BOARD_ROOM, z0: b.z0 - BOARD_ROOM, z1: b.z1 + BOARD_ROOM } : b)) };

const q = new URLSearchParams(location.search);
/** The page as Cory opens it on a phone (page.html, built by corner-build.ts): fills the screen, moves, with the meter. */
const PAGE = !!(window as unknown as { CITY_PAGE?: boolean }).CITY_PAGE;
if (PAGE) for (const k of ["fit", "meter", "live", "arcade"]) if (!q.has(k)) q.set(k, "1");
const waiting = document.getElementById("wait");
const num = (k: string, d: number) => Number(q.get(k) ?? d);
// (fit=1: as large as the screen it is opened on, for a phone.)
const FIT = q.get("fit") === "1";
let [W, Ht] = FIT ? [window.innerWidth, window.innerHeight] : [num("w", 844), num("h", 390)];
const said: string[] = [];
/** Something failed: kept for STATS, and in the page said on the screen (page.html shows it). */
const tell = (w: string) => (said.push(w), (window as unknown as { SAY?: (w: string) => void }).SAY?.(w));
const stats: Record<string, unknown> = { hour: nightAt(q.get("hour")) ? "night" : "day", w: W, h: Ht };
(window as unknown as { STATS: unknown }).STATS = stats;
/** walk=1: the trial of walking (walk-map.ts, you-walk.ts). A thumb on the left of the screen, or the arrow keys, walks the player down the street; the right half turns the camera. */
let walking = q.get("walk") === "1";
const LIVE = q.get("live") === "1" || walking;
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = !LIVE;
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}

const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
/** A phone: less sharp to start with, and a smaller buffer (pace.ts). */
const PHONE = window.matchMedia?.("(pointer: coarse)").matches ?? false;
r.setPixelRatio(num("pr", FIT ? startRatio(PHONE, window.devicePixelRatio) : window.devicePixelRatio || 1));
r.setSize(W, Ht);
r.info.autoReset = false;
town.mark("the code is here");
await Promise.all([faces(), letters()]);
town.mark("letters");
// (The maker of the surroundings is thrown away once they are made: it kept a second sheet as large, 6 MB on the graphics card.)
const maker = new THREE.PMREMGenerator(r);
const env = maker.fromScene(new RoomEnvironment(), 0.04).texture;
maker.dispose();
town.mark("light for the players");
Object.assign(town, { r, env });
// (Everybody's clothes are asked for now, beside the building: asked for after it, the street stood built and empty for 3.6 s.)
if (q.get("four") !== "0") void loadFull([1, 2], [...new Set([...FULL, ...NEAR, ...MORE].flatMap((p) => [p.day, p.night]).flatMap((o) => (o ? piecesOf(o) : [])))]).catch(() => undefined);

// (Dark in its corners: asked for beside everything else, and there when it is there.)
void softFor("coral").then(() => softFor("drip"));
/** The room of this scene he is in, if any. */
let inRoom: "" | "drip" | "home" = "";
/** The player he made, as Park knows them. */
let own: CityYou | null = null;
/** His cut and beard out of FRESH CUTS' chair (as cuts.ts names them); until then the man's own. */
let barber: { hair: string; beard: string } | null = keptCut();
/** His own jersey, once he is drafted (city-home.ts): read as the street's people are made. */
let jersey: Jersey | null = null;
/** The two who wear it, dressed in it. */
const fans = () => [...FULL, ...NEAR, ...MORE].filter((p) => FANS.has(p.id)).map((p) => inJersey(p, jersey));
/** What number 7 has on. (DRIP SHOP's racks change it; it stays through the other hour and back to the picture.) */
let wear: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };

/** The corner at one hour, standing: what draws it, what moves in it, how it is framed, and how it goes away again. */
interface Stand {
  night: boolean;
  scene: THREE.Scene;
  draw(): void;
  /** Everything that moves, moved on to this moment (`dt` since the picture before). */
  move(t: number, dt: number): void;
  /** The size and the framing for the screen as it is now (wide or upright). */
  frame(): void;
  /** Walking: the player put somewhere and turned, a step taken at a speed (feet a second); where the camera stands; who else stands about. */
  you?: { at: [number, number, number, number]; put(x: number, y: number, z: number, heading: number): void; step(dt: number, speed: number): void; dress(): Promise<void>; /** His body as it is drawn now (for his steps). */ body?(): Treader; /** Who moves him (street-ball-play.ts). */ hands?(): Body; /** Into this street, or another of the town. */ into(s: THREE.Scene): void };
  /** `near`: nothing nearer to the camera than this is drawn (feet). */
  view(from: [number, number, number], to: [number, number, number], fov?: number, near?: number): void;
  /** Where a place in the world is on the screen (dots), or null when it is not in the picture. */
  screen(x: number, y: number, z: number): [number, number] | null;
  /** Where the street's people who speak have their heads just now. */
  voices(): { id: string; x: number; y: number; z: number }[];
  home(): (FromHome & { told?: Told | null }) | null;
  /** Somebody of the street isn't drawn: they are somewhere else for once (`on` false: they are back). */
  hide(id: string, on?: boolean): void;
  /** For this picture: who strolls about between the camera and what it shows isn't drawn. */
  clear(from: readonly number[], to: readonly number[]): void;
  /** Into DRIP SHOP's room (the street is not drawn then) or back out of it. */
  /** `theirs`: a room other than the shop to show instead (YOUR PLACE, his-walk.ts). */
  inside(on: boolean, theirs?: THREE.Object3D): void;
  /** The line of sight through a point of the picture (-1..1 each way). */
  ray(x: number, y: number): THREE.Ray;
  /** The parts of `move`, for measuring them one by one (`live.parts`). */
  street(t: number): void;
  people: readonly ((t: number, dt: number) => void)[];
  /** Who stands about, and who walks, at a moment. */
  others: Post[];
  walkers(t: number): Post[];
  gone(): void;
  /** Its shaders worked out and drawn once with all of it, before anybody comes. (What is on the screen has to be drawn again after.) */
  ready(): Promise<void>;
  /** All its shaders, asked for together. */
  shaders(): Promise<void>;
  /** The shaders of a room walked into, asked for before the first picture of it (by the light it will have there: the street's is off). */
  ahead(theirs?: THREE.Object3D): Promise<void>;
  /** The eight in full, if they were left for later. */
  later(rest: () => Promise<void>): Promise<void>;
}

/** The player, in one town: the same one whichever street stands, so he is made once and never goes with a street. */
let kept: Stand["you"];
let shared: CornerOf["shared"];
/** The first Coral Street of this page has been begun. */
let opened = false;
/** A start elsewhere, and Coral Street has not stood yet. */
let unmade = false;
/** DRIP SHOP's keeper, and what she wears: said before anybody is painted, or clothes that turn up later make a second shader of the people's (2.4 s). */
const KEEPER_LIKE = [...FULL, ...NEAR].find((p) => p.id === "city-renata")!;
const KEEPER_WEARS: Outfit = { ...KEEPER_LIKE.day, top: "hoodie", topA: "#1f8f95", topB: "#f3e6cc", low: "jeans", lowA: "#27324f", lowB: "#f0b84a", hat: "beanie", hatA: "#e8735a", hatB: "#f3e6cc" };
type Him = Awaited<ReturnType<typeof makeHim>>;
/** The one he made, read and ready to be dressed. */
const makeHim = async () => {
  own = await cityYou();
  // (The closet's clothes: what they wear in Park.)
  wear = own.wear;
  await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(wear)).then(loadPrints)]);
  const ap = appearanceOf({ id: "city-you", ht: own.ht, wt: own.wt, ...(own.look ? { look: own.look } : {}) } as Parameters<typeof appearanceOf>[0]);
  const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: own.num, name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
  const d = new Drive();
  /** Him, in what he has on now. */
  const dressed = () => {
    const a = new Athlete(6.5, ap.build, "arcade", true);
    const style = <T,>(list: typeof CUTS, id: string) => list.find((c) => c.id === id)!.style as T;
    // (His own hair colour stays, as in the chair.)
    const tone = own?.look?.hero?.hair?.color ?? "#1d1512";
    const as = barber ? { ...ap, hair: { style: style<typeof ap.hair.style>(CUTS, barber.hair), color: tone }, face: { style: style<typeof ap.face.style>(CHIN, barber.beard), color: tone } } : ap;
    // (In one town only what he has on is in his paint: everything there is took the chip six seconds.)
    const m = withPaint(town.on ? [wear] : "all", () => makeHero(a, { ap: as, build: ap.build, gear: gearOfOutfit(wear), kit: { ...kit, shoe: wear.shoe, accent: wear.shoeB, sole: wear.sole }, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
    // (Walking, nothing is held: his own legs take him.)
    if (!walking) a.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    for (let i = 0; i < 90; i++) {
      a.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      a.finish(d, 1 / 60, i === 0);
    }
    coat(a.root);
    return [a, m] as const;
  };
  return { dressed, d };
};
/** Him as he stands and walks: on the street that stands first, and from there into every other. */
function standing(dressed: Him["dressed"], first: ReturnType<Him["dressed"]>, [x, y, z, turn]: [number, number, number, number], night: boolean, scene: THREE.Scene, sees: () => [THREE.PerspectiveCamera, THREE.WebGLRenderTarget | null], his: <T extends { dispose(): void }>(o: T) => T): NonNullable<Stand["you"]> {
  let [ath, man] = first;
  his({ dispose: () => man.dispose() });
  ath.root.position.set(x, y, z);
  ath.root.rotation.y = turn;
  ath.root.updateMatrixWorld(true);
  const dark = shadowOf(x, z, night, his);
  scene.add(ath.root, dark);
  takesSun(ath.root);
  sunHim(ath.root, ath.bones);
  let body = new Body(ath);
  let home = scene;
  return {
    into: (s) => void (home = s).add(ath.root, dark),
    body: () => ath,
    hands: () => body,
    at: [x, y, z, turn],
    put(px, py, pz, heading) {
      ath.root.position.set(px, py, pz);
      ath.root.rotation.y = heading;
      dark.position.set(px, py + 0.06, pz);
    },
    step: (dt, speed) => body.step(dt, speed),
    // What he has on has changed: made again in it, where he stands.
    async dress() {
      await loadStreet(1, piecesOf(wear)).then(loadPrints);
      const [a, m] = dressed();
      a.root.position.copy(ath.root.position);
      a.root.rotation.y = ath.root.rotation.y;
      a.root.updateMatrixWorld(true);
      takesSun(a.root);
      sunHim(a.root, a.bones);
      // (His body before the link: it adds the moving cloth to his shader.)
      const b = new Body(a);
      // (Linked while the old one still holds its shader: with the last of a kind gone it would be worked out again, a second and more.)
      const [cam, target] = sees();
      await shadersOf(r, target, a.root, cam, home);
      home.remove(ath.root);
      man.dispose();
      home.add(a.root);
      [ath, man, body] = [a, m, b];
    },
  };
}
/**
 * A start on another street: nobody sees Coral Street, so nothing of it is made before he can walk. Only he, the camera and the picture that every street
 * is drawn with; the street itself is put up behind play (town.coral.build, asked for by hoops.ts), and the way to it opens when it stands.
 */
async function hollow(night: boolean): Promise<Stand> {
  const scene = new THREE.Scene();
  scene.environment = env;
  // (The lights a street has, so that his paint is the one he walks in.)
  scene.add(new THREE.DirectionalLight(), new THREE.DirectionalLight(), new THREE.HemisphereLight());
  const cam = new THREE.PerspectiveCamera(38, W / Ht, 0.5, 9000);
  const picture = town.picture ?? (Picture.can(r) ? graded(new Picture(PHONE ? 2 : 4, FINISH)) : null);
  Object.assign(town, { picture, scene });
  wardrobe.who = [...FULL, ...NEAR, ...MORE].map((p) => (night ? p.night : p.day)).concat(KEEPER_WEARS);
  if (walking && q.get("man") !== "0")
    try {
      const { dressed } = await makeHim();
      kept = standing(dressed, dressed(), [0, 0, 0, Math.PI], night, scene, () => [cam, picture?.target ?? null], <T,>(o: T) => o);
      stats["man"] = "there";
    } catch (e) {
      tell("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
      stats["man"] = "failed";
    }
  town.mark("he himself");
  await readCareer();
  const nothing = () => {};
  return {
    night,
    scene,
    draw: nothing,
    move: nothing,
    frame() {
      r.setSize(W, Ht);
      cam.aspect = W / Ht;
      cam.updateProjectionMatrix();
      picture?.resize(r);
    },
    ...(kept ? { you: kept } : {}),
    view: nothing,
    screen: () => null,
    voices: () => [],
    home: () => null,
    hide: nothing,
    clear: nothing,
    inside: nothing,
    ray: () => new THREE.Ray(),
    street: nothing,
    people: [],
    others: [],
    walkers: () => [],
    gone: nothing,
    ready: () => Promise.resolve(),
    // (His own only: asked for ahead of his first picture, by the light and into the buffer he is drawn with.)
    shaders() {
      softly(scene);
      if (!night) takesSun(scene);
      return shadersOf(r, picture?.target ?? null, scene, cam, scene);
    },
    ahead: () => Promise.resolve(),
    later: () => Promise.resolve(),
  };
}
async function stand(night: boolean, rest?: () => Promise<void>): Promise<Stand> {
  // (A start on another street: this one is not made until he can walk, and then behind play.)
  const elsewhere = town.on && !rest && !opened && (q.has("at") || q.has("place"));
  /** It was not made at the start and is now: its people are waited for, so that it is whole when its way opens. */
  const behind = !!rest && unmade;
  opened = true;
  if (elsewhere && !town.asLive) {
    unmade = true;
    return hollow(night);
  }
  /** Taken down: whoever was still to come is not made. */
  let dead = false;
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
  /** What moves of the full people when the corner is live: each is told the moment and how long since the last picture. */
  const movers: ((t: number, dt: number) => void)[] = [];
  /** The two who stand elsewhere in the upright view: put where the view has them. */
  const places: ((upright: boolean) => void)[] = [];
  const scene = new THREE.Scene();
  let you: Stand["you"];
  /** Dad and Mrs. Pell, who walk their round. */
  const rovers: THREE.Object3D[] = [];
  const roverOf: Record<string, THREE.Object3D> = {};
  const t0 = performance.now();
  /** As the page opens, under the cover: a picture between two heavy things, so its bar moves. */
  const breathe = () => new Promise<void>((ok) => void requestAnimationFrame(() => ok()));
  const waits = town.on && !rest, jobs: ((rest: () => Promise<void>) => Promise<void>)[] = [];
  // (In one town, as it opens: he is made first, and the chip gets his paint ready while the street is built. In the same light and the same kind of
  // buffer as he will stand in, or it would be another paint.)
  let early: ReturnType<typeof makeHim> | null = null, firstOf: ReturnType<Awaited<ReturnType<typeof makeHim>>["dressed"]> | null = null;
  if (waits && !kept && walking && q.get("man") !== "0")
    try {
      early = makeHim();
      firstOf = (await early).dressed();
      const alone = new THREE.Scene();
      alone.environment = env;
      alone.add(firstOf[0].root, new THREE.DirectionalLight(), new THREE.DirectionalLight(), new THREE.HemisphereLight());
      // (By day he takes the sun's shadow, and that is another shader: asked for without it, his was built twice.)
      if (town.on && !town.night) (softly(alone), takesSun(alone));
      void shadersOf(r, Picture.can(r) ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }) : null, alone, new THREE.PerspectiveCamera(), alone);
      town.mark("he is made, his paint asked for");
    } catch (e) {
      tell("the player, early: " + String((e as Error)?.stack ?? e).slice(0, 300));
      early = firstOf = null;
    }
  // (The newsstand is painted with the town's signs, just below: his career is read first.)
  await readCareer();
  if (town.on && !shared) {
    const m = await import("./hoops-sheets");
    const pieces = rest ?? (waits ? sliced(0) : () => Promise.resolve());
    await pieces();
    const all = m.sheets();
    await pieces();
    const up = m.textures(Math.min(8, r.capabilities.getMaxAnisotropy()));
    await pieces();
    shared = { sheet: all.sheet, holes: all.holes, L: all.L, K: all.K, tex: [up.walls, up.cuts] };
  }
  town.mark("walls and signs are painted");
  // (As the page opens too: put together in one go it was a second and a half without one picture, three or four on a phone.)
  // (Only what is drawn blocks: drawn.ts.)
  let folkIn = true;
  const inStreet = new Set<string>();
  // (A fifth of a second of building, then a picture: at 30 ms the waiting for pictures was a third of the opening, and grew with every new thing in the
  // street. Nobody plays behind the cover; only its bar has to move.)
  const paced = rest ?? (waits ? sliced(220) : undefined);
  const place = await corner({ ...(paced ? { rest: paced } : {}), ...(shared ? { shared } : {}), night, keep, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), lite: q.get("lite") === "1", upright: Ht > W, live: LIVE, far: (q.get("far") ?? "ab") as "ab" });
  stats["builtMs"] = Math.round(performance.now() - t0);
  town.mark("the street is built");
  Object.assign(stats, place.counts);
  /** Everything of the street: not drawn while he is in a shop. */
  const street = new THREE.Group();
  street.add(place.group);
  scene.add(street, ...place.lights);
  scene.environment = env;
  /** Somebody and the dark under them, at the place the view gives them. */
  /** Those who are drawn somewhere else for once: they hold nobody here. */
  const nowhere = new Set<string>();
  const bodies: Record<string, { root: THREE.Object3D; dark: THREE.Object3D | null }> = {};
  const both = (id: string, root: THREE.Object3D, dark: THREE.Object3D | null, lift = 0) => {
    inStreet.add(id);
    bodies[id] = { root, dark };
    const two = place.both[id];
    if (two)
      places.push((upright) => {
        const [x, y, z, turn] = two[upright ? 1 : 0];
        root.position.set(x, y + lift, z);
        root.rotation.y = turn;
        root.updateMatrixWorld(true);
        dark?.position.set(x, y + 0.06, z);
      });
  };

  // The player in front: the one the player made, in their Park clothes (city-you.ts), standing as in the closet. Nobody made: a plain arcade man.
  if (town.on && kept) you = kept;
  else if (q.get("man") !== "0")
    try {
      const { dressed } = await (early ?? makeHim());
      const first = firstOf ?? dressed();
      if (walking) {
        you = standing(dressed, first, place.spots["you"]!, night, scene, () => [cam, picture?.target ?? null], town.on ? <T,>(o: T) => o : keep);
        if (town.on) kept = you;
      } else {
        const [ath, man] = first;
        keep({ dispose: () => man.dispose() });
        const [x, y, z, turn] = place.spots["you"]!;
        ath.root.position.set(x, y, z);
        ath.root.rotation.y = turn;
        ath.root.updateMatrixWorld(true);
        const dark = shadowOf(x, z, night, keep);
        scene.add(ath.root, dark);
        takesSun(ath.root);
        sunHim(ath.root, ath.bones);
        both("you", ath.root, dark);
      }
      stats["man"] = "there";
    } catch (e) {
      tell("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
      stats["man"] = "failed";
    }

  town.mark("he himself");
  // Dad (or Mom) on the way home says what really happened last in the career on this phone (city-home.ts). No career: as before.
  let home: FromHome | null = null;
  place.dry.more = () => rovers.map((o) => ({ x: o.position.x, y: o.position.y, z: o.position.z, turn: o.rotation.y, size: 1.06 }));
  place.about.more = () => rovers.map((o) => ({ x: o.position.x, z: o.position.z, r: 1.2 }));
  // The eight of the corner who are made in full: Lou hands Dee her fish, Coach Amos on the court's bench, Junie looks up at you, Dad
  // on his way home, Renata and Moe laughing outside the shoe store, Mrs. Pell with Biscuit.
  // (In one town, as the page opens: he can walk first, and they come one after the other. `later`.)
  // The shop's keeper is dressed here, before anybody is painted: clothes that turn up later make a second shader of the people's (2.4 s).
  const walking3 = () => place.swaps.map((q) => fullOf(q.look, night, q.box));
  const eight = async (rest?: () => Promise<void>) => {
    [home, jersey] = [await cityHome(), await cityJersey()];
    if (town.on) wardrobe.who = [...FULL, ...NEAR, ...MORE, ...walking3(), ...fans()].map((p) => (night ? p.night : p.day)).concat(KEEPER_WEARS);
    try {
      await rest?.();
      // (Only what these eight wear, by day or by night, and only the two builds they are made in: nothing else is asked for.)
      await loadFull([1, 2], [...new Set([...FULL, ...NEAR, ...MORE, ...walking3(), ...fans()].flatMap((p) => [p.day, p.night]).flatMap((o) => (o ? piecesOf(o) : [])).concat(piecesOf(KEEPER_WEARS)))]);
      const where = place.spots;
      // (The two furthest off take the lightest build.)
      const STEP: Record<string, 1 | -1> = { "city-dad": 1, "city-pell": -1 };
      // (For the picture they look over at you all the time. Walked past, they do it by themselves: notice.ts.)
      const LOOK: Record<string, number | undefined> = walking ? {} : place.looks;
      // (Those on the court, who are never near, and all of crowd-full.ts in the lightest build: a quarter of the triangles, and the same face and clothes.)
      const far: Record<string, 1 | 2> = { "city-amos": 2, "city-dad": 2, "city-passer": 2, "city-catcher": 2, "city-leaner": 2, "city-sitter": 2, ...Object.fromEntries(MORE.map((m) => [m.id, 2 as const])) };
      // (Dee, Lou and Mrs. Pell, the furthest of those still made finer, take the light build too, by night and by day: the street stands at its
      // limit of triangles by day as well, and these three were 40,000 of it.)
      Object.assign(far, { "city-dee": 2, "city-lou": 2, "city-pell": 2 });
      // (The nearest to where he starts first: whoever the cover does not wait for is far off.)
      const away = (id: string) => Math.hypot((where[id]?.[0] ?? 999) + 3, (where[id]?.[2] ?? 999) - 17);
      // (Those who only stand and chat step aside when he comes at them, as everybody on the other streets: not while they answer him, nor while a scene is told.)
      const ASIDE = new Set(["city-renata", "city-moe", "city-junie"]);
      const room = new Aside((x, z) => free(x, z), () => [...place.strollers.bodies(), ...rovers.map((o) => ({ x: o.position.x, z: o.position.z, r: 1.2 })), ...Object.entries(place.spots).filter(([id]) => id !== "you" && !roverOf[id] && !ASIDE.has(id)).map(([, s]) => ({ x: s![0], z: s![2], r: 1.1 }))]);
      if (LIVE) movers.push((t) => room.step(t));
      for (const q2 of [...FULL, ...NEAR, ...MORE].sort((a, b) => away(a.id) - away(b.id))) {
        const p = inJersey(asParent(q2, home), jersey);
        // (A place of its own: some are written down once for every time the street is built.)
        const spot = where[p.id] && (where[p.id] = [...where[p.id]!]);
        if (!spot) continue;
        await rest?.();
        if (dead) return;
        // (Dad and Mrs. Pell are caught in a step, and both look over at you.)
        // Live, Dad and Mrs. Pell walk a long loop (two straights and two wide turns, so Biscuit has room); the others breathe and glance.
        const goes = LIVE && !!STEP[p.id];
        const one = goes ? walker(p, night, far[p.id] ?? 1) : LIVE ? alive(p, night, far[p.id] ?? 1, LOOK[p.id] ?? 0) : person(STEP[p.id] ? { ...p, walks: STEP[p.id]! } : p, night, false, far[p.id] ?? 1, LOOK[p.id] ?? 0);
        keep({ dispose: one.gone });
        const [x, y, z, turn] = spot;
        one.ath.root.position.set(x, one.seat ? (p.id === "city-client" || p.id.startsWith("city-chair") ? y : 1.7) - one.seat : y, z);
        one.ath.root.rotation.y = turn;
        one.ath.root.updateMatrixWorld(true);
        if (p.id === "city-lou") warmFace(one.ath.root, night);
        ghostly(one.ath.root, p.holds === "dog" ? 2 : 0);
        town.mark("a piece");
        street.add(one.ath.root);
        const dark = !one.seat && p.id !== "city-lou" ? shadowOf(x, z, night, keep, y) : null;
        if (dark) street.add(dark);
        both(p.id, one.ath.root, dark);
        // (Made after the cover went: not seen until he is 80 ft off or looking elsewhere, so nobody appears beside him.)
        // (While he is on another street nobody can see them appear: none is held back, or he would come to half a street.)
        let held = (document.title === "walk" || document.title === "done") && !(town.on && town.at !== "coral");
        const here = () => {
          if (held) held = inSight(one.ath.root.position, cam, 9) && one.ath.root.position.distanceTo(cam.position) < 80;
          if (dark) dark.visible = !held;
          return !held;
        };
        if (held) one.ath.root.visible = false, dark && (dark.visible = false);
        if (goes) {
          rovers.push(one.ath.root);
          // (By day she turns short of the kids and their chalk.)
          roverOf[p.id] = one.ath.root;
          // (The loop stays on the road, short of you and of the kerbs, and turns toward the middle of the street. By day and by night each has another.)
          const goesRound = (x: number, z: number, turn: number, night: boolean, begin?: number) => {
          const [pace, long, rad, side] = p.id === "city-dad" ? [4.2, 10, 5, -x * Math.cos(turn) >= 0 ? 1 : -1] : [3.6, night ? 20 : 15, 7, -x * Math.cos(turn) >= 0 ? 1 : -1];
          const [fx, fz, nx, nz] = [Math.sin(turn), Math.cos(turn), Math.cos(turn) * side, -Math.sin(turn) * side];
          const round = 2 * long + 2 * Math.PI * rad;
          const at = (far: number): readonly [number, number, number] => {
            const s = far % round;
            let [f, n, h] = [0, 0, 0];
            if (s < long) [f, n, h] = [s, 0, 0];
            else if (s < long + Math.PI * rad) {
              const a = (s - long) / rad;
              [f, n, h] = [long + rad * Math.sin(a), rad * (1 - Math.cos(a)), a];
            } else if (s < 2 * long + Math.PI * rad) [f, n, h] = [2 * long + Math.PI * rad - s, 2 * rad, Math.PI];
            else {
              const a = (s - 2 * long - Math.PI * rad) / rad;
              [f, n, h] = [-rad * Math.sin(a), rad * (1 + Math.cos(a)), Math.PI + a];
            }
            return [x + fx * f + nx * n, z + fz * f + nz * n, turn + h * side];
          };
          // (They stop before they walk into anybody, and go round: strollers.ts.)
          return new Loop(pace, at, () => [...place.strollers.bodies(), ...rovers.filter((o) => o !== one.ath.root).map((o) => ({ x: o.position.x, z: o.position.z, r: 1.2 }))], 1.1, begin);
          };
          let loop = goesRound(x, z, turn, night);
          // (With the hour onto the other round, from where it begins: never while either end can be seen.)
          const two = place.hours[p.id];
          if (two) {
            const began = (n: boolean) => two[n ? 1 : 0];
            let on = night;
            place.comings.add({
              at: () => [one.ath.root.position.toArray(), [began(!on)[0], 0, began(!on)[2]]],
              turn: (n) => {
                on = n;
                loop = goesRound(began(n)[0], began(n)[2], began(n)[3], n, 0);
                place.spots[p.id]!.splice(0, 4, ...began(n));
              },
            }, night);
          }
          const step = spared(one.step);
          movers.push((t, dt) => {
            const { x: px, z: pz, turn: way, speed } = loop.step(t, dt);
            one.ath.root.position.set(px, y, pz);
            one.ath.root.rotation.y = way;
            if ((one.ath.root.visible = here() && inSight(one.ath.root.position, cam, 9))) step(dt, speed, one.ath.root.position.distanceTo(cam.position));
            dark?.position.set(px, y + 0.06, pz);
          });
        } else if (LIVE) {
          let gone = 0;
          const moved = ASIDE.has(p.id) && !one.seat ? room.add({
            figs: { walker: (_i, x, z) => {
              const at = one.ath.root.position;
              gone += Math.hypot(x - at.x, z - at.z);
              at.x = x, at.z = z, (spot[0] = x), (spot[2] = z);
              if (dark) (dark.position.x = x), (dark.position.z = z);
            } },
            i: 0, turn, stride: 4, at: [x, z], busy: () => telling !== null || answering.has(p.id),
          }) : null;
          const two = place.hours[p.id];
          if (two) {
            let on = night;
            place.comings.add({
              at: () => [two[0], two[1]].map(([x, y, z]) => [x, y, z] as const),
              turn: (n) => {
                const [x, y, z, turn] = two[n ? 1 : 0];
                one.ath.root.position.set(x, y, z), (one.ath.root.rotation.y = turn), one.ath.root.updateMatrixWorld(true);
                dark?.position.set(x, y + 0.06, z);
                place.spots[p.id]!.splice(0, 4, x, y, z, turn);
                moved?.(x, z, turn);
                on = n;
              },
            }, on);
          }
          movers.push((_t, dt) => {
            if ((one.ath.root.visible = here() && inSight(one.ath.root.position, cam))) one.step(dt, dt > 0 && gone < 1 ? gone / dt : 0);
            gone = 0;
          });
        }
      }
      // Whoever plain comes near is made in full (near-far.ts).
      if (LIVE) movers.push(await nearFar(place.swaps, night, (o) => void keep(o), street, () => cam, rest));
      stats["four"] = "there";
    } catch (e) {
      tell("the four: " + String((e as Error)?.stack ?? e).slice(0, 400));
      stats["four"] = "failed";
    }
  };
  if (q.get("four") !== "0" && elsewhere) {
    // (What they wear is said now, as before: said later, the people's shader would be made a second time.)
    wardrobe.who = [...FULL, ...NEAR, ...MORE, ...walking3()].map((p) => (night ? p.night : p.day)).concat(KEEPER_WEARS);
    let coming: Promise<void> | null = null;
    const bring = () =>
      (coming ??= eight(breathe)
        .then(async () => {
          if (dead) return;
          // (Their shaders are asked for here, not at the first picture of them.)
          if (!night) (softly(scene), takesSun(scene));
          await shadersOf(r, picture?.target ?? null, scene, cam, scene);
        })
        .catch((e: unknown) => tell("the eight: " + String(e)))
        .then(() => void (town.folk === bring && (town.folk = undefined))));
    town.folk = bring;
  } else if (q.get("four") !== "0") {
    const made = eight(rest ?? (waits ? breathe : undefined));
    // (Nobody appears beside him: the town opens once they are made. Only a download that hangs is not waited for: cover.ts.)
    await (town.on ? Promise.race([made, new Promise<void>((ok) => setTimeout(ok, behind ? COVER_MOST : Math.max(0, COVER_MOST - performance.now())))]) : made);
  }

  // DRIP SHOP's room, well off the street: drawn only while he is in it, the street only while he is not.
  await rest?.();
  const room = walking ? dripRoom(night, keep) : null;
  if (room) {
    room.position.set(...ROOM_AT);
    room.visible = false;
    scene.add(room);
    const keeper = async (rest?: () => Promise<void>) => {
    try {
      // Somebody behind the counter: Dot, who knows what came in this week.
      await loadStreet(1, piecesOf(KEEPER_WEARS)).then(loadPrints);
      const { skirt: _s, earrings: _e, from: _f, ...plain } = KEEPER_LIKE as typeof KEEPER_LIKE & { skirt?: unknown; earrings?: unknown };
      await rest?.();
      const dot = alive({ ...plain, id: "city-dot", name: "Dot", size: 0.95, day: KEEPER_WEARS, night: KEEPER_WEARS, pose: "i_tall", holds: null } as typeof KEEPER_LIKE, false, 1, 0);
      keep({ dispose: dot.gone });
      dot.ath.root.position.set(6.3, 0, -16.7);
      dot.ath.root.rotation.y = 0;
      dot.ath.root.updateMatrixWorld(true);
      room.add(dot.ath.root);
      movers.push((_t, dt) => room.visible && dot.step(dt, 0));
      stats["keeper"] = "there";
    } catch (e) {
      tell("the shop's keeper: " + String((e as Error)?.stack ?? e).slice(0, 400));
      stats["keeper"] = "failed";
    }
    };
    await keeper(rest ?? (waits ? breathe : undefined));
  }

  // The camera: behind the player and a little above, down the street to the sea. Upright it stands further back and looks up more.
  const cam = new THREE.PerspectiveCamera(38, W / Ht, 0.5, 9000);
  const picture = town.picture ?? (Picture.can(r) ? (town.on ? graded(new Picture(PHONE ? 2 : 4, FINISH)) : keep(graded(new Picture(4, FINISH)))) : null);
  stats["glow"] = !!picture;
  Object.assign(town, { picture, scene });
  const frame = () => {
    const wide = W > Ht;
    r.setSize(W, Ht);
    cam.fov = num("fov", wide ? 38 : 66);
    cam.aspect = W / Ht;
    cam.position.set(num("cx", wide ? 3.6 : 6), num("cy", wide ? 6.3 : 5.2), num("cz", wide ? 35 : 31));
    cam.lookAt(num("lx", wide ? -0.5 : -9), num("ly", wide ? 6.4 : 11), num("lz", wide ? -60 : -40));
    cam.updateProjectionMatrix();
    picture?.resize(r);
    for (const f of places) f(!wide);
  };
  // (For the measurements: how many are still as they were before the hour turned.)
  Object.assign(window, { LATE: () => place.comings.late(daylight.n.value > 0.5), HOUR: () => clock.hour });
  const shades = new Shades(street), spot = new THREE.Vector3();
  keep({ dispose: () => shades.gone() });
  /**
   * Every shape up to the graphics chip before the first picture, a few at a time: all of them with that one picture held the page. Drawn into a speck of a
   * picture of the same kind as the screen's (the same shaders), which nobody sees: the screen goes on showing where he is.
   */
  const sent = async (like: THREE.WebGLRenderTarget, rest: () => Promise<void>) => {
    const speck = new THREE.WebGLRenderTarget(4, 4, { type: like.texture.type, samples: like.samples });
    // (By layers, not by hiding: a shape hidden would take what hangs on it with it. The lights are on the layer too, or the shaders would be others.)
    const LAYER = 31, mask = cam.layers.mask;
    const shapes: THREE.Mesh[] = [], lights: THREE.Object3D[] = [];
    scene.traverseVisible((o) => ((o as THREE.Mesh).geometry ? void shapes.push(o as THREE.Mesh) : (o as THREE.Light).isLight ? void lights.push(o) : undefined));
    for (const o of lights) o.layers.enable(LAYER);
    for (let i = 0; i < shapes.length; ) {
      const some: [THREE.Mesh, boolean][] = [];
      // (So many points at a time: one large shape goes by itself.)
      for (let points = 0; i < shapes.length && points < 30000; i++) {
        const o = shapes[i]!;
        points += o.geometry.attributes["position"]?.count ?? 0;
        some.push([o, o.frustumCulled]);
        o.layers.enable(LAYER);
        o.frustumCulled = false;
      }
      cam.layers.set(LAYER);
      r.setRenderTarget(speck);
      r.render(scene, cam);
      r.setRenderTarget(null);
      cam.layers.mask = mask;
      for (const [o, culled] of some) (o.layers.disable(LAYER), (o.frustumCulled = culled));
      await rest();
    }
    for (const o of lights) o.layers.disable(LAYER);
    speck.dispose();
  };
  const draw = () => {
    shades.sync();
    r.toneMappingExposure = 1 + 0.12 * daylight.n.value;
    scene.environmentIntensity = 0.3 - 0.18 * daylight.n.value;
    r.info.reset();
    sunPass(r, scene, cam, night);
    if (picture) picture.render(r, scene, cam);
    else r.render(scene, cam);
  };
  frame();
  softly(scene);
  // (His own place and DRIP SHOP are rooms of this scene: in there their own dark corners are read, and their lamps.)
  softStreet(scene, () => inRoom || "coral", () => (inRoom ? 1 : daylight.n.value), sunOf(SUN));
  return {
    // (Not what it was built at: what it is now.)
    get night() {
      return daylight.n.value > 0.5;
    },
    scene,
    draw,
    frame,
    street: (t) => place.tick(t),
    people: movers,
    move(t, dt) {
      looking(cam);
      place.tick(t);
      // (While he is in a room or another street nobody sees any of this one.)
      place.comings.tick(dt, daylight.n.value > 0.5, (at) => street.visible && inSight(spot.set(...at), cam, 4));
      for (const m of movers) m(t, dt);
    },
    ...(you ? { you } : {}),
    view(from, to, fov, near = 0.5) {
      if ((fov && cam.fov !== fov) || cam.near !== near) {
        cam.fov = fov ?? cam.fov;
        cam.near = near;
        cam.updateProjectionMatrix();
      }
      cam.position.set(...from);
      cam.lookAt(...to);
    },
    screen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(cam);
      return v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 ? null : [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * Ht];
    },
    home: () => home,
    clear(from, to) {
      const [dx, dz] = [to[0]! - from[0]!, to[2]! - from[2]!], long = Math.hypot(dx, dz) || 1;
      for (const [id, o] of Object.entries(roverOf)) {
        const [x, z] = [o.position.x - from[0]!, o.position.z - from[2]!], along = (x * dx + z * dz) / long;
        // (As wide as the picture is there, and her dog's length more.)
        if (along < -5 || along > long + 1 || Math.abs(x * dz - z * dx) / long > 5 + Math.max(0, along) * 0.6) continue;
        o.visible = false;
        const dark = bodies[id]?.dark;
        if (dark) dark.visible = false;
      }
    },
    hide: (id, on = true) => {
      const b = bodies[id];
      if (b?.dark) b.dark.visible = !on;
      if (!on) return void nowhere.delete(id);
      if (b) b.root.visible = false;
      nowhere.add(id);
    },
    voices: () => [
      ...Object.entries(place.spots)
        .filter(([id]) => id !== "you")
        .map(([id, sp]) => ({ id, x: roverOf[id]?.position.x ?? sp![0], y: sp![1] + 7.1, z: roverOf[id]?.position.z ?? sp![2] })),
      ...Object.entries(SAY_AT).map(([id, [x, y, z]]) => ({ id, x, y, z })),
    ],
    ray(x, y) {
      const r = new THREE.Raycaster();
      r.setFromCamera(new THREE.Vector2(x, y), cam);
      return r.ray;
    },
    inside(on, theirs) {
      street.visible = !on;
      // (Past his own walls the picture is their colour, never black.)
      scene.background = on && theirs ? new THREE.Color(night ? "#5a4444" : "#3b677a") : null;
      if (room) room.visible = on && !theirs;
      if (theirs && theirs.parent !== scene) scene.add(theirs);
      if (theirs) theirs.visible = on;
      if (!on) {
        cam.near = 0.5;
        frame();
      }
    },
    get others() {
      const named = Object.entries(place.spots)
        .filter(([id]) => !["you", "city-dad", "city-pell"].includes(id))
        .map(([id, sp]) => ({ name: id, x: sp![0], z: sp![2], r: 1.1 }));
      return drawnOnly(named, place.stood.map(([x, z]) => ({ name: "somebody", x, z, r: SOMEBODY })), (id) => inStreet.has(id), () => folkIn);
    },
    walkers: (t) => [...rovers.filter((o) => ![...nowhere].some((id) => roverOf[id] === o)).map((o) => ({ name: "a walker", x: o.position.x, z: o.position.z, r: 1.3 })), ...place.walkers(t).map(([x, z]) => ({ name: "a walker", x, z, r: SOMEBODY }))],
    gone() {
      [dead, town.folk] = [true, undefined];
      // (In one town the materials stay: room-ready.ts.)
      throwOut(trash, town.on, scene);
    },
    async later(rest) {
      for (const job of jobs.splice(0)) await job(rest);
    },
    shaders() {
      // (The sun is given to every material at the first picture, and each was then built a second time: so it is given before they are asked for.)
      if (!night) (softly(scene), takesSun(scene));
      return shadersOf(r, picture?.target ?? null, scene, cam, scene);
    },
    ahead(theirs = room ?? undefined) {
      if (!theirs) return Promise.resolve();
      // (The lights are counted as the shaders are asked for, not when they are ready: the street's are off for that moment only.)
      const was = street.visible;
      const shown = theirs.visible;
      [street.visible, theirs.visible] = [false, true];
      const asked = shadersOf(r, picture?.target ?? null, theirs, cam, scene);
      [street.visible, theirs.visible] = [was, shown];
      return asked;
    },
    async ready() {
      if (!night) (softly(scene), takesSun(scene));
      // (One thing after the other: all at once is a wait of its own.)
      for (const o of [...place.group.children, ...street.children.filter((o) => o !== place.group), ...(room?.children ?? [])]) {
        await shadersOf(r, picture?.target ?? null, o, cam, scene);
        await rest?.();
      }
      const carry = new Set<THREE.Texture>();
      const take = (v: unknown) => {
        const t = v as THREE.Texture | null;
        if (t?.isTexture && !t.isRenderTargetTexture && (t.image as { width?: number } | null | undefined)?.width) carry.add(t);
      };
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const one of Array.isArray(m) ? m : m ? [m] : []) {
          for (const v of Object.values(one)) take(v);
          for (const u of Object.values((one as THREE.ShaderMaterial).uniforms ?? {})) take((u as THREE.IUniform).value);
        }
      });
      for (const t of carry) (r.initTexture(t), await rest?.());
      looking(cam);
      place.tick(num("t", 40));
      if (rest && picture) await sent(picture.target, rest);
      const culled: THREE.Object3D[] = [];
      scene.traverse((o) => (o.frustumCulled ? void ((o.frustumCulled = false), culled.push(o)) : undefined));
      draw();
      for (const o of culled) o.frustumCulled = true;
    },
  };
}

// (No hour asked for: the phone's own clock says, and the button still changes it.)
if (town.on) town.night = nightAt(q.get("hour"));
// (&clock=19.2: the town at that hour, standing; &runs=1: and its day goes on from there.)
setDay(town.hour !== undefined ? lookAt(town.hour) : q.has("clock") ? lookAt(num("clock", 12)) : plain(nightAt(q.get("hour"))));
// (&rain=1: it rains and goes on raining.)
if (q.get("rain") === "1") (clock.wet = true), setWeather({ fall: 1, soak: 1, gray: 1 }), setDay(under(daylight.look, 1));
// (&evening=rain or fog: that evening's weather as it is at half past six.)
const evening = q.get("evening");
if (evening === "rain" || evening === "fog") {
  const w = eveningAt(18.5, evening);
  (clock.wet = true), setWeather(w), setDay(under(daylight.look, w.gray));
}
let now = await stand(daylight.n.value > 0.5);
/** What waits only in the evening waits from sunset to sunrise (the town's own clock). */
const itsHour = (room: TownRoom, night?: true): boolean => !(PLACES[room]?.evening || night) || daylight.look.sun < 0.2;
/** The scenes of his career that wait on this street, their marks (tale-town.ts), and the one that is being told out here. */
let tale: TaleTown = NOBODY, marks: TaleMark[] = [], extras: Partial<Record<TownRoom, Cast>> = {}, telling: StreetTale | null = null, panel: ReturnType<typeof wallPanel> | null = null, square: ReturnType<typeof wallPanel> | null = null;
let ms = 0;
if (town.on) {
  // (Every shader asked for at once, so the chip can work on all of them together, and only then the first picture.)
  r.debug.checkShaderErrors = false;
  now.frame();
  await now.shaders();
  town.mark("shaders");
}
// (The first picture asks every shader what it takes, all in one go: a third of a second on this PC. Asked one by one here, pictures in between.)
if (town.on) {
  const rest = sliced();
  for (const p of r.info.programs ?? []) (p.getUniforms(), await rest());
}
for (let i = 0; i < (town.on ? 1 : 24); i++) {
  now.move(num("t", 40) + i / 30, 0);
  const a = performance.now();
  now.draw();
  if (i > 3) ms = Math.max(0, performance.now() - a);
  if (i % 8 === 0) await new Promise((ok) => requestAnimationFrame(ok));
}
/** Every picture the scene holds, once each, with their smaller copies (as scripts/park/court.ts counts them). */
const count = () => {
  const seen = new Map<string, number>();
  const take = (v: unknown) => {
    const x = v as THREE.Texture | null;
    if (!x || !(x as { isTexture?: boolean }).isTexture) return;
    const im = x.image as { width?: number; height?: number } | undefined;
    if (!im?.width || !im.height) return;
    seen.set(x.uuid, im.width * im.height * 4 * (x.generateMipmaps ? 4 / 3 : 1));
  };
  now.scene.traverse((o) => {
    const ms2 = (o as THREE.Mesh).material;
    for (const m of Array.isArray(ms2) ? ms2 : ms2 ? [ms2] : []) {
      for (const v of Object.values(m)) take(v);
      for (const v of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take((v as THREE.IUniform).value);
    }
  });
  Object.assign(stats, { hour: now.night ? "night" : "day", w: W, h: Ht, draws: r.info.render.calls, triangles: r.info.render.triangles, pictures: seen.size, MB: +([...seen.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1), programs: r.info.programs?.length ?? 0, said });
};
count();
stats["lastPictureMs"] = +ms.toFixed(1);
// (save=name: the picture goes to the server that serves this page, which writes it to a file: corner-serve.ts.)
if (q.get("save")) {
  await fetch(`/shot?name=${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((b2) => ok(b2!))) }).catch(() => undefined);
}
if (!town.on) document.title = "done";
// (In one town the cover stays until the people are there too: town-page.ts takes it away.)
if (!town.on) waiting?.remove();
town.mark("first picture drawn");

// ── moving, and measured ─────────────────────────────────────────────────
if (LIVE) {
  const gl = r.getContext();
  const dot = new Uint8Array(4);
  const heap = () => +(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1);
  /** The middle one, the one 95 of 100 are quicker than, and the worst (ms). */
  const cut = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    const at = (k: number) => +(s[Math.min(s.length - 1, Math.floor(s.length * k))] ?? 0).toFixed(2);
    return { mid: at(0.5), p95: at(0.95), worst: at(1), over17: a.filter((x) => x > 17.2).length, over33: a.filter((x) => x > 33.8).length };
  };
  const start = performance.now();
  const hour = () => num("t", 40) + (performance.now() - start) / 1000;
  let [gaps, work, last, on] = [[] as number[], [] as number[], 0, false];
  /** The late ones: when in the hour, how long since the picture before, and the page's own share of it (ms). */
  let late: [number, number, number][] = [];
  let was = hour();
  const sound = new CornerSound();
  const feet = new Feet();
  if (town.on) followSetting(sound, () => now.night);
  hears.it = sound.own;
  /** His steps, from his feet as they are drawn. */
  const treads = (u: NonNullable<Stand["you"]>, speed: number, dt: number, shop: boolean) => {
    const b = u.body?.();
    if (b) for (const s of feet.see(b, speed, dt)) sound.foot(floorAt(me.x, me.z, shop), s.hard, s.pan);
  };
  if (q.get("runs") === "1") {
    daylight.turned = (night) => {
      if (sound.playing) sound.night(night);
      if (town.on) (town.night = night), void town.turned?.();
    };
    runDay(town.hour ?? num("clock", daylight.n.value > 0.5 ? 22 : 10), town.on ? leaveAt : undefined);
  }
  /** Everything that moves, moved on to this moment. */
  const move = (t: number) => {
    // (The tram's round is 50 s: at 22 it sets off toward us from the left, at 42 it leaves to the right.)
    const [p0, p1] = [((was % 50) + 50) % 50, ((t % 50) + 50) % 50];
    if (p0 < 22 && p1 >= 22) sound.tram(-1, 12);
    // (Seen coming: he is on this street while the page runs on, not waking up.)
    if (p0 < 22 && p1 >= 22 && t > was && t - was < 0.5 && (!town.on || town.at === "coral")) didToday("saw:tram");
    if (p0 < 42 && p1 >= 42) sound.tramGoes(1, 8);
    // (The street's small stories say themselves what of them is heard. Not after the page has slept.)
    if (t > was && t - was < 0.5) for (const h of lifeHeard(was, t, now.night)) sound.life(h.what, h.pan, h.far);
    const gone = Math.max(0, t - was), dt = Math.min(0.1, gone);
    now.move(t, dt);
    for (const c of Object.values(extras)) {
      if (c.ath.root.parent !== now.scene) now.scene.add(c.ath.root);
      const here = (c.ath.root.visible = itsHour(c.room, c.night) || telling?.place === PLACES[c.room]);
      if (c.instead) now.hide(c.instead, here);
      if (c.thing) c.thing.visible = here;
      if (!here) continue;
      c.ath.root.position.set(c.at.x, c.at.y, c.at.z);
      c.step(dt, 0, c.side);
      if (c.thing && c.thing.parent !== now.scene) now.scene.add(c.thing);
    }
    for (const p of [panel, square]) if (p && p.mesh.parent !== now.scene) now.scene.add(p.mesh);
    for (const m of marks) (m.into(now.scene), m.step(t), m.show(!telling && (!m.room || itsHour(m.room, m.night))));
    if (me.home) company?.step(dt);
    was = t;
    if (walking) {
      inRoom = me.home ? "home" : me.shop ? "drip" : "";
      // (He goes by the clock however far apart the pictures come, in steps no wall can be walked through. Not after the page has slept.)
      let left = Math.min(0.5, gone);
      do {
        stride(Math.min(0.1, left), t);
        left -= 0.1;
      } while (left > 0.001);
      if (!telling) talk(t);
    }
  };
  // ── walking: the trial ──
  /** Where he is, which way he faces, which way the camera looks. */
  /** (`eye`: the way the picture looks, which a wall can turn from the player's own heading.) */
const store = () => { try { return localStorage; } catch { return null; } };
const me = { home: false, eye: Math.PI, x: 0, z: 0, heading: Math.PI, yaw: Math.PI, back: CAM.back as number, set: false, speed: 0, bend: 0, by: 0, way: "", door: "" as string | null, shop: false, rack: "", wait: false, knock: 0 };
  /** His thumbs and the camera they turn: one for all the streets. */
  let hand: You | null = null;
  /** The skateboard (board-on.ts). */
  let skate: Skate | null = null;
  /**
   * The street for somebody in the air over the rail and the bench: all that stands there but those two. (What holds one here is taken from what is drawn, anew with
   * every street: solids.ts. The two are not among it then, and put back.)
   */
  const OPEN_AIR: Ground = { ...STREET, boxes: [] };
  const edgesStand = () => {
    if (!EDGES.length || (STREET.boxes.length === OPEN_AIR.boxes.length + EDGES.length && STREET.boxes.at(-1)?.name === "the skate bench")) return;
    const rest = STREET.boxes.filter((o) => !/^the skate/.test(o.name));
    (STREET.boxes as Box2[]).splice(0, STREET.boxes.length, ...rest, ...EDGES.map(boxOf));
    (OPEN_AIR.boxes as Box2[]).splice(0, OPEN_AIR.boxes.length, ...rest);
  };
  const round = pressing();
  const sign = document.createElement("div");
  /** The timer that takes the sign away again. */
  let told = 0;
  const atEnd = waiter();
  /** Seconds into the look round at the start (arrival.ts); -1 before and after it. A tap or a key ends it. */
  let looks = -1;
  town.look = () => {
    if (town.at !== "coral" || !takesALook(store())) return;
    looks = 0;
    const stop = () => (looks = -1);
    for (const e of ["pointerdown", "keydown"] as const) window.addEventListener(e, stop, { once: true, capture: true });
  };
  /** Where he came in with his back to the games, while he still stands so: the word at the top says where they are. Null: he has turned or gone. */
  let lost: [number, number] | null = null;
  const stride = (dt: number, t: number) => {
    const u = now.you;
    if (!u) return;
    if (!me.set) {
      [me.x, me.z, me.heading, me.set] = [u.at[0], u.at[2], u.at[3], true];
      const b = backTo("coral");
      if (b) (me.x = b.x), (me.z = b.z), (me.heading = me.yaw = me.eye = b.heading), hand?.look(b.heading);
      else if (town.on && !town.elsewhere) lost = [me.x, me.z];
      if (town.on) (town.where ??= {}).coral = () => ({ place: "coral", x: me.x, z: me.z, heading: me.heading });
    }
    edgesStand();
    skate?.shows(!telling && !me.shop, me, me.speed);
    if (telling) {
      telling.step(dt);
      // (In his own place all of it is as far from the doorway as here from the middle of the street.)
      const y = me.home ? ROOM_AT[1] : groundY(me.x), [ox, oz] = me.home ? [ROOM_AT[0], ROOM_AT[2]] : [0, 0];
      u.put(ox + me.x, y, oz + me.z, me.heading);
      u.step(dt, telling.speed);
      const a = u.body?.();
      if (a) dressHim?.(a as unknown as Athlete, dt);
      him(ox + me.x, y, oz + me.z);
      if (telling.on) return;
      telling = null;
      hand!.release();
      ended();
    }
    const p = hand!.push();
    // (Through a door, the thumb counts again only once it has let go: else he walks on into the first thing inside.)
    if (me.wait && p.much === 0) me.wait = false;
    // (Come round from the other part of town with the thumb held: it carries him straight on until it is lifted.)
    const pushed = p.much > 0 ? Math.atan2(p.y, p.x) : null;
    me.bend = bent(me.bend, me.by, pushed);
    if (me.bend) [p.x, p.y] = [p.x * Math.cos(me.bend) - p.y * Math.sin(me.bend), p.x * Math.sin(me.bend) + p.y * Math.cos(me.bend)];
    const want = me.wait ? (hand!.stop(), 0) : hand!.speed(dt, paceOf(p.much), p.much > 0 ? turnTo(me.heading, goes(p, me.shop ? Math.PI : me.eye)) : 0);
    me.yaw = hand!.view(dt).yaw;
    if (me.shop) return within(u, p, want, dt);
    const pitch = hand!.view(0).pitch;
    let went = 0;
    // Those who walk hold him like anybody; if one walks into him he is moved out of their way.
    const walkers = now.walkers(t);
    // (They go round him: nobody pushes him. One who is that near all the same doesn't hold him.)
    const all = [...now.others, ...walkers.filter((w) => !touching(w, me))];
    // (Where he came down between things: what he touches just now doesn't hold him, and only that, so he always gets out.)
    const far = all.filter((o) => Math.hypot(o.x - me.x, o.z - me.z) > o.r + BODY);
    const loose = (x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }) => walk(x, z, dx, dz, far, keep, touchesEdge ? OPEN_AIR : STREET), touchesEdge = !free(me.x, me.z, []) && free(me.x, me.z, [], OPEN_AIR);
    // (On the board he is longer and quicker than on foot: everybody has that much more room round them, or the board went into them.)
    const roomy = skate?.on ? all.map((o) => ({ ...o, r: o.r + BOARD_ROOM })) : all, past = skate?.on ? roomy.filter((o) => Math.hypot(o.x - me.x, o.z - me.z) > o.r + BODY) : far;
    if (skate?.on) went = skate.step(me, dt, p.much > 0 && !me.wait ? goes(p, me.eye) : null, p.much, { step: (x, z, dx, dz, keep) => walk(x, z, dx, dz, roomy, keep, RIDDEN), y: groundY, edges: EDGES, over: (x, z, dx, dz, keep) => walk(x, z, dx, dz, past, keep, OPEN_AIR), out: (x, z, dx, dz, keep) => walk(x, z, dx, dz, past, keep, touchesEdge ? OPEN_AIR : STREET), clear: (x, z) => free(x, z, roomy, RIDDEN) }, [...STREET.posts, ...roomy]);
    else if (want > 0.05 && dt > 0) {
      // (Let go of, he runs out his last step the way he was going.)
      const way = p.much > 0 ? goes(p, me.eye) : me.heading;
      me.heading = turned(me.heading, way, want, dt);
    }
    if (!skate?.on) [me.x, me.z, went] = press(round, me.x, me.z, me.heading, want, dt, (x, z, dx, dz, keep) => (EDGES.length && !free(x, z, all) ? loose : (a: number, b: number, c: number, d: number, k: typeof keep) => walk(a, b, c, d, all, k))(x, z, dx, dz, keep));
    // (Past the end only once the street he comes to stands: till then he is held at the end of this one, not out past it. town.ts waiter.)
    const beyond = wayTo("coral", me.x);
    if (town.on) {
      // (The top of the street is two ways, basketball and football: each has its own barrier, there only when he is near and it is not standing.)
      let waits = false;
      for (const [part, from, to] of [["hoops", 0, 45], ["field", -40, 0]] as const) {
        const open = !!town.come[part] && town.there[part]?.() !== false, near = me.z > MEET.coral.out - 16 && (part === "hoops") === me.x >= 0;
        const way = { axis: "z" as const, at: MEET.coral.out, side: 1 as const };
        if (!open && !near) ungate("coral-" + part);
        else gate("coral-" + part, now.scene, () => { const [a, b] = gateAcross((x, z) => free(x, z, []), way, from, to); return { ...way, from: a, to: b, y: groundY((a + b) / 2) }; }, open, now.night, dt, me, r);
        waits ||= !open && near && Math.cos(me.heading) > 0.3;
      }
      town.hurry = waits;
    }
    const shut = town.on && me.z > MEET.coral.out - 1 ? atEnd(!!town.come[beyond] && town.there[beyond]?.() !== false, performance.now()) : "over";
    if (shut !== "over" && leaves("coral", me.z)) (me.z = MEET.coral.out + 0.01), (went = 0), waited(round);
    // (Against a wall his legs go no faster than he does.)
    me.speed = went;
    const y = groundY(me.x);
    if (skate?.on) skate.draw(u, now.scene, me, y, dt);
    else {
      u.put(me.x, y, me.z, me.heading);
      u.step(dt, went);
      skate?.walks(u, now.scene, dt);
    }
    him(me.x, y, me.z);
    nextAt("home", now.scene, me.x, me.z, t, sign.style.opacity === "1");
    if (!skate?.on) treads(u, went, dt, false);
    sound.where(me.z);
    sound.speaker(me.x, me.z, me.yaw, daylight.n.value > 0.5);
    // (Something between the camera and him: it comes closer, quickly; and goes back out slowly.)
    ghostAt(me.x, y, me.z);
    // (People never move the camera, they thin away: ghost.ts. Only houses and things bring it nearer.)
    const wants = backOf(me.x, me.z, me.yaw, SEAT);
    me.back = follows(me.back, wants, dt, !!skate?.on);
    const ride = skate?.sees(dt);
    const c = camOf(me.x, y, me.z, me.yaw, pitch, me.back + (ride?.back ?? 0), SEAT);
    if (ride) c.from[1] -= ride.down;
    // (Looking down the street from just behind the post, its blank backs filled a third of the picture: not there to be seen from that side.)
    const post = now.scene.getObjectByName("the signpost");
    if (post) post.visible = !(Math.cos(me.yaw) < 0 && c.from[2] > post.position.z - 2 && c.from[2] < post.position.z + 22);
    me.eye = c.seen;
    // (Upright the picture is tall: the camera looks down a touch, so the street has most of it: you-walk.ts UP_TIP.)
    if (Ht > W) c.to[1] -= UP_TIP;
    // (Nobody and nothing is cut at the lens any more: whoever is too near is gone altogether, ghost.ts.)
    const peek = looks < 0 ? null : arriveLook((looks += dt), { from: c.from, to: c.to, deg: num("fov", W > Ht ? 38 : 66) });
    if (!peek) looks = -1;
    now.view(peek?.from ?? c.from, peek?.to ?? c.to, peek?.deg ?? (ride ? num("fov", W > Ht ? 38 : 66) + ride.wide : undefined));
    const door = doorAt(me.x, me.z);
    // (Near PACK DAY: its man is loaded on the street, and stands there when the room opens.)
    if (door === "PACK DAY") void packReady().catch(() => undefined);
    if (door === "FRESH CUTS" && !cutsAsked) (cutsAsked = true), cutsAhead(wear);
    // (At the rail by the sea one looks for PACK DAY: it is along to the left.)
    // (Turned, by the camera, or some steps on: he has seen for himself.)
    if (lost && (Math.cos(me.yaw) > -0.5 || Math.hypot(me.x - lost[0], me.z - lost[1]) > 6)) lost = null;
    const on = !door && lost ? "GAMES · turn around" : !door && me.z < STREET.bounds.z0 + 4 && me.x > -10 && me.x < 8 && Math.cos(me.heading) < -0.5 ? (town.on ? "PACK DAY · to your left   |   GAMES · turn around" : "PACK DAY · to your left") : town.on && !door ? saysWay("coral", me.x, Math.min(me.z, MEET.coral.out), me.heading, (p2) => !!town.come[p2] && town.there[p2]?.() !== false, shut === "long") : "";
    const to = town.on ? heads(me.x, me.z, me.heading, skate?.on ? skate.speed : undefined) : null;
    // (The other streets are only fetched and built for somebody who walks up toward them.)
    if (to) town.fetch?.(to);
    if (to && went > 0.5) void town.beside?.(to);
    if (town.on && leaves("coral", me.z)) {
      // (Over only once that street stands: until then he is still on this one, with the sign's "one moment", and nothing is black.)
      const over = wayTo("coral", me.x);
      if (town.there[over]?.() === false) void town.beside?.(over);
      else town.cross(over, me.x, pushed);
    }
    // (A scene that waits here comes before a hint of which way a door lies.)
    if (!door && tells(dt, p.much === 0 && went < 0.1)) me.door = null;
    else if (door !== me.door || on !== me.way) {
      [me.door, me.way] = [door, on];
      sign.textContent = door ? (door === "PACK DAY" ? "PACK DAY · across the lane" : behindDoor(door) ? `${door} · ${behindDoor(door)!.line}` : door) : on;
      // (DRIP SHOP is walked into: its shaders are asked for at its door, or its first picture waits two seconds for them.)
      if (door === "YOUR PLACE" && !readied && !homing && behindDoor(door)) void ready(behindDoor(door)).catch(() => (readied = null));
      if (door === "DRIP SHOP" && shopAsked !== now) ((shopAsked = now), void now.ahead());
      // (A door's sign is also its handle: a tap goes in.)
      sign.style.pointerEvents = door ? "auto" : "none";
      sign.onclick = () => door && enter(door);
      sign.style.opacity = door || on ? "1" : "0";
      // (Where the street goes on is said for three seconds and goes: a door's sign stays.)
      clearTimeout(told);
      if (!door && on && !lost) told = window.setTimeout(() => (sign.style.opacity = "0"), 3000);
    }
    // In by a door only when he goes AT it: facing it, a quarter of a second.
    // (On the board it is the thumb that says which way he goes: the board comes round wide, and its nose was seldom square to the door.)
    const at_ = skate?.on && p.much > 0 ? goes(p, me.eye) : me.heading;
    const at = p.much > 0 && !me.wait ? (goesIn(me.x, me.z, at_, true) ? "DRIP SHOP" : roomAt(me.x, me.z, at_, true)) : null;
    me.knock = at ? me.knock + dt : 0;
    if (at && me.knock >= 0.25) enter(at);
  };
  /** The scene that waits behind a door of this street. */
  const behindDoor = (door: string) => tale.scenes.find((s) => (s.room === "AT HOME" ? door === "YOUR PLACE" && itsHour(s.room, s.night) : s.room === door && !PLACES[s.room]));
  const enter = (door: string) => {
    me.knock = 0;
    if (door === "DRIP SHOP") (didToday("tried:drip"), through(true));
    else if (door === "YOUR PLACE") void goHome();
    else visit(door as Room);
  };
  // ── a scene of his career out here (street-tale.ts): near it the sign says so; a tap, or standing still there, begins it. Put off, it asks
  // again once he has been away. ──
  let asked = 0, putOff = "";
  const tells = (dt: number, still: boolean): boolean => {
    if (telling) return false;
    const at = tale.scenes.find((s) => PLACES[s.room] && itsHour(s.room, s.night) && Math.hypot(PLACES[s.room]!.him.x - me.x, PLACES[s.room]!.him.z - me.z) < PLACES[s.room]!.near + (putOff === s.room ? 6 : 0));
    if (!at) return (putOff = ""), (asked = 0), false;
    if (putOff === at.room) return false;
    const begin = () => {
      const place = PLACES[at.room]!;
      asked = 0;
      hand!.release();
      hush();
      ghostOff();
      [sign.style.opacity, me.door, me.speed] = ["0", null, 0];
      const does = doing(at, { name: tale.name, cast: extras[at.room] ?? null, paints: (w, k) => (at.show.id === "nba.chalk.square" ? square : panel)?.show(w, tale.num, k) });
      let done = false;
      dressHim = does.him;
      telling = new StreetTale(place, at.show, {
        over: document.body, me, wide: () => W > Ht,
        // (Whoever walks between the picture and what it shows thins away, or stands beside the camera: ghost.ts.)
        view: (v) => (ghostAt(v.to[0], v.to[1] - 3.2, v.to[2]), now.clear(v.from, v.to), now.view(v.from, v.to, v.deg, 0.5)),
        behind: () => {
          const back = backOf(me.x, me.z, me.yaw, SEAT), c = camOf(me.x, groundY(me.x), me.z, me.yaw, hand!.view(0).pitch, back, SEAT);
          me.back = back;
          if (Ht > W) c.to[1] -= UP_TIP;
          return { from: c.from, to: c.to, deg: W > Ht ? 38 : 66 };
        },
        turn: (yaw) => (hand!.look(yaw), (me.yaw = yaw)),
        says: saysNow, ...does,
      }, (pick) => ((done = true), answered(at, pick)));
      ended = () => {
        does.ends?.();
        dressHim = undefined;
        // (Told: it waits no longer, from this moment, however long the career takes to be read again.)
        if (done) (tale = { ...tale, scenes: tale.scenes.filter((x) => x !== at) }), void tales();
        else putOff = at.room;
      };
    };
    const place = PLACES[at.room]!;
    if (me.way !== at.room) [me.way, sign.textContent, sign.style.pointerEvents, sign.onclick, sign.style.opacity] = [at.room, `${place.sign} · ${at.line}`, "auto", begin, "1"];
    // (Not the moment he stops: half a second, or everybody who only walks by is stopped by it.)
    asked = still ? asked + dt : 0;
    if (asked > 0.6) begin();
    return true;
  };
  let cutsAsked = false;
  let ended = () => {}, dressHim: ((ath: Athlete, dt: number) => void) | undefined;
  /** Up the stairs to his own place: built the first time, then walked in like DRIP SHOP. */
  let home: Home | null = null, homing = false, shopAsked: Stand | null = null;
  /** The room and whoever has come, made behind the street and linked before the door opens; begun as he comes near a door where somebody waits. */
  let readied: Promise<void> | null = null, companyFor = "";
  const ready = (at: ReturnType<typeof behindDoor>): Promise<void> => ((companyFor = at?.show.id ?? ""), (readied = (async () => {
    const built = !home;
    void softFor("home", 0.45);
    home ??= await buildHome(now.night, ROOM_AT);
    softly(home.group);
    if (at) {
      company?.gone();
      company = await comeHome(at, now.night, home.inner, tale.person ?? (() => null)).catch((e: unknown) => (tell(`${at.show.id}: ${String(e)}`), null));
    }
    if (built || at) await now.ahead(home.group);
  })()));
  const goHome = async () => {
    if (homing) return;
    homing = true;
    me.wait = true;
    try {
      const at = behindDoor("YOUR PLACE");
      // (Making it and whoever has come takes a moment the first time: the sign says so.)
      if (at) sign.textContent = "YOUR PLACE · one moment";
      // (Somebody else waits by now, or nobody: made anew.)
      await (readied && companyFor === (at?.show.id ?? "") ? readied : ready(at));
      if (!home) throw new Error("no room");
      home.holds(company?.boxes ?? []);
      r.localClippingEnabled = true;
      through(true, true);
      if (at && company) tellAtHome(at, company);
    } catch (e) {
      (window as { SAY?: (w: string) => void }).SAY?.(`YOUR PLACE did not open: ${e instanceof Error ? e.message : String(e)}`);
    }
    readied = null;
    homing = false;
  };
  /** Who has come to his own place, until he leaves it. */
  let company: Visit | null = null;
  const tellAtHome = (at: (typeof tale.scenes)[number], who: Visit) => {
    const does = doing({ ...at, calls: who.calls }, { name: tale.name, cast: null, paints: () => undefined });
    let done = false;
    hand!.release();
    dressHim = does.him;
    telling = new StreetTale(who.place, at.show, {
      over: document.body, me, wide: () => W > Ht,
      view: ({ from, to, deg }) => {
        // (From outside, by the door, through the wall that is cut away; in the room itself every wall stands.)
        if (from[2] < -0.5) home?.whole();
        else home?.cut(0);
        now.view([ROOM_AT[0] + from[0], ROOM_AT[1] + from[1], ROOM_AT[2] + from[2]], [ROOM_AT[0] + to[0], ROOM_AT[1] + to[1], ROOM_AT[2] + to[2]], deg, 0.5);
      },
      behind: () => { const c = roomCam(Ht > W, me.x, me.z, 0, WIDE); return { from: c.from, to: c.to, deg: c.fov }; },
      turn: (yaw) => (hand!.look(yaw), (me.yaw = yaw)),
      says: saysNow, ...does, does: (d) => (d.line && who.hears(d.line.t), does.does?.(d)),
    }, (pick) => ((done = true), answered(at, pick)));
    ended = () => {
      does.ends?.();
      dressHim = undefined;
      ghostOff();
      home?.cut(0);
      if (done) (tale = { ...tale, scenes: tale.scenes.filter((x) => x !== at) }), void tales();
    };
  };
  /** A tap (no drag) on something in his place says what it is. */
  let downAt: [number, number, number] | null = null;
  cv.addEventListener("pointerdown", (e) => (downAt = [e.clientX, e.clientY, e.timeStamp]));
  cv.addEventListener("pointerup", (e) => {
    const d = downAt;
    downAt = null;
    if (!me.home || !home || !d || e.timeStamp - d[2] > 250 || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 10) return;
    const b = cv.getBoundingClientRect();
    const t = home.tap(now.ray(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2));
    if (!t) return;
    sign.textContent = t.says.join(": ");
    sign.style.opacity = "1";
    clearTimeout(told);
    told = window.setTimeout(() => (sign.style.opacity = "0"), 4000);
  });
  /**
   * Into a room that is a screen of its own, and back out: the picture goes dark, the street stands still behind it, the room opens over
   * it; its Out or Back button shuts it and he stands outside the door, facing the street.
   */
  let away = false;
  // (A scene of his career that waits behind a door of this street: read again each time he comes out.)
  const tales = async () => {
    tale = await taleTown();
    marks.forEach((m) => m.gone());
    marks = tale.scenes.flatMap((s) => (s.room === "FRESH CUTS" ? [new TaleMark(OVER_DOOR)] : s.room === "AT HOME" ? [new TaleMark(OVER_HIS, s.room, s.night)] : PLACES[s.room] ? [new TaleMark(PLACES[s.room]!.mark, s.room, s.night)] : []));
    // (Whoever is there only for that: made once, and there until he leaves the town, so nobody vanishes behind his back.)
    for (const s of tale.scenes) {
      // (Somebody who came for another scene at this place makes room; whoever is always there stays.)
      const was = extras[s.room], own = GUESTS[s.show.id] ? s.show.id : undefined;
      if (was && was.scene !== own) (was.gone(), was.instead && now.hide(was.instead, false), delete extras[s.room]);
      if (!extras[s.room]) await cast(s, now.night, now.scene, now.home(), tale.guest?.(s.show.id) ?? null).then((c) => c && (extras[s.room] = c), (e: unknown) => tell(`${s.room}: ${String(e)}`));
    }
    if (tale.wall) (panel ??= wallPanel()).show(tale.wall as Shown, tale.num);
    if (tale.square) (square ??= wallPanel(SQUARE)).show(tale.square as Shown, tale.num);
    if (tale.board) setLou(tale.board.words, tale.board);
    // (He may stand at that door: its sign is written anew.)
    me.door = null;
  };
  void tales();
  const visit = (room: Room) => {
    if (away) return;
    away = true;
    tellWithin(true);
    sound.life("door", 0, 0.1);
    sound.room(room);
    [me.wait, me.door, sign.style.opacity] = [true, null, "0"];
    hand!.release();
    hush();
    dim.style.transition = "none";
    dim.style.opacity = "1";
    town.aside?.();
    let shut: (() => void) | null = null;
    // (Everything of a room hangs in here and goes with it: one that broke off while it opened left its empty wall standing, and nobody got out.)
    const host = document.body.appendChild(document.createElement("div"));
    /** (What he changed in there is on him when the street is seen again.) */
    const back = async (got?: { hair: string; beard: string } | Outfit) => {
      if (!away || !shut) return;
      // ("Keep it": it goes into his save, so Park and career have it too. Nothing waits for that.)
      if (got && !("top" in got)) (didToday("tried:cut-kept"), void keepCut(got));
      didToday(room === "THE SHOE WALL" ? "tried:shoes" : room === "FRESH CUTS" ? "tried:cuts" : room === "PACK DAY" ? "tried:packs" : "");
      shut();
      shut = null;
      host.remove();
      // (Dressed anew only if something changed: it holds the game for over a second.)
      const had = got && ("top" in got ? wear : barber) as unknown as Record<string, unknown> | null | undefined;
      if (got && !(had && Object.entries(got).every(([k, v]) => had[k] === v))) {
        if ("top" in got) wear = got;
        else barber = got;
        await now.you?.dress();
      }
      // (The room's own graphics go a moment after it is shut. The other street comes back up only then: otherwise both stand at once, the
      // highest the memory ever is. The picture is still dark.)
      await new Promise((ok) => setTimeout(ok, 120));
      town.back?.();
      if (room === "FRESH CUTS") void tales();
      sound.room(null);
      const [ax, az, heading] = ROOMS[room], [x, z] = putAt(ax, az, now.others), yaw = outView(room);
      Object.assign(me, { x, z, heading, yaw, back: CAM.back, door: null, wait: true });
      hand!.look(yaw);
      away = false;
      tellWithin(false);
      stride(0, hour());
      requestAnimationFrame(() => requestAnimationFrame(() => ((dim.style.transition = "opacity .35s"), (dim.style.opacity = "0"))));
    };
    const failed = (e: unknown) => {
      (window as { SAY?: (w: string) => void }).SAY?.(`${room} did not open: ${e instanceof Error ? e.message : String(e)}`);
      shut ??= () => undefined;
      void back();
    };
    try {
      const opened = (s: () => void) => (away ? (shut = s) : s());
      if (room === "PACK DAY") shut = packDay(host, () => void back());
      else if (room === "THE SHOE WALL") void shoeWallRoom(host, (w) => void back(w), { night: now.night, own: wear }).then(opened, failed);
      else {
        const waits = tale.scenes.find((s) => s.room === room) ?? null;
        void freshCuts(host, (c) => void back(c), barber ?? {}, { tale: waits && { show: waits.show, said: (pick) => answered(waits, pick) }, soap: tale.soap, own: { look: own?.look, wear } }).then(opened, failed);
      }
    } catch (e) {
      failed(e);
    }
  };
  (window as unknown as { AWAY: unknown }).AWAY = () => away;
  // ── what people say as he walks by (src/lib/city/says.ts): a bubble by them, a tap on it for more ──
  const heard: Record<string, Heard> = {};
  // (Which lines: talk.ts. What was said this visit, what was ever said on this phone, and an answer somebody owes.)
  let kept = recall();
  const thisVisit = new Set<string>();
  const answers: Record<string, string> = {};
  const bubbles: Record<string, Speech> = {};
  const shown: Record<string, string> = {};
  const next: Record<string, { line: string; at: number }> = {};
  const nameOf = Object.fromEntries(STREET_VOICES.map((v) => [v.id, v.name]));
  const talk = (t: number) => {
    const at = me.home ? [] : me.shop ? Object.entries(SAY_IN_SHOP).map(([id, [x, y, z]]) => ({ id, x: ROOM_AT[0] + x, y, z: ROOM_AT[2] + z })) : now.voices();
    const [mx, mz] = me.shop ? [ROOM_AT[0] + me.x, ROOM_AT[2] + me.z] : [me.x, me.z];
    const seenNow = new Set<string>();
    /** Where nothing more may go: him, then each bubble as it is put. */
    const taken: Box[] = [[0, 0, 0, 0], [0, 0, 0, 0]];
    let busy = talking(Object.values(heard), t);
    for (const v of at) {
      if (!nameOf[v.id] || Object.values(extras).some((c) => c.instead === v.id && c.ath.root.visible)) continue;
      seenNow.add(v.id);
      const was = heard[v.id] ?? fresh();
      // (Nobody calls out where it cannot be seen: it waits until they are on the screen.)
      const spot = !me.shop && !me.home && wholeAt(v.x, v.z) < 0.5 ? null : now.screen(v.x, v.y - 1.9, v.z), unseen = !spot || !inView(spot, window.innerWidth, window.innerHeight);
      const h = (heard[v.id] = hear(was, Math.hypot(v.x - mx, v.z - mz), t, busy || unseen));
      busy ||= h.show === "pass";
      saysNow(v.id, h.show === "pass" || h.show === "tap");
      const b = (bubbles[v.id] ??= new Speech(() => {
        heard[v.id] = tapped(heard[v.id] ?? fresh(), hour());
        shown[v.id] = "";
      }));
      // (Whoever has gone from before the lens takes the bubble with him.)
      const p = h.show === "none" ? null : spot;
      if (!p || !inView(p, window.innerWidth, window.innerHeight)) {
        // (Called out behind the camera: nobody saw it, and nobody else waits for it.)
        if (h.show === "pass") heard[v.id] = { ...h, show: "chip", owes: true };
        b.hide();
        continue;
      }
      const key = h.show + h.turn + (answers[v.id] ? "a" : "");
      const who = v.id === "city-dad" && now.home()?.name === "Mom" ? "mom" : v.id;
      const name = ((v.id === "city-dad" && now.home()?.name) || nameOf[v.id]!).toUpperCase();
      if (shown[v.id] !== key) {
        shown[v.id] = key;
        delete next[v.id];
        const how = h.show === "tap" ? "tap" : "pass", turn = Math.max(0, h.turn);
        const home = now.home();
        let line = "";
        if (h.show === "chip") line = "";
        else if (answers[v.id]) {
          line = answers[v.id]!;
          delete answers[v.id];
        } else if ((line = aboutHisGame(v.id, how))) {
          // (His career's last game, once: city-career.ts.)
        } else if (!TALK[who]) line = saysNext(v.id, { night: now.night }, how, turn);
        else {
          const near = how === "pass" ? at.filter((o) => o.id !== v.id && Math.hypot(o.x - v.x, o.z - v.z) < 14).map((o) => o.id) : [];
          // (Their first call of a visit is their own; after that, a word to whoever stands by.)
          const to = turn > 0 ? exchange(who, near, kept, thisVisit) : null;
          const got = to ?? talkPick(who, { hour: hourOf(new Date().getHours(), now.night), told: home?.told ?? null }, kept, thisVisit, how === "pass", turn, v.id === "city-dad" ? home?.[how] : undefined);
          if (got) {
            kept = noted(kept, thisVisit, got.id);
            keep(kept);
            line = got.t;
          } else line = "…";
          if (to) {
            answers[to.to] = to.reply;
            heard[to.to] = { near: true, turn: heard[to.to]?.turn ?? 0, show: "pass", until: t + HEAR.pass + 1.5 };
          }
        }
        if (h.show === "chip") b.say(v.id, name, null);
        else {
          // (Long: two bubbles one after the other; and it stays as long as reading takes.)
          const [first, then] = split(line) as [string, string?];
          heardToday(v.id);
          b.say(v.id, name, first);
          if (then) next[v.id] = { line: then, at: t + readTime(first) };
          heard[v.id] = { ...heard[v.id]!, until: Math.max(heard[v.id]!.until, t + readTime(first) + (then ? readTime(then) : 0)) };
        }
      }
      const more = next[v.id];
      if (more && t >= more.at) {
        delete next[v.id];
        b.say(v.id, name, more.line);
      }
      const top = now.screen(v.x, v.y - 0.7, v.z), signs = now.screen(v.x, v.y + 2.6, v.z);
      // (Never over him: all of him on the screen, and a little beside.)
      const crown = now.screen(me.x, groundY(me.x) + 6.9, me.z), feet = now.screen(me.x, groundY(me.x), me.z);
      // (All of him: it may lie on none of it.)
      if (crown && feet) [taken[0], taken[1]] = around(crown, feet) as [Box, Box];
      // (Nor on the arch that names the streets: name-signs.ts.)
      const boards = signBoxes("coral", (x, y, z) => now.screen(x, y, z));
      // (Nor on the word at the top that says where the games are.)
      if (lost) {
        const r = sign.getBoundingClientRect();
        boards.push([r.left, r.top, r.right, r.bottom]);
      }
      const head = top?.[1] ?? p[1] - 30;
      taken.push(b.at(p, head, signs?.[1] ?? 0, [...taken, faceBox(p, head)], boards));
    }
    for (const [id, b] of Object.entries(bubbles)) if (!seenNow.has(id)) b.hide(), (heard[id] = fresh());
  };
  const hush = () => {
    for (const [id, b] of Object.entries(bubbles)) b.hide(), (heard[id] = fresh()), (shown[id] = "");
  };
  /** Through DRIP SHOP's door, in or out: the picture goes dark for a moment, and he stands on the other side. */
  const dim = document.createElement("div");
  const through = (inn: boolean, his = false) => {
    ghostOff();
    const leaving = me.home && !inn;
    const [ax, az, heading] = inn ? (his ? HOME_IN : IN_AT) : leaving ? ROOMS["YOUR PLACE"] : OUT_AT;
    const [x, z] = inn ? [ax, az] : putAt(ax, az, now.others), yaw = inn ? heading : outView(leaving ? "YOUR PLACE" : "DRIP SHOP");
    sound.life("door", 0, 0.1);
    sound.room(inn ? (his ? "YOUR PLACE" : "DRIP SHOP") : null);
    tellWithin(inn);
    way.style.display = inn ? "block" : "none";
    Object.assign(me, { shop: inn, home: inn && his, x, z, heading, knock: 0, yaw, back: CAM.back, door: null, rack: "", wait: true });
    hand!.look(yaw);
    if (leaving) (company?.gone(), (company = null), (companyFor = ""), home?.holds([]));
    now.inside(inn, his || leaving ? home?.group : undefined);
      (inn ? town.aside : town.back)?.();
    hush();
    sign.style.opacity = "0";
    shelf.style.display = "none", document.body.classList.remove("bb-shopping");
    dim.style.transition = "none";
    dim.style.opacity = "1";
    requestAnimationFrame(() => requestAnimationFrame(() => ((dim.style.transition = "opacity .35s"), (dim.style.opacity = "0"))));
    if (!inn) stride(0, hour());
  };
  /** The way out of a room walked in (walking back through the door does the same). */
  const way = document.createElement("button");
  way.textContent = OUT;
  way.style.cssText = OUT_CSS + ";display:none";
  way.onclick = () => through(false);
  /** The three pieces of the rack he stands at: name, price, a tap puts it on. */
  const shelf = document.createElement("div");
  let dressing = false;
  const cards = (rack: Rack | null) => {
    shelf.replaceChildren();
    shelf.style.display = rack ? "flex" : "none";
    // (Sideways he stands in the middle: the cards keep to the left of him.)
    const wide = innerWidth > innerHeight;
    Object.assign(shelf.style, wide ? { left: "12px", transform: "none", width: "min(36vw,330px)", top: "calc(max(8px,env(safe-area-inset-top)) + 56px)" } : { left: "50%", transform: "translateX(-50%)", width: "min(92vw,400px)", top: "calc(max(8px,env(safe-area-inset-top)) + 46px)" });
    // (A short upright screen: the buy button and the coins line stand at the bottom, under his feet, or they lie across his face.)
    const low = !wide && innerHeight < 700, down = (e: HTMLElement, up: number) => void (low && Object.assign(e.style, { position: "absolute", left: "0", right: "0", bottom: `${up}px` }));
    Object.assign(shelf.style, { bottom: low ? "max(8px,env(safe-area-inset-bottom))" : "auto", alignContent: low ? "flex-start" : "", pointerEvents: low ? "none" : "" });
    // (Today's chip would lie over the cards: put away while they show, and the line under them says the coins.)
    document.body.classList.toggle("bb-shopping", !!rack);
    if (!rack) return;
    for (const piece of rack.pieces) {
      const b = document.createElement("button");
      const on = wears(wear, piece);
      const id = piece.drip?.id ?? `shoe:${piece.name}`, mine = isOwned(id);
      b.style.cssText = `flex:1 1 30%;min-width:0;padding:${innerWidth < 360 ? "3px 4px" : "7px 6px"};border:2px solid ${on ? "#f0b84a" : "transparent"};border-radius:10px;background:rgba(14,34,54,.86);color:#fff;font:700 ${innerWidth < 360 ? 11 : 13}px system-ui,sans-serif;line-height:1.25;-webkit-tap-highlight-color:transparent`;
      b.innerHTML = `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${piece.shown};margin-right:5px"></span>${piece.name}<br><span style="font-weight:600;font-size:11px;color:#f0b84a">${mine ? "Yours" : `${piece.coins} coins`}</span>${on || innerWidth >= 360 ? `<br><span style="font-weight:600;font-size:10px;opacity:.75">${on ? (mine ? "Wearing it" : "Trying on") : mine ? "Tap to wear" : "Tap to try on"}</span>` : ""}`;
      b.onclick = async () => {
        if (dressing || !now.you) return;
        dressing = true;
        const was = wear;
        wear = puton(wear, piece);
        try {
          await now.you.dress();
          // (He turns round to be looked at.)
          me.heading = 0;
          sound.life("cloth", 0, 0.05);
          didToday("tried:drip-on");
          if (mine) await wearKept((o) => puton(o, piece));
        } catch (e) {
          wear = was;
          tell("trying on: " + String((e as Error)?.stack ?? e).slice(0, 300));
        }
        dressing = false;
        cards(rack);
      };
      shelf.append(b);
    }
    // (His own jersey hangs with the tops once he is drafted: his, no coins.)
    if (jersey && rack === RACKS[0]) {
      const j = jersey;
      const on = Object.entries(j.set).every(([k, v]) => (wear as unknown as Record<string, unknown>)[k] === v);
      const b = document.createElement("button");
      b.style.cssText = `flex-basis:100%;padding:8px;border:2px solid ${on ? "#f0b84a" : "transparent"};border-radius:10px;background:rgba(14,34,54,.86);color:#fff;font:700 13px system-ui,sans-serif`;
      b.textContent = `Your ${j.name} · ${on ? "wearing it" : "yours, tap to wear"}`;
      b.onclick = async () => {
        if (dressing || !now.you) return;
        dressing = true;
        const was = wear;
        wear = { ...wear, ...j.set };
        try {
          await now.you.dress();
          me.heading = 0;
          give({ id: JERSEY_ID, name: j.name, set: j.set });
          await wearKept((o) => ({ ...o, ...j.set }));
        } catch (e) {
          wear = was;
          tell("trying on: " + String((e as Error)?.stack ?? e).slice(0, 300));
        }
        dressing = false;
        cards(rack);
      };
      shelf.append(b);
    }
    // (What he has on from this rack and hasn't bought: one button for it.)
    for (const piece of rack.pieces) {
      const id = piece.drip?.id ?? `shoe:${piece.name}`;
      if (isOwned(id) || !wears(wear, piece)) continue;
      const b = document.createElement("button");
      const { say, can } = buyLabel(piece.coins, purse().coins);
      b.style.cssText = `flex-basis:100%;padding:${innerWidth < 360 ? 7 : 9}px;border:0;border-radius:10px;${buyLook(can)};font:800 14px system-ui,sans-serif`;
      b.textContent = say;
      b.disabled = !can;
      down(b, 18);
      b.onclick = async () => {
        const got = await buyAndWear({ id, name: piece.name, set: piece.set }, piece.coins, (o) => puton(o, piece));
        if (got === "short") cards(rack);
        else if (got === "not kept") b.textContent = "This phone isn't keeping anything just now.";
        else cards(rack);
      };
      shelf.append(b);
    }
    const note = document.createElement("div");
    note.textContent = `You have ${purse().coins} coins, kept on this phone. Trying on is free.`;
    note.style.cssText = "flex-basis:100%;text-align:center;font:600 10px system-ui,sans-serif;color:#fff;opacity:.8;text-shadow:0 1px 2px #000";
    down(note, 0);
    shelf.append(note);
    // (The empty middle lets a finger through to the room.)
    for (const e of shelf.children) (e as HTMLElement).style.pointerEvents = "auto";
  };
  /** A step inside the room: its own walls, its own camera (fixed, from the door's side), the racks, and the way out. */
  const within = (u: NonNullable<Stand["you"]>, p: { x: number; y: number; much: number }, want: number, dt: number) => {
    let went = 0;
    // (The right thumb turns this camera too, a third of a turn: further and it would look through the walls.)
    const round_ = Math.atan2(Math.sin(me.yaw - Math.PI), Math.cos(me.yaw - Math.PI));
    const swing = Math.max(-0.6, Math.min(0.6, round_));
    if (swing !== round_) hand!.look(Math.PI + swing);
    const way = p.much > 0 ? goes(p, Math.PI + swing) : me.heading;
    if (want > 0.05 && dt > 0) {
      me.heading = turned(me.heading, way, want, dt);
    }
    [me.x, me.z, went] = press(round, me.x, me.z, way, Math.min(want, 6.5), dt, (x, z, dx, dz, keep) => walk(x, z, dx, dz, [], keep, me.home && home ? home.ground : SHOP));
    me.speed = went;
    u.put(ROOM_AT[0] + me.x, ROOM_AT[1], ROOM_AT[2] + me.z, me.heading);
    him(ROOM_AT[0] + me.x, ROOM_AT[1], ROOM_AT[2] + me.z);
    u.step(dt, went);
    treads(u, went, dt, true);
    const c = roomCam(Ht > W, me.x, me.z, swing, me.home ? WIDE : SHOP.bounds.x1);
    // (Inside the room every wall stands; only from outside the doorway is that wall cut away.)
    if (me.home) (c.from[2] < -0.9 ? home?.whole() : home?.cut(0));
    now.view([ROOM_AT[0] + c.from[0], c.from[1], ROOM_AT[2] + c.from[2]], [ROOM_AT[0] + c.to[0], c.to[1], ROOM_AT[2] + c.to[2]], c.fov);
    const rack = me.home ? null : rackAt(me.x, me.z);
    if ((rack?.name ?? "") !== me.rack) {
      me.rack = rack?.name ?? "";
      cards(rack);
      if (rack) sound.life("hanger", Math.max(-0.6, Math.min(0.6, rack.x / 12)), 0.15);
    }
    // (Out as in: walking AT the door a quarter second.)
    me.knock = p.much > 0 && !me.wait && goesOut(me.x, me.z, way, true) ? me.knock + dt : 0;
    if (me.knock >= 0.25) through(false);
  };
  if (walking || PAGE) {
    sign.style.cssText = `position:fixed;z-index:8;left:50%;top:${SIGN_TOP};transform:translateX(-50%);padding:7px 14px;border-radius:10px;background:rgba(14,34,54,.82);color:#fff;font:700 14px 'City Sign',Arial,sans-serif;letter-spacing:.04em;opacity:0;transition:opacity .2s;pointer-events:none;width:max-content;max-width:calc(100vw - 132px);text-align:center`;
    dim.style.cssText = "position:fixed;inset:0;z-index:7;background:#0d1320;opacity:0;pointer-events:none";
    shelf.style.cssText = "position:fixed;z-index:8;left:50%;transform:translateX(-50%);top:calc(max(8px,env(safe-area-inset-top)) + 46px);width:min(92vw,400px);display:none;flex-wrap:wrap;gap:6px";
    // (A door's sign says where he is; the button says what to do, in the same place as on the other streets.)
    const goIn = document.createElement("button");
    goIn.textContent = "Go in";
    goIn.style.cssText = "position:fixed;z-index:8;right:max(18px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));min-width:132px;height:64px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 20px system-ui,sans-serif;display:none;box-shadow:0 4px 18px rgba(0,0,0,.4)";
    goIn.onclick = (e) => void sign.onclick?.(e);
    new MutationObserver(() => (goIn.style.display = sign.style.pointerEvents === "auto" && sign.style.opacity === "1" ? "block" : "none")).observe(sign, { attributeFilter: ["style"] });
    document.body.append(sign, dim, shelf, way, goIn);
    hand = youWalk(cv);
    skate = skateboard(hand);
    hand.look(me.yaw);
    Object.assign(town, {
      // (One picture drawn between two of them, whatever the thumb does.)
      // (DRIP SHOP's shaders too, asked for and not waited for.)
      later: () => now.later(() => new Promise<void>((ok) => void (town.mark("a piece"), requestAnimationFrame(() => ok())))).then(() => void now.ahead()),
    });
    Object.assign(town, { you: () => now.you, draw: () => now.draw(), size: (w: number, h: number) => {
      // (The page says the size once more when the street is in: the same size would throw the canvas and the picture's buffers away for nothing.)
      if (w === W && h === Ht) return;
      [W, Ht] = [w, h];
      now.frame();
    } });
    town.shoes = async (change) => ((wear = change(wear)), await now.you?.dress());
    town.coral = {
      async build(rest) {
        const next = await stand(now.night, rest);
        await next.ready();
        [now, unmade] = [next, false];
      },
      gone: () => (hush(), now.gone()),
    };
    town.come.coral = (x, pushed) => {
      skate?.over();
      now.you?.into(now.scene);
      const [ax, az] = putAt(across(x), MEET.coral.into, now.others);
      Object.assign(me, { x: ax, z: az, heading: Math.PI, yaw: Math.PI, bend: pushed === null ? 0 : turnTo(pushed, Math.PI / 2), by: pushed ?? 0, back: CAM.back, way: "" });
      (window as unknown as { WALK: unknown }).WALK = me;
      hand!.look(Math.PI);
      was = hour();
    };
    (window as unknown as { WALK: unknown }).WALK = me;
    // (How many draws the last picture took: asked for by the looks without a window.)
    (window as unknown as { DRAWS: unknown }).DRAWS = () => [r.info.render.calls, r.info.render.triangles];
  }
  let [rained, rainNext] = [0, 0];
  // (Battery: five seconds after the last touch, with him standing, the street is drawn 30 times a second. restful.ts)
  const restful = new Restful(5000);
  const step = (at: number) => {
    sound.at(town.on ? town.at : "coral");
    if (weather.fall.value !== rained || (rained > 0 && at > rainNext)) (rainNext = at + 500), sound.rain((rained = weather.fall.value));
    if (town.on && town.at !== "coral") {
      // (He is in the other part of town: this one stands still, and its small stories don't catch up.)
      if (last) hush();
      // (And nothing of this street's stays written over the other one.)
      [sign.style.opacity, me.way, me.door] = ["0", "", null];
      [last, was] = [0, hour()];
      return void requestAnimationFrame(step);
    }
    if (restful.skip(at, !me.speed && !telling && !away && !skate?.on)) return void requestAnimationFrame(step);
    const a = performance.now();
    // (In a room that is a screen of its own the street stands still and is not drawn.)
    if (!away) {
      move(hour());
      if (!town.covered) now.draw();
    }
    if (on) {
      const w = performance.now() - a;
      if (last) gaps.push(at - last);
      work.push(w);
      if (last && at - last > 25 && late.length < 40) late.push([+hour().toFixed(2), +(at - last).toFixed(1), +w.toFixed(1)]);
    }
    last = at;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  if (town.on && walking) {
    // For somebody who opens this for the first time: where the thumb goes, until he has walked a few steps.
    const how = document.createElement("div"), start = [NaN, NaN];
    how.innerHTML = '<span style="display:block;width:96px;height:96px;margin:0 auto 8px;border-radius:50%;border:3px solid rgba(255,255,255,.8);background:radial-gradient(circle,rgba(255,255,255,.85) 0 22px,rgba(0,0,0,.25) 23px)"></span>Drag here to walk';
    how.style.cssText = "position:fixed;z-index:8;left:max(26px,env(safe-area-inset-left));bottom:max(64px,calc(env(safe-area-inset-bottom) + 50px));font:700 16px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 5px #000;pointer-events:none;transition:opacity .4s";
    document.body.append(how);
    const seen = setInterval(() => {
      if (!me.set) return;
      if (Number.isNaN(start[0])) [start[0], start[1]] = [me.x, me.z];
      how.style.visibility = hand!.push().much > 0 ? "hidden" : "visible";
      if (Math.hypot(me.x - start[0]!, me.z - start[1]!) < 3 && town.at === "coral") return;
      clearInterval(seen);
      how.style.opacity = "0";
      setTimeout(() => how.remove(), 500);
    }, 120);
  }
  if (q.get("meter") === "1") {
    const BOX = "position:fixed;z-index:9;font:600 12px ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.55);border:0;border-radius:8px;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;";
    const badge = document.createElement("div");
    badge.style.cssText = BOX + "left:max(8px,env(safe-area-inset-left));bottom:max(8px,env(safe-area-inset-bottom));font-size:9px;line-height:1.35;padding:4px 7px;white-space:pre;display:none";
    const other = document.createElement("button");
    other.style.cssText = BOX + "right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));padding:8px 14px;min-height:44px;min-width:44px;font-size:14px";
    const label = () => (other.textContent = now.night ? "Day" : "Night");
    label();
    // Day / Night: the other hour is built inside the page behind the last picture, then takes its place. Nothing is loaded again.
    let busy = false;
    other.onclick = async () => {
      if (busy) return;
      busy = true;
      other.textContent = "…";
      await new Promise((ok) => setTimeout(ok, 30));
      try {
        clock.hour = now.night ? 12 : 0;
        setDay(plain(!now.night));
        const next = await stand(!now.night);
        if (me.shop) next.inside(true, me.home ? home?.group : undefined);
        next.move(hour(), 0);
        const old = now;
        now = next;
        old.gone();
        // (He outlives his street: into the new one with him. And the hour is the whole town's.)
        if (town.on) now.you?.into(now.scene), (town.night = now.night), void town.later?.(), void town.turned?.();
        now.draw();
        if (sound.playing) sound.night(now.night);
        count();
      } catch (e) {
        tell("the other hour: " + String((e as Error)?.stack ?? e).slice(0, 400));
      }
      busy = false;
      label();
    };
    document.body.append(badge, other);
    if (town.on) {
      // (The hour is turned from Coral Street only: that is where it reaches every street.)
      setInterval(() => (other.style.display = town.at === "coral" && !me.shop && !away ? "" : "none"), 200);
    }
    // Walk: the same street with the player walking, built behind the last picture like the other hour; the same button brings the picture back.
    // (Not in the town: there is nothing to go back to.)
    if (PAGE && !town.on) {
      const go = document.createElement("button");
      go.style.cssText = BOX + "left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));padding:8px 14px";
      const name = () => (go.textContent = walking ? "Back" : "Walk");
      name();
      go.onclick = async () => {
        if (busy) return;
        busy = true;
        go.textContent = "…";
        await new Promise((ok) => setTimeout(ok, 30));
        walking = !walking;
        try {
          const next = await stand(now.night);
          Object.assign(me, { set: false, heading: Math.PI, yaw: Math.PI, back: CAM.back, door: null, shop: false, home: false, rack: "" });
          hand!.look(Math.PI);
          shelf.style.display = "none", document.body.classList.remove("bb-shopping");
          hush();
          sign.style.opacity = "0";
          hand!.release();
          next.move(hour(), 0);
          const old = now;
          now = next;
          old.gone();
          if (walking) stride(0, hour());
          now.draw();
        } catch (e) {
          walking = !walking;
          tell("walking: " + String((e as Error)?.stack ?? e).slice(0, 400));
        }
        busy = false;
        name();
      };
      document.body.append(go);
    }
    // The corner's sound (Game sounds: made in the browser, nothing loaded), behind a speaker button, off at first. The button says what a tap does.
    if (PAGE) {
      const speaker = document.createElement("button");
      const show = () => (speaker.textContent = sound.playing ? "Sound off" : "Sound on");
      show();
      // (60 px up: a private page has a comment bubble in that corner.)
      speaker.style.cssText = BOX + "right:max(8px,env(safe-area-inset-right));bottom:calc(max(8px,env(safe-area-inset-bottom)) + 60px);padding:8px 14px;min-height:44px;font-size:14px";
      speaker.onclick = () => {
        if (sound.playing) sound.off();
        else sound.on({ night: now.night });
        show();
        setTimeout(show, 400);
      };
      document.body.append(speaker);
      window.addEventListener("pagehide", () => sound.gone());
    }
    /** The last ten seconds: [when, how long since the picture before]. */
    let recent: [number, number][] = [];
    let [seen, worstEver, before] = [0, 0, 0];
    const tally = (at: number) => {
      // (Not the wait while the other hour is being built: that one is ours, and said beside it.)
      if (before && seen > 30 && !busy) {
        recent.push([at, at - before]);
        worstEver = Math.max(worstEver, at - before);
      }
      before = at;
      seen++;
      requestAnimationFrame(tally);
    };
    requestAnimationFrame(tally);
    let [text, open] = ["", false];
    const write = () => {
      const at = performance.now();
      recent = recent.filter((x) => at - x[0] < 10000);
      if (recent.length < 5) return;
      const gaps2 = recent.map((x) => x[1]).sort((a, b) => a - b);
      const span = (recent[recent.length - 1]![0] - recent[0]![0]) / 1000 || 1;
      const aSecond = `${(recent.length / span).toFixed(0)} a second`;
      text = `${now.night ? "night" : "day"} ${W}x${Ht} x${r.getPixelRatio()}\n${aSecond}\nbetween two: ${gaps2[Math.floor(gaps2.length / 2)]!.toFixed(1)} ms, 95 of 100 under ${gaps2[Math.floor(gaps2.length * 0.95)]!.toFixed(1)}\nlongest, 10 s: ${gaps2[gaps2.length - 1]!.toFixed(0)} ms, ever: ${worstEver.toFixed(0)} ms\n${r.info.render.calls} draws, ${Math.round(r.info.render.triangles / 1000)}k triangles, ${stats["MB"]} MB\nready after ${(start / 1000).toFixed(1)} s`;
      badge.textContent = open ? text : aSecond;
    };
    setInterval(write, 500);
    // (One line until tapped; a tap opens it and copies the numbers, the next closes it.)
    badge.onclick = () => {
      open = !open;
      write();
      if (open) void navigator.clipboard?.writeText(text).then(() => undefined, () => undefined);
    };
    // Turned, or given its real size late (a frame that grows after the page started): the new size and the other framing, everything else goes on.
    if (FIT) {
      const fit = () => {
        const [w, h] = [window.innerWidth, window.innerHeight];
        if (w < 50 || h < 50 || (w === W && h === Ht)) return;
        [W, Ht] = [w, h];
        now.frame();
        Object.assign(stats, { w: W, h: Ht });
      };
      window.addEventListener("resize", fit);
      window.addEventListener("orientationchange", () => setTimeout(fit, 300));
      setInterval(fit, 1000);
    }
  }
  const geometry = () => {
    const done = new Set<string>();
    let bytes = 0;
    now.scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g || done.has(g.uuid)) return;
      done.add(g.uuid);
      for (const a of Object.values(g.attributes)) bytes += (a as THREE.BufferAttribute).array.byteLength;
      if (g.index) bytes += g.index.array.byteLength;
    });
    return +(bytes / 1048576).toFixed(1);
  };
  (window as unknown as { live: unknown }).live = {
    /** Lets it run for so many seconds as the screen asks for pictures: how far apart they came, and the page's own share of each. */
    async hold(seconds = 60) {
      const before = heap();
      [gaps, work, last, on] = [[], [], 0, true];
      late = [];
      await new Promise((ok) => setTimeout(ok, seconds * 1000));
      on = false;
      const total = gaps.reduce((a, b) => a + b, 0);
      return { hour: stats["hour"], size: `${W}x${Ht} x${r.getPixelRatio()}`, seconds, pictures: gaps.length, aSecond: +((gaps.length / total) * 1000).toFixed(1), apart: cut(gaps), pageWork: cut(work), draws: r.info.render.calls, triangles: r.info.render.triangles, picturesMB: stats["MB"], shapesMB: geometry(), pageMB: [before, heap()], builtMs: stats["builtMs"], late };
    },
    /**
     * What a picture costs the page itself, part by part (ms): each part so many times in turns with the others, and of those the undisturbed ones (the tenth and the
     * quarter from below), so that whatever else the machine does meanwhile hardly counts.
     */
    parts(times = 150) {
      const list: [string, (t: number, dt: number) => void][] = [["the street", (t) => now.street(t)], ...now.people.map((m, i): [string, (t: number, dt: number) => void] => [`somebody ${i}`, m]), ["walking", (t, dt) => walking && (stride(dt, t), talk(t))], ["where everything is", () => now.scene.updateMatrixWorld()], ["drawing", () => now.draw()]];
      const got = list.map(() => [] as number[]), t0 = hour();
      for (let i = 0; i < times; i++) list.forEach(([, f], k) => { const a = performance.now(); f(t0 + i / 60, 1 / 60); got[k]!.push(performance.now() - a); });
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
      let things = 0, bones = 0;
      now.scene.traverse((o) => (things++, (o as THREE.Bone).isBone && bones++));
      const drawn: Record<string, number> = {};
      now.scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.geometry && m.layers.mask) { let q: THREE.Object3D = o; while (q.parent && q.parent !== now.scene && q.parent.parent !== now.scene) q = q.parent; const k = `${q.id}: ${o.type} ${(Array.isArray(m.material) ? m.material[0]! : m.material).type} ${m.geometry.index ? m.geometry.index.count / 3 : (m.geometry.getAttribute("position")?.count ?? 0) / 3 | 0}`; drawn[k] = (drawn[k] ?? 0) + 1; } });
      return { things, bones, drawn, ...Object.fromEntries(got.map((g, k) => { const s = g.sort((a, b) => a - b); return [list[k]![0], [+s[Math.floor(times * 0.1)]!.toFixed(3), +s[Math.floor(times * 0.25)]!.toFixed(3)]]; })) };
    },
    /** One picture with the chip's share in it: drawn, then waited for (one dot is read back), so many times in a row. */
    one(pictures = 200) {
      const each: number[] = [];
      for (let i = 0; i < pictures; i++) {
        const a = performance.now();
        move(hour() + i / 60);
        now.draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        each.push(performance.now() - a);
      }
      return { hour: stats["hour"], size: `${W}x${Ht} x${r.getPixelRatio()}`, onePicture: cut(each.slice(5)) };
    },
  };
}
