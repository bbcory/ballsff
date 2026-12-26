// How long the graphics driver needs to make his paint ready, the first time: park/compile.html?v=uniform|clothes|was (in a new browser each time).
import * as THREE from "three";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { street } from "@/components/rebuild/athlete/arcade";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { BASE } from "./cast";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).ARCADE_STILL = true;
const v = new URLSearchParams(location.search).get("v") ?? "clothes", w = v === "was" ? await Object.values(import.meta.glob("../../../src/components/park/clothes/wear-was.ts"))[0]!() as typeof import("@/components/park/clothes/wear") : await import("@/components/park/clothes/wear");
await Promise.all([loadAthletes("nba"), loadHero(1), w.loadStreet(1, w.piecesOf(BASE))]);
const r = new THREE.WebGLRenderer({ antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 200); r.setSize(300, 300); cam.position.set(0, 4, 12);
const key = new THREE.DirectionalLight(); key.castShadow = true; r.shadowMap.enabled = true; scene.add(new THREE.HemisphereLight(), key);
const ap = appearanceOf({ id: "c", ht: 78, wt: 215 } as never), ath = new Athlete(6.5, ap.build, "arcade", true);
// (v = him: what he wears; game: everybody in a game against the Rattlers; all: the whole closet; none: a uniform with no clothes about.)
const who = v === "all" ? "all" : v === "game" ? Object.values((await import("@/components/park/clothes/mine")).gameOutfits("rattlers", BASE)) : v === "uniform" || v === "none" ? [] : [BASE];
(w.withPaint ?? ((_: unknown, f: () => void) => f()))(who as never, () => makeHero(ath, { ap, build: ap.build, gear: v === "uniform" || v === "none" ? {} : w.gearOfOutfit(BASE), level: 1, seed: 7, kit: { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "BB", num: "3", name: "NAME", shoe: "#f4f4f2", accent: "#8a1538", sole: "#ffffff", sock: "#ffffff", side: 1 } } as never));
scene.add(ath.root); const t = performance.now(); r.render(scene, cam); r.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4));
console.log(`${v}: ready after ${Math.round(performance.now() - t)} ms (${street.wear ? "clothes registered" : "no clothes"}, ${r.info.programs!.map((p) => p.name || p.cacheKey.slice(0, 20)).join(", ")})`);
document.title = "done";
