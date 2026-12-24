// Runs the real pack and box openings with made-up cards. ?kind=pack|box &set=0..5 &best=gold &manual=1 (step by hand from window.B)
import "@/styles.css";
import type { CardSetInfo } from "@/lib/packs";
import { LAB_SETS } from "@/components/cards/look-extras";
import { testPack, type Best } from "@/components/cards/opening-lab";
import { packSpec } from "@/components/cards/set-card-art";
import { RoomBox } from "@/components/cards/room/room-box";
import { holdFor, RoomOpening } from "@/components/cards/room/room-opening";
import { OpeningStage } from "@/components/cards/stage/opening-stage";

const q = new URLSearchParams(location.search);
const root = document.getElementById("root")!;
const s = LAB_SETS[Number(q.get("set") ?? 0)]!;
const set = { ...s, id: "x", startsOn: "2026-12-01", endsOn: "2026-12-31" } as unknown as CardSetInfo;
await document.fonts.ready;
const stage = new OpeningStage(root, { setColor: s.color });
const host = stage.openingHost();
const w = window as unknown as Record<string, unknown>;
const B: Record<string, unknown> = { stage };
if (q.get("kind") === "box") {
  B["box"] = new RoomBox(host, { spec: { ...packSpec(set, "nfl_off"), size: 10 }, count: 10, unsealed: false });
} else {
  B["pack"] = new RoomOpening(host, { pack: packSpec(set, "nfl_off"), cards: testPack(set, (q.get("best") ?? "gold") as Best), setColor: s.color, holdDist: holdFor(innerWidth / innerHeight) });
}
w["B"] = B;
