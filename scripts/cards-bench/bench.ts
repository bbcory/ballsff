// Runs the real pack and box openings with made-up cards. ?kind=pack|box &set=0..5 &best=gold &manual=1 (step by hand from window.B)
import "@/styles.css";
import { setCards4Admin } from "@/lib/cards4";
import type { CardSetInfo } from "@/lib/packs";
import { LAB_SETS } from "@/components/cards/look-extras";
import { testPack, type Best } from "@/components/cards/opening-lab";
import { packSpec } from "@/components/cards/set-card-art";
import { RoomBox } from "@/components/cards/room/room-box";
import { holdFor, RoomOpening } from "@/components/cards/room/room-opening";
import { saveArt, saveRip, saveSheet } from "./capture";
import { saveLayers } from "./layers";
import { loadOpeningArt } from "@/components/cards/stage/opening-art";
import { OpeningStage } from "@/components/cards/stage/opening-stage";

const q = new URLSearchParams(location.search);
if (q.get("dpr")) Object.defineProperty(window, "devicePixelRatio", { value: Number(q.get("dpr")) });
const root = document.getElementById("root")!;
const s = LAB_SETS[Number(q.get("set") ?? 0)]!;
const set = { ...s, id: "x", startsOn: "2026-12-01", endsOn: "2026-12-31" } as unknown as CardSetInfo;
// the card faces are painted once, so their fonts have to be in before the stage is built
setCards4Admin(!new URLSearchParams(location.search).has("member"));
await Promise.all(["400 40px 'Bebas Neue'", "400 40px Bangers", "600 40px 'Barlow Condensed'", "700 40px 'Barlow Condensed'", "500 40px 'JetBrains Mono'", "600 40px 'JetBrains Mono'", "400 40px Barlow", "700 40px Barlow"].map((f) => document.fonts.load(f)));
const art = q.get("look") === "old" ? null : await loadOpeningArt();
const stage = new OpeningStage(root, { setColor: s.color, art });
const host = stage.openingHost();
const w = window as unknown as Record<string, unknown>;
const B: Record<string, unknown> = { stage };
if (q.get("kind") === "box") {
  B["box"] = new RoomBox(host, { spec: { ...packSpec(set, "nfl_off"), size: 10 }, count: 10, unsealed: false });
} else {
  B["pack"] = new RoomOpening(host, { pack: packSpec(set, "nfl_off"), cards: testPack(set, (q.get("best") ?? "gold") as Best), setColor: s.color, holdDist: holdFor(innerWidth / innerHeight) });
}
B["saveArt"] = saveArt;
B["saveLayers"] = saveLayers;
B["saveSheet"] = (name: string) => saveSheet(name, stage, B as Parameters<typeof saveSheet>[2]);
B["saveRip"] = (name: string) => saveRip(name, stage, B["pack"] as Parameters<typeof saveRip>[2]);
w["B"] = B;
