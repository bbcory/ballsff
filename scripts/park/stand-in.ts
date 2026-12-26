// Test pages only: stands where the arena's set does (court3d.ts asks for "./arcade-scene"), and hands over a Park
// place when the page's address names one (?place=cage), the arena itself when it doesn't. vite.park.config.ts sends
// court3d.ts here; nothing shipped does.
const q = new URLSearchParams(location.search);
const place = q.get("place");
const park = place ? await import("@/components/park/courts/park-scene") : null;
const real = place ? null : await import("@/components/rebuild/nba/gameday/arcade-scene");
if (park) {
  park.choose(place as never, q.get("lite") === "1");
  await park.ready();
}
export const ready = park ? park.ready : real!.ready;
export const ArcadeSet = park ? park.ParkSet : real!.ArcadeSet;
export const TallCamera = (park ?? real)!.TallCamera;
export const TILT = (park ?? real)!.TILT;
export const ARCADE_FINISH = park ? park.ARCADE_FINISH : real!.ARCADE_FINISH;
