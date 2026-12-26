// Where a defender's hand is at the contact in every move of nfl-defend and nfl-two, played as the game plays them, hips where they are drawn (the game's height comes on
// top): bun scripts/athlete/football/defend-at.ts writes src/components/rebuild/gameday/defend-at.ts. After new ones.
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
const ROOT = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const store = new Map<string, string>();
Object.assign(globalThis, {
  window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } },
  fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${String(u).split("?")[0]}`)),
});
const { Athlete, Drive, lengthOf, loadAthletes } = await import("../../../src/components/rebuild/athlete/athlete");
const { want } = await import("../../../src/components/rebuild/athlete/packs");
const { padBuild } = await import("../../../src/components/rebuild/gameday/body3d");
const { CONTACT } = await import("../../../src/components/rebuild/gameday/two-up");
const pack = (await import("../../../src/components/rebuild/athlete/packs/nfl-defend")).default, two = (await import("../../../src/components/rebuild/athlete/packs/nfl-two")).default;
await loadAthletes("nfl");
await Promise.all([want("nfl-defend"), want("nfl-two")]);
const BOTH = new Set(["dfWall", "dfPick", "twOver", "twBack"]), H = 6.5, dt = 1 / 60;
const at = (id: string) => {
  const build = padBuild(0.35), ath = new Athlete(H, build, null, false), drive = new Drive();
  ath.pad(build);
  drive.look = 0;
  for (let f = 0; f <= 40 + CONTACT * 2; f++) {
    if (f === 40) ath.play(id as never, lengthOf(id as never, false), { hold: true, in: 0.05 });
    ath.root.updateMatrixWorld(true);
    ath.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, arcade: "light" });
    ath.turning = !!ath.playing;
    ath.finish(drive, dt, f === 0);
    ath.quick = 24;
    ath.steady(dt, 17, [f < 2, f < 2]);
  }
  ath.root.updateMatrixWorld(true);
  const [r, l, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  ath.palm(1, r, n);
  ath.palm(0, l);
  // (Three's x is his left.)
  const of = (p: THREE.Vector3) => [p.z - ath.root.position.z, ath.root.position.x - p.x, p.y - ath.root.position.y].map((x) => +(x / H).toFixed(2) + 0);
  return { left: of(l), right: of(r), it: of(BOTH.has(id) ? r.clone().add(l).multiplyScalar(0.5) : r) };
};
const ids = [...Object.keys(pack.like), ...Object.keys(two.like)], got = ids.map((id) => at(id));
const rows = ids.map((id, i) => `  ${id}: [${got[i]!.it.join(", ")}],\n`), palms = ids.map((id, i) => `  ${id}: { left: [${got[i]!.left.join(", ")}], right: [${got[i]!.right.join(", ")}], hands: "${BOTH.has(id) ? "both" : "right"}" },\n`);
writeFileSync(
  `${ROOT}src/components/rebuild/gameday/defend-at.ts`,
  `// Written by scripts/athlete/football/defend-at.ts, from the moves as the game plays them.\n/** Where his hand (or the middle of both) is at the contact: ahead of him, to his right and up from his soles, in his heights, before any flip. How high he has jumped is not in it. */\nexport const DEFEND_AT: Readonly<Record<string, readonly [ahead: number, right: number, up: number]>> = {\n${rows.join("")}};\n/** The same for each palm, and which of them is after the ball. (twUnder's and twFront's never get there: that is where it stops.) */\nexport const PALMS_AT: Readonly<Record<string, { left: readonly [number, number, number]; right: readonly [number, number, number]; hands: "both" | "right" }>> = {\n${palms.join("")}};\n`,
);
console.log(rows.join(""));
